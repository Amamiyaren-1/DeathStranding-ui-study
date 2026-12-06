"""Build the three brief digital exposures from Grayridge's own relief and DEM."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd

from build_projection import ROOT, heights, ramp
from build_relief import MAP_WIDTH, MAP_HEIGHT, TOP, BOTTOM


W, H = MAP_WIDTH, MAP_HEIGHT


def visible_elevation(field):
    # Project the original survey, keeping the southernmost intersection in
    # each pixel, just as RidgeLand.unproject does when the player clicks.
    xs = np.linspace(0, field.shape[1] - 1, W)
    zs = np.linspace(TOP, BOTTOM, len(field))
    ys = np.arange(H)
    result = np.empty((H, W), np.float32)
    for col, x in enumerate(xs):
        i = min(int(x), field.shape[1] - 2)
        section = (1 - x + i) * field[:, i] + (x - i) * field[:, i + 1]
        projected = 1000 * zs - .165 * (section - 1820)
        horizon = np.minimum.accumulate(projected[::-1])[::-1]
        visible = projected <= horizon
        result[:, col] = np.interp(ys, projected[visible], section[visible])
    return result


def exposure(rgb, alpha):
    return Image.fromarray(np.uint8(np.clip(np.dstack((rgb, alpha)), 0, 1) * 255 + .5))


def dot_plate(strength, warmth, pitch):
    # Both pitches sample the same field. A coarse cell can break into a
    # group of fine lights without the cluster changing side of the valley.
    y, x = np.mgrid[:H, :W]
    row = np.rint((y - 500) / pitch).astype(int)
    cy = 500 + row * pitch
    cx = W // 2 + np.rint((x - W / 2) / pitch).astype(int) * pitch
    iy, ix = np.clip(cy, 0, H - 1), np.clip(cx, 0, W - 1)
    level = nd.gaussian_filter(strength, pitch * .32)[iy, ix]
    warm = warmth[iy, ix]
    coarse = pitch > 10
    radius = pitch * ((.11 if coarse else .105) + .23 * level)
    distance = np.hypot(x - cx, (y - cy) * 1.04)
    core = 1 - ramp(radius - .7, radius + .65, distance)
    halo = np.exp(-.5 * (distance / np.maximum(radius * 1.28, .4)) ** 2)
    visible = ramp(.28, .60, level) if coarse else ramp(.12, .34, level)
    alpha = level * (.94 * core + .20 * halo) * visible
    cold = np.array([.07, .88, .99]) if coarse else np.array([.17, .92, .85])
    hot = np.array([.97, .68, .31])
    colour = cold + (hot - cold) * (warm * (0 if coarse else 1))[..., None]
    return exposure(colour, np.minimum(.96, alpha))


def main():
    field = heights()
    elevation = visible_elevation(field)
    original = Image.open(ROOT / "land/grayridge.webp").convert("L").resize((W, H), Image.Resampling.LANCZOS)
    luma = np.asarray(original, dtype=np.float32) / 255
    broad = nd.gaussian_filter(luma, 10)
    ledge = np.clip((nd.gaussian_filter(luma, 1.2) - broad) * 6, 0, 1)
    y, x = np.mgrid[:H, :W]
    slope = np.maximum(.5, np.hypot(*np.gradient(nd.gaussian_filter(elevation, 1.4))))
    distance = np.abs((elevation + 40) % 80 - 40) / slope
    contour = np.exp(-.5 * (distance / .8) ** 2)
    lines = (.08 + .70 * ramp(.07, .48, broad)) * contour + .64 * ledge
    # A dark transmitting base and broken, cyan-lit edges along actual ridges.
    emission = np.clip(.24 * broad + .65 * lines, 0, .90)
    paper = np.array([.018, .072, .084]) + emission[..., None] * np.array([.22, .77, .82])
    # Early in the push the DEM occupies only part of the opening. Let its
    # exposure die away before the rectangular limits of the survey texture.
    edge = ramp(0, 145, np.minimum(x, W-1-x)) * ramp(0, 110, np.minimum(y, H-1-y))
    survey = exposure(paper, (.74 + .19 * emission) * edge)

    # Concentrate readings along real snow/rock boundaries and the receiving
    # station. Quiet valleys leave visible spaces between the groups of dots.
    relief = nd.gaussian_filter(ledge, 12) + .9 * np.abs(broad - nd.gaussian_filter(broad, 30))
    station_z = np.linspace(TOP, BOTTOM, len(field))
    station_h = np.interp(.35, station_z, field[:, round(.68 * (field.shape[1] - 1))])
    sx, sy = .68 * W, .35 * 1000 - (station_h - 1820) * .165
    warm = np.exp(-.5 * (((x - sx) / 61) ** 2 + ((y - sy) / 46) ** 2))
    clusters = ramp(.075, .345, relief) * (.58 + .42 * ramp(.06, .32, broad))
    strength = np.clip(clusters + .85 * warm, 0, 1) * edge
    # Each exposure can be weighted independently while the camera is moving.
    grain = np.abs(nd.gaussian_filter(luma, 2.1) - nd.gaussian_filter(luma, 9))
    local = .32 + .68 * ramp(.007, .059, grain)
    atlas = Image.new("RGBA", (W, H * 3))
    for i, image in enumerate([survey, dot_plate(strength, warm, 36), dot_plate(strength*local, warm, 7)]):
        atlas.paste(image, (0, i * H))
    atlas.save(ROOT / "land/grayridge-focus.webp", quality=91, alpha_quality=99, method=6)


if __name__ == "__main__":
    main()
