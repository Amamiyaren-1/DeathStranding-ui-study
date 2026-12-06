"""Separate the first MEDA map's light from the footage for the local copy study.

Requires FFmpeg, NumPy, SciPy and Pillow. Set FFMPEG to override the executable.
Coordinates in the renderer use half the original recording's resolution.
"""
import json
import os
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "references/videos/222e5d1184edbb94ef0fb5b24eaa242f.mp4"
OUT = ROOT / "land"
X, Y, W, H = 280, 46, 480, 490


def read_frames(numbers, box=(X, Y, W, H)):
    x, y, w, h = box
    select = "+".join(f"eq(n\\,{n})" for n in numbers)
    crop = f"crop={2*w}:{2*h}:{2*x}:{2*y}"
    raw = subprocess.check_output([
        os.environ.get("FFMPEG", "ffmpeg"), "-v", "error", "-i", str(SOURCE),
        "-an", "-vf", f"select={select},{crop}", "-frames:v", str(len(numbers)),
        "-fps_mode", "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo", "-",
    ])
    frames = np.frombuffer(raw, np.uint8).reshape(len(numbers), 2*h, 2*w, 3)
    return dict(zip(numbers, frames, strict=True))


def region(x0, y0, x1, y1):
    return np.s_[2*(y0-Y):2*(y1-Y), 2*(x0-X):2*(x1-X)]


def guide_mask(empty):
    # The recording animates the dash phase and the brightness of each label.
    # Subtraction alone leaves fragments of their previous position on the land.
    yy, xx = np.mgrid[:2*H, :2*W].astype(float)/2
    yy += Y
    xx += X
    mask = np.zeros_like(xx, dtype=bool)
    for points in [
        [(118,379),(250,359),(330,348),(382,343),(432,338),(504,333),(550,331),(601,329.5)],
        [(601,330),(650,326),(680,319),(700,314),(720,308),(740,298),(770,283)],
        [(601,330),(645,332),(680,340),(705,347),(725,354),(745,365),(765,377)],
    ]:
        x, y = np.array(points).T
        mask |= (xx >= x[0]) & (xx <= x[-1]) & (abs(yy-np.interp(xx, x, y)) < 3.1)
    mask |= (yy > 230) & (yy < 499) & (abs(xx-(600+(yy-237)*3/255)) < 3.0)
    for cx, cy in [(382,202), (306,273), (350,289), (465,353), (408,418)]:
        rect = region(cx-24, cy-8, cx+16, cy+8)
        rgb = empty[rect].astype(float)
        marks = (rgb.max(2)-rgb.min(2) > 7) | (rgb.max(2) > 45)
        mask[rect] |= nd.binary_dilation(marks, iterations=3)
    return mask


def repair(signal, mask):
    # Interpolate only across the thin strips occupied by the instruments.
    # Emission from a road intersecting a strip continues on the other side.
    weights = nd.gaussian_filter((~mask).astype(np.float32), 4.2)
    colors = nd.gaussian_filter(signal*(~mask)[..., None], (4.2, 4.2, 0))
    return np.where(mask[..., None], colors/np.maximum(.001, weights[..., None]), signal)


def separate_lights(frame, empty, console=None):
    # f190 exposes the registration marks and curved guides with the map gone.
    # The later GENEVA card and small southern segment still cover two patches.
    base = empty.copy()
    base[region(610, 330, 760, 393)] = 22
    base[region(306, 455, 402, 534)] = 22
    if console is not None:
        # The early console lives just below the wordmark until f145.
        area = region(590, 333, 760, 390)
        base[area] = console[area]
    src = frame.astype(np.float32)
    signal = np.maximum(0, src-base.astype(np.float32)-1.5)
    # Ignore neutral changes in the dark video background and the orange type.
    cool = np.maximum(src[..., 1], src[..., 2]) - src[..., 0]
    signal *= np.clip((cool-1)/9, 0, 1)[..., None]
    return signal


def silhouette(signal, threshold):
    # Closing the hairline perimeter yields a matte with the actual inlet,
    # bevels and detached southern part. Keep separate islands separate.
    visible = np.max(signal, axis=2) > threshold
    closed = nd.binary_closing(visible, iterations=4)
    filled = nd.binary_fill_holes(closed)
    labels, _ = nd.label(filled)
    sizes = np.bincount(labels.ravel())
    keep = sizes > 165
    keep[0] = False
    smooth = nd.gaussian_filter(keep[labels].astype(np.float32), 4.0) > .57
    return nd.gaussian_filter(nd.binary_opening(smooth, iterations=4).astype(np.float32), 2.1)


def rgba(light, density=0):
    # Store emitted colour and the extinction of the daylight separately in
    # premultiplied space, then convert to straight alpha for the WebP encoder.
    emission = 1 - np.exp(-np.maximum(0, light) * 1.75 / 255)
    emission *= np.array([.98, 1.05, 1.08], dtype=np.float32)
    alpha = density + (1-density) * np.max(emission, axis=2)
    premul = np.array([.011, .038, .047]) * np.asarray(density)[..., None] + emission
    color = premul / np.maximum(alpha[..., None], .0001)
    return Image.fromarray(np.uint8(255*np.clip(np.dstack((color, alpha)), 0, 1)))


def dot_positions(frames):
    area = region(411, 248, 652, 335)
    r, g, b = frames[138][area].astype(float).transpose(2, 0, 1)
    response = nd.gaussian_filter(r+.48*g-1.06*b, 2.6)
    labels, count = nd.label((response == nd.maximum_filter(response, 13)) & (response > 164))
    points = nd.center_of_mass(response, labels, np.arange(1, count+1))
    result = []
    for py, px in points:
        iy, ix = round(py), round(px)
        levels = []
        for n in (142, 143, 144, 145):
            sample = frames[n][area][iy-2:iy+3, ix-2:ix+3].astype(float)
            warmth = np.mean(sample[..., 0] - sample[..., 2])
            levels.append(round(float(np.clip((warmth-8)/191, 0, 1)), 2))
        result.append([round(411+px/2, 1), round(248+py/2, 1), *levels])
    return result


def focus_roads(atlas):
    """Register the finer f191 streets to the very same fork in the overview."""
    frames = read_frames([190, 191])
    ink = np.asarray(atlas.crop((1920, 980, 2880, 1960)), np.float32) / 255
    ink = ink[..., :3] * ink[..., 3:]
    # Outside the recorded close-up keep the same branches, with less of the
    # video halo that would otherwise grow nearly four times wider.
    low = nd.gaussian_filter(ink, (2.4, 2.4, 0))
    lines = np.clip(1.50 * (ink - .76 * low), 0, 1)
    left, top, width, height, density = 414, 176, 324, 244, 6
    box = (2*(left-X), 2*(top-Y), 2*(left+width-X), 2*(top+height-Y))
    size = (width*density, height*density)
    base = Image.fromarray(np.uint8(lines*255)).crop(box).resize(size, Image.Resampling.LANCZOS)
    empty, detail = frames[190], frames[191]
    signal = np.maximum(0, detail.astype(np.float32) - empty.astype(np.float32) - 2)
    light = 1 - np.exp(-signal / 138)
    # Only use roads inside the recorded window. Leave the card, registration
    # marks, lower tab and the stationary outer perimeter on their own plane.
    inside = np.array(atlas.crop((960, 980, 1920, 1960)).getchannel("A")) > 110
    inside = nd.binary_erosion(inside, iterations=15)
    inside[region(603, 328, 760, 392)] = False
    inside[region(307, 454, 407, 533)] = False
    inside[region(699, 240, 760, 284)] = False
    good = inside & ~guide_mask(empty)
    feather = np.clip(nd.distance_transform_edt(good) / 15, 0, 1)
    # Local patches across f185 and f191 give 121 inlying correspondences.
    # In half-size recording pixels the fork (577,301) moves to (515.6,310.6).
    xx, xy, yx, yy = 3.9202, .0770, -.0242, 3.8485
    u = 2*(515.62-X + xx*(left-577) + xy*(top-301))
    v = 2*(310.55-Y + yx*(left-577) + yy*(top-301))
    warp = (2*xx/density, 2*xy/density, u, 2*yx/density, 2*yy/density, v)
    def registered(values):
        im = Image.fromarray(np.uint8(np.clip(values, 0, 1)*255))
        return im.transform(size, Image.Transform.AFFINE, warp, Image.Resampling.BICUBIC)
    merged = Image.composite(registered(light), base, registered(feather))
    rgb = np.asarray(merged, np.float32) / 255
    alpha = np.max(rgb, axis=2)
    straight = rgb / np.maximum(.001, alpha[..., None])
    out = np.dstack((straight, np.minimum(.98, alpha)))
    Image.fromarray(np.uint8(out*255)).save(OUT/"meda-focus-roads.webp", quality=91, alpha_quality=99, method=6)


def main():
    frames = read_frames([134, 135, 138, 139, 142, 143, 144, 145, 149, 190])
    mask = guide_mask(frames[190])
    def light(n):
        signal = separate_lights(frames[n], frames[190], frames[134] if n < 146 else None)
        return repair(signal, mask)

    # Only the bright blue surface belongs to this layer. The thin independent
    # overlay primitives are redrawn in the browser, including the wordmark.
    blue = frames[135][..., 2].astype(float) - frames[135][..., 0]
    face = silhouette(repair(blue[..., None] * (frames[135][..., 2:3] > 125), mask), 92)
    # The wordmark and small labels interrupt the blue colour within the face.
    face = nd.gaussian_filter(nd.binary_fill_holes(face > .5).astype(np.float32), 1.5)
    flash = face[..., None] * np.array([0, 136, 198])
    round_lines, cut_lines, first_map, final_map = (light(n) for n in (139, 144, 143, 149))
    # These printed rows are on a separate plane even when they overlap land.
    # Neutral background variation on either side of the plate has no emission.
    final_matte = silhouette(final_map, 8)
    # Let the rim glow outside the backing and discard compression noise in
    # the surrounding air, especially in the cut leading to the central hub.
    extent = nd.gaussian_filter(nd.binary_dilation(final_matte > .5, iterations=4).astype(np.float32), 2.3)
    inside = nd.gaussian_filter(nd.binary_erosion(final_matte > .5, iterations=12).astype(np.float32), 3)[..., None]
    # Along the perimeter a dash can hang in the air. At the hub keep the
    # visible road crossings underneath the registration guides at full detail.
    final_map += inside*(separate_lights(frames[149], frames[190])-final_map)
    final_map *= extent[..., None]
    final_matte = nd.gaussian_filter(nd.binary_erosion(final_matte > .5, iterations=5).astype(np.float32), 2.6)
    terrain = nd.grey_opening(final_map, size=(7, 7, 1))
    road_light = np.maximum(0, final_map-terrain)
    tiles = [
        rgba(flash, face*.28), rgba(round_lines, face*.21),
        rgba(first_map, face*.62), rgba(cut_lines, final_matte*.31),
        rgba(terrain, final_matte*.77), rgba(road_light),
    ]
    atlas = Image.new("RGBA", (3*2*W, 2*2*H))
    for i, tile in enumerate(tiles):
        atlas.paste(tile, ((i%3)*2*W, (i//3)*2*H))
    atlas.save(OUT / "meda-opening.webp", quality=94, alpha_quality=100, method=6)
    focus_roads(atlas)
    points = dot_positions(frames)
    data = ",\n".join("  "+json.dumps(p, separators=(",", ":")) for p in points)
    (OUT / "meda-dots.js").write_text(
        "// MEDA – ROLLBACK, f138. Centre x/y and the measured light at f142–145.\n"
        + "window.MedaDots = [\n"+data+"\n];\n", encoding="utf-8")
    print(f"{len(points)} dot centres, six transparent material passes")


if __name__ == "__main__":
    main()
