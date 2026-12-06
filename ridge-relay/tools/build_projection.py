"""Prepare Grayridge's projected rock and snow from the original map and DEM."""
import base64
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from build_relief import TOP, BOTTOM, MAP_HEIGHT

ROOT = Path(__file__).resolve().parents[1]
W, H = 1920, 1200


def ramp(low, high, values):
    u = np.clip((values - low) / (high - low), 0, 1)
    return u * u * (3 - 2 * u)


def heights():
    src = (ROOT / "relief.js").read_text(encoding="ascii")
    cols, rows = map(int, re.search(r"columns = (\d+), rows = (\d+)", src).groups())
    packed = re.search(r"return '([A-Za-z0-9+/=]+)'", src)[1]
    return np.frombuffer(base64.b64decode(packed), dtype="<u2").reshape(rows, cols)


def district_paths(field):
    # The surveyed footprint runs from the western approach, behind the cirque,
    # inward along the gap north of the pass, then out along the eastern spur.
    # Both visible edges are intersections with the original height field.
    cuts = np.array([
        [.028,.645,.645], [.041,.523,.732], [.069,.437,.798], [.103,.330,.818],
        [.136,.274,.870], [.175,.295,.915], [.218,.267,.890], [.249,.186,.872],
        [.284,.165,.880], [.304,.090,.891], [.340,.077,.904], [.402,.067,.922],
        [.441,.108,.936], [.464,.205,.948], [.490,.239,.925], [.526,.335,.895],
        [.558,.368,.864], [.588,.401,.856], [.611,.373,.855], [.638,.250,.850],
        [.668,.205,.839], [.702,.134,.809], [.742,.104,.798], [.775,.123,.791],
        [.809,.156,.735], [.842,.140,.674], [.869,.157,.582], [.897,.203,.552],
        [.919,.247,.523], [.938,.237,.462], [.956,.243,.370], [.971,.271,.271],
    ])
    pocket = np.array([
        [.184,.623,.623], [.199,.410,.767], [.230,.211,.866], [.260,.239,.874],
        [.290,.188,.880], [.322,.104,.891], [.364,.111,.900], [.416,.087,.902],
        [.461,.204,.913], [.500,.251,.934], [.548,.323,.872], [.594,.385,.794],
        [.628,.266,.760], [.665,.140,.650], [.696,.169,.520], [.714,.237,.416], [.725,.317,.317],
    ])
    paths = [outline(field, span) for span in (cuts,pocket)]
    (ROOT / "land/grayridge-boundary.js").write_text(
        "// Two extents of the same survey, projected through the Grayridge DEM.\n"
        + "".join(f'window.{name} = new Path2D("{path}");\n' for name,path in
                  zip(("RidgeDistrictBoundary","RidgePassBoundary"),paths))
        + "window.RidgeSurveyCuts=" + json.dumps([cuts.tolist(),pocket.tolist()],separators=(",",":")) + ";\n",
        encoding="ascii")


def outline(field, cuts):
    ground_rows = np.linspace(TOP, BOTTOM, len(field))
    x_samples = np.linspace(cuts[0,0], cuts[-1,0], 520)
    back, front = [], []
    for x in x_samples:
        pos = x * (field.shape[1]-1)
        i = int(pos)
        height = (1-pos+i) * field[:,i] + (pos-i) * field[:,i+1]
        a, b = (np.interp(x, cuts[:,0], cuts[:,n]) for n in (1,2))
        section = np.r_[a, ground_rows[(ground_rows>a) & (ground_rows<b)], b]
        projected = section*1000 - (np.interp(section, ground_rows, height)-1820)*.165
        back.append((x*1600, projected.min()))
        front.append((x*1600, projected.max()))
    points = back + front[::-1]
    return "M" + " ".join(f"{x:.1f},{y:.1f}" for x,y in points) + "Z"


def luminance_band(gray, radius):
    return np.asarray(gray.filter(ImageFilter.GaussianBlur(radius)), dtype="float32")/255


def build():
    district_paths(heights())
    original = Image.open(ROOT / "land/grayridge.webp").convert("RGB")
    # This earlier material study covers the original pass only.
    original = original.resize((W,H), Image.Resampling.LANCZOS,
                               box=(0,0,original.width,original.height*1000/MAP_HEIGHT))
    rgb = np.asarray(original, dtype="float32")/255
    gray = original.convert("L")
    lum = np.asarray(gray, dtype="float32")/255
    local, broad = luminance_band(gray, 2.6), luminance_band(gray, 15)
    x, y = np.meshgrid(np.linspace(0,1,W),np.linspace(0,1,H),sparse=True)
    # Retain the warm moraine, graphite cliffs and silver snow of the first map.
    # Only exposed rock faces and actual snow/rock contacts take coloured light.
    stone = ramp(.05,.38,lum)
    snow = ramp(.20,.52,local) * (1-ramp(.022,.14,rgb[:,:,0]-rgb[:,:,2]))
    broken = ramp(.009,.11,lum-local) * ramp(.002,.07,local-broad)
    saddle = np.exp(-((x-.55)/.35)**2-((y-.48)/.36)**2)
    lit = (.13+.87*saddle) * (.64*snow + .44*broken)
    # Broad snow and shadow stay quiet. Narrow sunward ledges retain their
    # local contrast and pick up blue-green light from the projection.
    base = rgb * np.array([.68,.74,.76])
    base += np.array([.004,.043,.054]) + lit[:,:,None]*np.array([.006,.078,.092])
    base += (lum-broad)[:,:,None]*.28 + (lum-local)[:,:,None]*.27
    lake = ramp(.018,.085,rgb[:,:,2]-rgb[:,:,0]) * (1-ramp(.08,.19,lum))
    valley = np.exp(-((y-(.945-.88*x))/.195)**2)
    alpha = (.775+.11*valley+.085*stone-.36*lake)
    # If a player pans to the photographed map limit, it loses light gradually.
    edge = ramp(0,.025,np.minimum(x,1-x))*ramp(0,.036,np.minimum(y,1-y))
    def rgba(color, opacity):
        a = np.empty((H,W,4),dtype=np.uint8)
        a[:,:,:3] = np.round(np.clip(color,0,1)*255)
        a[:,:,3] = np.round(np.clip(opacity,0,.985)*255)
        return Image.fromarray(a)
    plate = rgba(base,alpha*edge)
    # A second exposure of that same relief. Its broken highlights lie *on*
    # the photographed crests and ledges; no contour mesh is generated.
    # Broad snow is secondary to a broken edge against scree. Illumination
    # varies along each real fracture with the change in local reflectance.
    ledges = ramp(.014,.104,lum-broad)*ramp(.003,.063,lum-local)
    exposed = np.clip((.18*snow+.57*broken+.66*ledges)*(.27+.73*saddle),0,1)
    light_color = np.empty_like(rgb)
    light_color[:,:,0]=.16+.25*snow
    light_color[:,:,1]=.73+.18*snow
    light_color[:,:,2]=.75+.13*snow
    light = rgba(light_color,exposed*edge)
    atlas = Image.new("RGBA",(W,H*2))
    atlas.paste(plate,(0,0)); atlas.paste(light,(0,H))
    atlas.save(ROOT/"land/grayridge-projection.webp",quality=94,method=6,alpha_quality=96)


if __name__ == "__main__":
    build()
