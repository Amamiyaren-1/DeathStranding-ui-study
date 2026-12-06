"""Separate stationary illumination and photographic cloud contrast in the rendered HDR world."""
from contextlib import closing
import math

import numpy as np
import OpenImageIO as oiio


def read(path, dtype=oiio.UINT8):
    spec = oiio.ImageSpec()
    spec.attribute("oiio:UnassociatedAlpha", 1)
    with closing(oiio.ImageInput.open(str(path), spec)) as src:
        return src.read_image(dtype)[:, :, :3]


def png(path, data):
    h, w, n = data.shape
    spec = oiio.ImageSpec(w, h, n, oiio.UINT8)
    spec.attribute("oiio:ColorSpace", "sRGB")
    spec.attribute("oiio:UnassociatedAlpha", 1)
    out = oiio.ImageOutput.create(str(path))
    if not (out.open(str(path), spec) and out.write_image(data) and out.close()):
        raise IOError(out.geterror())


def sample(image, u, v):
    h, w = image.shape[:2]
    x, y = u*w-.5, np.clip(v*h-.5, 0, h-1)
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x-ix)[..., None], (y-iy)[..., None]
    top = image[iy, ix % w]*(1-fx) + image[iy, (ix+1) % w]*fx
    ny = np.minimum(iy+1, h-1)
    bottom = image[ny, ix % w]*(1-fx) + image[ny, (ix+1) % w]*fx
    return (top*(1-fy)+bottom*fy).astype(np.float32)


def angles(x, y, plate, focal):
    rx, ry = (x-plate[0]/2)/focal, (plate[1]/2-y)/focal
    return .5+np.arctan(rx)/(2*np.pi), .5-np.arctan2(ry, np.sqrt(1+rx*rx))/(np.pi/2)


def broad_sky(photo):
    # A band-limited daylight field. Individual photographed cloud edges cannot
    # be present in this base. Longitude is periodic and latitude reflected.
    h, w = photo.shape[:2]
    small = photo.reshape(h//8, 8, w//8, 8, 3).mean(axis=(1, 3))
    band = np.concatenate((small,small[::-1]), axis=0)
    lon = np.fft.fftfreq(band.shape[1])[None,:] * band.shape[1]
    lat = np.fft.fftfreq(band.shape[0])[:,None] * band.shape[0]
    kernel = np.exp(-.5*((lon*math.radians(27))**2 + (lat*math.radians(13)*2)**2))
    kernel *= (np.abs(lon) <= 5) & (np.abs(lat) <= 8)
    return np.fft.ifft2(np.fft.fft2(band, axes=(0,1))*kernel[:,:,None], axes=(0,1)).real[:h//8].astype(np.float32)


def bake_clouds(cache, out, plate, focal, direct_sun=True):
    photo = read(cache/"sky-display.png").astype(np.float32)/255
    radiance = read(cache/"sky-radiance.exr", oiio.FLOAT)
    original = read(out/"sky.png")
    h, w = photo.shape[:2]
    xs = np.arange(12, plate[0], 23); ys = np.arange(10, plate[1], 23)
    x, y = np.meshgrid(xs+.5, ys+.5)
    u, v = angles(x,y,plate,focal)
    ref = original[ys[:,None],xs].astype(np.float32)/255
    # Register the panoramic camera axes against the actual perspective plate.
    # This also catches a changed world/camera or a flipped panorama on export.
    candidates = []
    for flip_y in (False, True):
        for flip_x in (False, True):
            for turn in (0,1,2,3):
                p = photo[::-1 if flip_y else 1, ::-1 if flip_x else 1]
                projection = sample(p,u-turn/4,v)
                err = float(np.abs(projection-ref).mean())
                candidates.append((err,flip_y,flip_x,turn))
    err, flip_y, flip_x, turn = min(candidates)
    if err > .065:
        raise RuntimeError(f"Panorama does not register with the sky plate: {err:.3f}")
    print("Panorama registration RGB error, orientation:", err, flip_y, flip_x, turn, flush=True)
    def orient(im):
        return np.roll(im[::-1 if flip_y else 1, ::-1 if flip_x else 1], turn*w//4, axis=1)
    photo, radiance = orient(photo), orient(radiance)
    yy, xx = np.mgrid[:h,:w].astype(np.float32)
    U, V = (xx+.5)/w, (yy+.5)/h
    luminance = radiance @ np.array([.2126,.7152,.0722], dtype=np.float32)
    # The HDR sun is many stops brighter than a lit cloud. Use its connected
    # neighbourhood, not a white cloud in the display-referred PNG.
    sy, sx = np.unravel_index(luminance[:h//2].argmax(), (h//2,w))
    du = ((xx-sx+w/2) % w - w/2)*360/w
    dv = (yy-sy)*90/h
    base = sample(broad_sky(photo),U,V)
    radius = np.hypot(du,dv)
    ring = (radius>2) & (radius<7)
    glow = np.maximum(0, np.quantile((photo-base)[ring], .71, axis=0))
    if direct_sun:
        base += np.exp(-.5*((du/10)**2+(dv/6.5)**2))[:,:,None] * glow
    core = np.maximum(0, photo[sy,sx]-base[sy,sx])
    if direct_sun:
        base += np.exp(-.5*((du/.88)**2+(dv/.65)**2))[:,:,None] * core
    base = np.clip(base,.025,.995)
    detail = np.where(photo>=base, (photo-base)/np.maximum(1-base,.005),
                      (photo-base)/np.maximum(base,.025))
    # Remove the compact solar emitter from the moving matte. Genuine cloud
    # structure continues through the halo from either side of the sun.
    neighbour = (np.roll(detail,22,axis=1)+np.roll(detail,-22,axis=1))*.5
    protect = np.exp(-.5*((du/.85)**2+(dv/.61)**2))[:,:,None]
    if direct_sun:
        detail += protect*(neighbour-detail)
    # Close the last few texels in prematte space, before splitting RGB/alpha.
    join = (detail[:,0]-detail[:,-1])*.5
    for n in range(16):
        k = .5+.5*np.cos(np.pi*n/16)
        detail[:,n] -= join*k
        detail[:,-1-n] += join*k
    # A real cloud colour/matte expressed over neutral 55% daylight. At runtime
    # the signed contrast is relit by the *destination* sky, so the sun stays put.
    alpha = np.sqrt(np.clip(np.max(np.abs(detail),axis=2),0,1))
    delta = np.where(detail>=0,detail*.45,detail*.55)
    rgb = .55+delta/np.maximum(alpha[:,:,None],1e-6)
    cloud = np.dstack((np.clip(rgb,0,1),alpha))
    png(out/"clouds.png", np.rint(cloud*255).astype(np.uint8))

    # Restore only the smooth optical exposure difference between the panorama
    # and the perspective shot, never a fixed photographic cloud residual.
    def terms(xn,yn):
        return np.stack(np.broadcast_arrays(np.ones_like(xn+yn),xn,yn,xn*xn,xn*yn,yn*yn),axis=-1)
    model = terms(x/plate[0]*2-1,y/plate[1]*2-1)
    correction = np.linalg.lstsq(model.reshape(-1,6),(ref-sample(photo,u,v)).reshape(-1,3),rcond=None)[0]
    clear = np.empty((plate[1],plate[0],3),np.uint8)
    xx = np.arange(plate[0],dtype=np.float32)[None,:]+.5
    for start in range(0,plate[1],96):
        yy = np.arange(start,min(start+96,plate[1]),dtype=np.float32)[:,None]+.5
        u,v = angles(xx,yy,plate,focal)
        colour = sample(base,u,v)+terms(xx/plate[0]*2-1,yy/plate[1]*2-1)@correction
        clear[start:start+len(yy)] = np.rint(np.clip(colour,0,1)*255).astype(np.uint8)
    png(out/"sky-base.png",clear)
    print("Stationary sunlight at atlas pixel",int(sx),int(sy),"of",w,h,flush=True)
