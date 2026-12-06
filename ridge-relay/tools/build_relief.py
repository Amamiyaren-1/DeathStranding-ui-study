"""Build the fixed-view Grayridge relief and its matching browser sampler.

Run with Python 3, NumPy and Pillow. First run downloads the public-domain USGS
NED 1/3 arc-second elevation tiles distributed by Mapzen/AWS Open Data:
https://registry.opendata.aws/terrain-tiles/
https://www.usgs.gov/core-science-systems/ngp/3dep
The tiles' S3 x-amz-meta-x-imagery-sources identify their NED input. Real
drainage relief is reoriented and warped into a fictional valley, saddle,
ridge and tarn. Fine reflectance variation comes from public-domain USDA
NAIP aerial imagery served by USGS; its local luminance residual is mapped
onto the authored rock and snow. No game image is used.
"""
import base64
import concurrent.futures
import io
import math
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1]
LAND = OUT / "land"
CACHE = Path(tempfile.gettempdir()) / "grayridge-ned13"
W, H = 2400, 1500  # Pixels per original survey sheet (1600 x 1000 map units).
MAP_WIDTH, MAP_HEIGHT = 1600, 1600
METERS_X, METERS_Z = 9600, 6700
TOP, ORIGINAL_BOTTOM, BOTTOM = -0.33, 1.38, 1.95
DATUM, RISE = 1820, 0.165
FC = np.float32
X = np.linspace(0, 1, W, dtype=FC)[None, :]
original_rows = round((ORIGINAL_BOTTOM-TOP)*H)
ground_step = (ORIGINAL_BOTTOM-TOP)/(original_rows-1)
Z = (TOP + np.arange(round((BOTTOM-TOP)/ground_step)+1)*ground_step).astype(FC)[:, None]
DX, DZ = METERS_X / (W-1), METERS_Z * ground_step
ZONE = (1327, 2817, 1331, 2821)
ZOOM = 13


def fetch_tile(key):
    x, y = key
    cached = CACHE / f"{ZOOM}-{x}-{y}.png"
    if not cached.is_file():
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png"
        for attempt in range(3):
            try:
                with urllib.request.urlopen(url, timeout=20) as response:
                    source = response.headers.get("x-amz-meta-x-imagery-sources", "")
                    if "ned" not in source.lower():
                        raise ValueError(f"Unexpected terrain source for {x}/{y}: {source}")
                    blob = response.read()
                with Image.open(io.BytesIO(blob)) as image:
                    image.verify()
                cached.write_bytes(blob)
                break
            except OSError:
                if attempt == 2:
                    raise
    arr = np.asarray(Image.open(cached).convert("RGB"), dtype=FC)
    return key, arr[..., 0]*256 + arr[..., 1] + arr[..., 2]/256 - 32768


def elevation_sample():
    CACHE.mkdir(parents=True, exist_ok=True)
    x0, y0, x1, y1 = ZONE
    raster = np.empty(((y1-y0+1)*256, (x1-x0+1)*256), dtype=FC)
    keys = [(x, y) for y in range(y0, y1+1) for x in range(x0, x1+1)]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for (x,y), tile in pool.map(fetch_tile, keys):
            i, j = (x-x0)*256, (y-y0)*256
            raster[j:j+256, i:i+256] = tile
    return raster


def aerial_material(u,v):
    # Retain fine moraine, scree and fracture mottling. All large areas of
    # light or shade and all color are supplied by the fictional relief.
    source = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer"
    src = CACHE / "naip-shuksan.jpg"
    x0,y0,x1,y1 = ZONE
    if not src.exists():
        span = 2*math.pi*6378137 / 2**ZOOM
        origin = math.pi*6378137
        bbox = [(x0*span-origin), origin-(y1+1)*span, (x1+1)*span-origin, origin-y0*span]
        query = urllib.parse.urlencode(dict(
            bbox=",".join(map(str,bbox)),bboxSR="3857",imageSR="3857",size="3072,3072",
            format="jpg",f="image",interpolation="RSP_BilinearInterpolation"))
        blob = urllib.request.urlopen(source+"/exportImage?"+query,timeout=60).read()
        with Image.open(io.BytesIO(blob)) as img:
            img.verify()
        src.write_bytes(blob)
    img = np.asarray(Image.open(src).convert("L"), dtype=FC)
    n = (x1-x0+1)*256
    return sample(img, (u+.5)*img.shape[1]/n-.5, (v+.5)*img.shape[0]/n-.5)


def sample(grid, x, y):
    x = np.clip(x, 0, grid.shape[1]-1.001)
    y = np.clip(y, 0, grid.shape[0]-1.001)
    i, j = x.astype(np.int32), y.astype(np.int32)
    ax, az = (x-i).astype(FC), (y-j).astype(FC)
    return (grid[j,i] * (1-ax) + grid[j,i+1] * ax) * (1-az) + (grid[j+1,i] * (1-ax) + grid[j+1,i+1] * ax) * az


def noise(sx, sz, seed):
    # Smooth random fields with independent scales along and across the strata.
    rng = np.random.default_rng(seed)
    grid = rng.random((math.ceil((BOTTOM-TOP)*sz)+3, math.ceil(sx)+3), dtype=FC)
    x, z = X*sx, (Z-TOP)*sz
    ix, iz = x.astype(np.int32), z.astype(np.int32)
    a, b = x-ix, z-iz
    a, b = (a*a*(3-2*a)).astype(FC), (b*b*(3-2*b)).astype(FC)
    return ((grid[iz,ix]*(1-a)+grid[iz,ix+1]*a)*(1-b)
            +(grid[iz+1,ix]*(1-a)+grid[iz+1,ix+1]*a)*b)-0.5


def smooth(a, b, v):
    t = np.clip((v-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def exp_shape(x,z,wx,wz):
    return np.exp(-((X-x)/wx)**2-((Z-z)/wz)**2)


def blurred(a, radius):
    def filter_rows(data):
        img = Image.fromarray(data.astype(FC,copy=False))
        small = img.resize((max(4,int(img.width/radius)),max(4,int(img.height/radius))),
                           Image.Resampling.BILINEAR)
        return np.array(small.resize(img.size,Image.Resampling.BICUBIC),dtype=FC)
    # Keep the original resampling grid under previously surveyed positions.
    # Blend the two filter footprints in the overlap below the old viewport.
    full = filter_rows(a)
    north = filter_rows(a[:original_rows])
    blend = smooth(1.02,1.30,Z[:original_rows])
    full[:original_rows] = north + (full[:original_rows]-north)*blend
    return full


def river_axis(x):
    return 1.105 - .095*(x-.52) + .055*np.sin(7.4*x+.4) + .032*np.sin(15.2*x-.5)


def surface():
    ref = elevation_sample()
    # Local rotation and smooth warping give the host topography a different
    # drainage plan while retaining the character of glacially carved rock.
    whorl = noise(4, 3.5, 14)
    r = X-.50
    s = Z-.50
    u = 487 + 552*r - 219*s + 34*whorl + 17*np.sin(6*Z+X*2)
    v = 559 + 197*r + 419*s + 29*noise(3,4,12) + 13*np.sin(X*7-Z*2)
    natural = sample(ref, u, v)
    albedo = aerial_material(u,v)
    # A second set of real erosional facets supplies smaller fractured beds.
    # Only its short-scale residual can disturb the baked shading normal.
    def mirror(q, extent):
        return extent-np.abs(np.mod(q,2*extent)-extent)
    detail = sample(ref,mirror(2.32*v-183,ref.shape[1]-2),mirror(2.67*u+170,ref.shape[0]-2))
    detail -= blurred(detail,6)
    local = natural - blurred(natural, 100)
    broad = 525 * np.exp(-((Z-(.91-.76*X+.035*np.sin(10*X)))/.16)**2)
    notch = 280*exp_shape(.49,.52,.067,.075)
    basin = 360*exp_shape(.24,.29,.22,.16)
    h = 1420 + .53*(natural-1320) + local*.85 + broad-notch-basin
    h += 130*exp_shape(.32,.65,.13,.14) + 190*exp_shape(.73,.30,.13,.14)
    h -= 145*exp_shape(.77,.79,.25,.14)
    # A glacial trough cuts across the main spine at its saddle. The route
    # has two approaches with gentler grades than the ridges flanking them.
    z_trail = .865-.76*X + .029*np.sin((X-.49)*18)
    shelf = 1500+505*np.exp(-((X-.49)/.115)**2)+180*smooth(.23,.68,X)
    influence = np.exp(-((Z-z_trail)/.123)**2)*np.exp(-((X-.47)/.325)**6)
    h -= influence*np.maximum(0,h-shelf)*.88
    for x,z,wx,wz,alt in ((.22,.69,.065,.090,1535),(.68,.35,.075,.104,1708),
                            (.49,.52,.068,.058,2117)):
        at = float(sample(h, x*(W-1), (z-TOP)/ground_step))
        h += (alt-at)*exp_shape(x,z,wx,wz)
    # An exposed rib of harder stone in front of the descending east path.
    # Its southern wall occludes a short stretch of trail behind the ridge.
    rib_z = .492-.21*(X-.553) + .0018*np.sin((X-.55)*190)
    h += 228*np.exp(-((X-.553)/.012)**2-((Z-rib_z)/.0068)**2)
    tail = 118*np.exp(-((X-(.554+.49*(Z-.492)))/.012)**2-((Z-.507)/.032)**2)
    h += tail*smooth(.492,.505,Z)
    # A small, coherent glacial tarn is cut into the northwestern bowl.
    lake_axis = .343 - .292*(X-.24) + .008*np.sin((X-.24)*51)
    outline = ((X-.235)/.101)**2+((Z-lake_axis)/.047)**2
    outline += .40*noise(30,37,37) + .21*noise(94,94,89)
    outline += .37*exp_shape(.201,.306,.019,.012) - .69*exp_shape(.308,.318,.035,.013)
    # Shape the bank on both sides of its actual zero-depth shoreline.
    # An absolute water level alone would leave straight cuts where the
    # unmodified terrain outside the bowl was lower than the water plane.
    bed = 1162 + 124*(outline-1) + 7*detail/np.maximum(12,np.abs(detail))
    outside = smooth(1.06,2.44,outline)
    h = bed*(1-outside) + h*outside
    water = (outline < 1.06) & (h < 1162)
    h = np.where(water, 1162, h).astype(FC)
    # Below the old quarry the meltwater runs west. A second channel leaves
    # a long gravel island downstream of the narrow crossing at x=.49.
    bank = Z-river_axis(X)
    level = 1140 + 126*X
    split = smooth(.12,.22,X)*(1-smooth(.38,.48,X))
    split += .76*smooth(.54,.65,X)*(1-smooth(.79,.91,X))
    bank_noise = .009*noise(36,11,120)+.005*noise(93,25,121)+.002*noise(230,90,122)
    main = np.abs(bank+bank_noise)/(.009+.005*(1-X)+.004*np.sin(27*X)+.008*noise(28,13,124))
    side = np.abs(bank+.051*split+bank_noise)/(.0025+.006*split+.002*noise(54,22,123))
    shore = np.minimum(main, side)
    # Shallow, tapered gravel bars interrupt the wider bends.
    bar_grit = noise(95,42,125)*.22
    for x, offset, length in ((.27,-.003,.041),(.37,.007,.029),(.72,.003,.052),(.84,-.004,.025)):
        bar = ((X-x)/length)**2 + ((bank+bank_noise-offset-.004*np.sin(47*X))/.006)**2
        shore = np.maximum(shore,1.66-.78*bar+bar_grit)
    gravel = 1-smooth(.045,.155,np.abs(bank))
    bar = 5 + 48*np.abs(bank) + 55*np.maximum(0,bank) + 2.6*whorl + .12*detail
    bed = level + (bar + 28*np.abs(bank)) * smooth(.77,1.72,shore)
    h = h*(1-gravel) + bed*gravel
    stream = shore < 1
    h = np.where(stream,level,h)
    # A raised loading terrace on the south bank, with the slope returning
    # gradually behind the yard.
    pad = ((X-.635)/.044)**2 + ((Z-1.243)/.031)**2
    h += (level+26-h)*(1-smooth(.25,2.15,pad))
    return h.astype(FC), water | stream, whorl, albedo, np.where(gravel>.5,shore,outline), detail


def shift(a, x, z):
    """Sample a field on a horizon ray, extending border values."""
    xs = np.clip(np.arange(a.shape[1])+x, 0, a.shape[1]-1)
    zs = np.clip(np.arange(a.shape[0])+z, 0, a.shape[0]-1)
    return a[zs[:,None], xs]


def paint(h, water, whorl, albedo, shore, detail):
    gz, gx = np.gradient(h, DZ, DX)
    slope = np.hypot(gx,gz)
    norm = np.sqrt(1+slope*slope)
    micro_z, micro_x = np.gradient(detail, DZ, DX)
    weight = np.clip(.17+.32*slope,.17,.56)
    rock_x, rock_z = gx + weight*micro_x, gz + weight*micro_z
    light = np.maximum(0,(.62*rock_x+.54*rock_z+.57)/np.sqrt(1+rock_x*rock_x+rock_z*rock_z))
    horizon = np.zeros_like(h)
    for dist in (14,28,50,82,127,182,271,390,550,780,1040):
        offset_x = -round(.77*dist/DX)
        offset_z = -round(.64*dist/DZ)
        horizon = np.maximum(horizon, (shift(h,offset_x,offset_z)-h)/dist)
    shadow = (1-.67*smooth(.63,.85,horizon))
    sky = np.clip((h-blurred(h, 32))*.0025+.83,.49,1.06)
    shade = (.25 + .95*light*shadow)*sky
    # Bedding sheets follow elevation and dip. Irregular fine threads of
    # fractured rock catch light only on slopes with exposed bedrock.
    bed = noise(33,42,91)
    fine = noise(170,178,643)
    grit = noise(580,540,433)
    reflectance = np.log1p(albedo)
    mineral = np.clip((reflectance-blurred(reflectance,10))*.53
                      +(reflectance-blurred(reflectance,72))*.41,-.60,.64)
    layers = h*.078 + X*134 - Z*90 + 5.5*bed + 1.3*fine
    cleave = np.maximum(0,np.cos(layers))**6
    fold = .925+.102*np.sin(layers*.39)+.10*cleave
    talus = (1+.23*fine+.12*grit+.17*bed) * fold * (1+mineral*.88)
    warm = np.clip(.18+.74*np.exp(-((Z-(.91-.76*X))/.23)**2)
                   +.48*whorl + .39*bed + .18*np.sin(layers*.085),0,1)
    gravel = 1-smooth(.038,.115,np.abs(Z-river_axis(X)))
    warm += (.89-warm)*gravel
    # The two broad snowfields drain to the right. Smaller wind deposits
    # sit just below ridge lips, leaving steep rock faces uncovered.
    accumulation = 1.45*exp_shape(.81,.83,.29,.24)+.81*exp_shape(.87,.39,.23,.20)
    accumulation += .48*exp_shape(.45,.18,.22,.13)
    accumulation += .66*exp_shape(.83,1.44,.26,.12)
    sharp = np.clip((blurred(h, 7)-h)*.018,-.17,.2)
    snow_cond = (accumulation + (h-1790)*.00026 + sharp + .19*gz/norm
                 - .58*slope + .29*bed + .29*fine + .14*grit + .17*mineral)
    snow = smooth(.16,.28,snow_cond)*(1-gravel)
    # Subdued index and intermediate contours are inked into the material
    # before projection, so they break naturally at cliffs and lake shores.
    step = np.minimum(h%35, 35-h%35)
    contour = np.exp(-(step/(.55+1.0*slope))**2)*(.50+.50*smooth(.02,.4,slope))
    major = np.exp(-(np.minimum(h%175,175-h%175)/(1.15+slope))**2)
    rock0 = (63., 79., 85.)
    rock1 = (131., 98., 75.)
    snowbase = (175., 193., 202.)
    crystal = np.clip(detail*.017,-.24,.25)
    scars = np.clip((blurred(detail,19)-detail)*.055,0,.52)
    ice_x, ice_z = .75*gx+.22*micro_x, .75*gz+.22*micro_z
    snow_light = np.maximum(0,(.62*ice_x+.54*ice_z+.57)/np.sqrt(1+ice_x*ice_x+ice_z*ice_z))
    mist = np.clip(.06+.07*(.48-Z)+.06*(1-sky),0,.16)
    wet = smooth(.35,.86, -gz/norm) * (1-snow)
    # Gravel under shallow glacial water is lighter than the deep channel.
    # Broken streaks follow the bends and die in the shadow of the near bank.
    flow = Z-river_axis(X)
    ripples = np.cos(flow*810+9*bed+2*fine)*(.5+.5*np.sin(X*43+8*whorl))
    shoals = np.clip(.63*smooth(.15,.97,shore) + .26*mineral + .21*whorl + .17*ripples,0,1)
    image = np.empty((h.shape[0],W,3),dtype=np.uint8)
    for k in range(3):
        rock = (rock0[k]+(rock1[k]-rock0[k])*warm)*shade*talus
        rock += (5+7*contour+6*major)*(1-warm*.3)
        rock *= (1-wet*.18)*(1+.36*crystal-.23*scars)
        rock += gravel*(8+13*mineral+6*grit)
        bank_light = (1-smooth(1.04,1.95,shore))*gravel
        rock += bank_light*((25,23,19)[k]+13*mineral)
        ice = snowbase[k] * (.43+.65*snow_light*shadow)*sky*(1+.085*fine+.055*bed+.28*mineral)
        ice *= 1+.14*crystal-.15*scars
        color = rock*(1-snow) + ice*snow
        color = color*(1-mist)+(22.,33.,42.)[k]*mist
        lake = (9.,25.,32.)[k] + (18.,27.,25.)[k]*smooth(.64,1.045,shore)
        lake += 2.6*bed+1.2*fine+4.*mineral*smooth(.68,1.05,shore)
        lake += gravel*((13,18,17)[k] + (9+19*smooth(.31,1,shore))*(bed+.5*fine+mineral))
        lake += gravel*((32,35,29)[k]*shoals - (8,10,10)[k]*(1-shadow))
        color = np.where(water,lake,color)
        image[...,k] = np.uint8(np.clip(color,0,255))
    return image


def project_surface(h, colors):
    # A camera with north at the top and a fixed orthographic tilt has
    # independent scan columns. Reverse horizon sampling selects the visible
    # cliff face at foldovers instead of blurring heights across a ridge.
    target = np.arange(round(H*MAP_HEIGHT/1000))
    ground_y = (Z*1000-(h-DATUM)*RISE)*(len(target)-1)/MAP_HEIGHT
    out = np.empty((len(target),W,3), dtype=np.uint8)
    for x in range(W):
        y = ground_y[:,x]
        near = np.minimum.accumulate(y[::-1])[::-1]
        visible = np.append(np.diff(near)>1e-5,True)
        coord = np.interp(target,near[visible],np.where(visible)[0])
        a = np.floor(coord).astype(np.int32)
        b = np.minimum(a+1,len(Z)-1)
        t = (coord-a)[:,None]
        out[:,x] = (1-t)*colors[a,x]+t*colors[b,x]
    Image.fromarray(out).save(LAND/"grayridge.webp", "WEBP",quality=94,method=5)


def write_sampler(h):
    cols, rows = 601, 1025
    xp = np.linspace(0,W-1,cols,dtype=FC)[None,:]
    zp = (np.linspace(TOP,BOTTOM,rows)-TOP).astype(FC)[:,None]/ground_step
    grid = np.rint(sample(h,xp,zp)).astype("<u2")
    blob = base64.b64encode(grid.tobytes()).decode()
    code = f"""/* Generated by tools/build_relief.py from the same field as the color plate.
   Distances and elevations are in metres. x and z are normalized ground coordinates. */
(() => {{
  'use strict';
  const columns = {cols}, rows = {rows};
  const north = {TOP}, south = {BOTTOM}, datum = {DATUM}, rise = {RISE};
  const bytes = Uint8Array.from(atob(elevationData()), c => c.charCodeAt(0));
  const heights = new DataView(bytes.buffer);
  const read = (r,c) => heights.getUint16(2*(r*columns+c),true);

  function heightAt(x,z) {{
    const u = Math.max(0, Math.min(columns-1.000001, x*(columns-1)));
    const v = Math.max(0, Math.min(rows-1.000001, (z-north)/(south-north)*(rows-1)));
    const c = Math.floor(u), r = Math.floor(v);
    const fx = u-c, fz = v-r;
    return (read(r,c)*(1-fx)+read(r,c+1)*fx)*(1-fz)
         + (read(r+1,c)*(1-fx)+read(r+1,c+1)*fx)*fz;
  }}

  function project(x,z) {{
    return {{x:1600*x, y:1000*z-(heightAt(x,z)-datum)*rise}};
  }}

  function visible(x,z) {{
    const py = project(x,z).y;
    const inc = (south-north)/(rows-1);
    for (let front = z+inc; front <= Math.min(south,z+0.48); front += inc) {{
      if (project(x,front).y < py-0.8) return false;
    }}
    return true;
  }}

  // For a fixed x the projected height field is piecewise linear between grid rows.
  // The southernmost intersection is the painted surface, including at overhanging ridges.
  function unproject(px, py) {{
    if (px < 0 || px > {MAP_WIDTH} || py < 0 || py > {MAP_HEIGHT}) return null;
    const x = px / 1600;
    const step = (south-north) / (rows-1);
    let nearZ = south, nearY = project(x, nearZ).y;
    for (let row=rows-2; row>=0; row--) {{
      const farZ = north + row*step;
      const farY = project(x, farZ).y;
      if (farY <= py && nearY >= py) {{
        const t = nearY === farY ? 0 : (nearY-py)/(nearY-farY);
        return [x, nearZ + (farZ-nearZ)*t];
      }}
      nearZ = farZ;
      nearY = farY;
    }}
    return null;
  }}

  window.RidgeLand = Object.freeze({{
    heightAt, project, unproject, visible, width:{MAP_WIDTH}, height:{MAP_HEIGHT},
    metersX:{METERS_X}, metersZ:{METERS_Z}, image:'land/grayridge.webp'
  }});

  function elevationData() {{
    return '{blob}';
  }}
}})();
"""
    (OUT/"relief.js").write_text(code, encoding="ascii",newline="\n")


if __name__ == "__main__":
    LAND.mkdir(exist_ok=True)
    print("Building authored heightfield", flush=True)
    h, water, whorl, albedo, shore, detail = surface()
    print("Elevation range",h.min(),h.max(),flush=True)
    write_sampler(h)
    print("Baking terrain color and relief shadow",flush=True)
    colors = paint(h,water,whorl,albedo,shore,detail)
    project_surface(h,colors)
    print("Written", LAND/"grayridge.webp", flush=True)
