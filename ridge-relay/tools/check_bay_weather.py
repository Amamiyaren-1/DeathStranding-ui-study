"""Check the live sky and fog at a fixed camera, including phase boundaries and fallback."""
import argparse
import io
import json
import sys
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageStat
from playwright.sync_api import sync_playwright

from serve_preview import LAB, PreviewHandler


ROOT = Path(__file__).resolve().parents[1]
PLATES = ROOT / "scene/bay-layers"
FRAME = {"width": 1440, "height": 810}
SKY = (392, 128, 661, 240)
SUN = (342, 209, 347, 214)
VALLEY = (838, 384, 1020, 440)
SADDLE = (310, 321, 417, 361)
RAIL = (298, 433, 577, 495)
FOREST = (480, 335, 755, 420)
SNOW = (792, 185, 1048, 279)

# Drive the production RAF callbacks by elapsed time. Image decode, workers,
# GPU drawing and CSS composition all run normally in the real browser.
CLOCK = """() => {
  let time=0, id=0;
  const frames=new Map();
  window.requestAnimationFrame=fn=>{frames.set(++id,fn);return id};
  window.cancelAnimationFrame=id=>frames.delete(id);
  performance.now=()=>time;
  window.advanceWeather=ms=>{
    time+=ms;
    const pending=[...frames.values()]; frames.clear();
    pending.forEach(fn=>fn(time));
  };
}"""
UNIFORMS = """() => ['.bay-clouds','.bay-valley-fog'].map((sel,i)=>{
  const gl=document.querySelector(sel).getContext('webgl'), p=gl.getParameter(gl.CURRENT_PROGRAM);
  return gl.getUniform(p,gl.getUniformLocation(p,i?'wispAge':'longitude'));
})"""


def luminance(im):
    return sum(c*w for c, w in zip(ImageStat.Stat(im).mean, (.2126, .7152, .0722)))


def difference(a, b, box):
    return luminance(ImageChops.difference(a.crop(box), b.crop(box)))


def registered(file, resample):
    with Image.open(PLATES / file) as im:
        return im.crop((192, 108, 4032, 2268)).resize((1440, 810), resample)


def check_assets():
    for name in ("sky-base.png", "mountains-clean.png", "mountains-daylight.png", "mountains-depth.png"):
        with Image.open(PLATES / name) as im:
            assert im.size == (4224, 2376)
            if name == "mountains-depth.png":
                assert im.mode == "I;16" and im.getextrema()[0] == 0
                assert .1*460000**(1-im.getextrema()[1]/65535) > 400
            if name in ("mountains-clean.png", "mountains-daylight.png"):
                assert im.mode == "RGBA" and im.getchannel("A").getextrema() == (0, 255)
    camera = json.loads((PLATES/"weather-camera.js").read_text().split(" = ")[1].strip().rstrip(";"))
    grid = camera["windGrid"]
    tw, th = grid["tile"]
    with Image.open(PLATES/"valley-wind.png") as field:
        assert field.size == (tw*grid["columns"], th*grid["slices"]//grid["columns"]*len(camera["valleys"]))
        for x in range(0,field.width,tw):
            seam = ImageChops.difference(field.crop((x,0,x+1,field.height)), field.crop((x+tw-1,0,x+tw,field.height)))
            assert max(hi for _,hi in seam.getextrema()) <= 1
    with Image.open(PLATES / "clouds.png") as im:
        assert im.size == (4096, 1024) and im.mode == "RGBA"
        seam = ImageChops.difference(im.crop((0, 0, 1, 1024)), im.crop((4095, 0, 4096, 1024)))
        assert max(hi for _, hi in seam.getextrema()) <= 1
    rail = registered("platform.png", Image.Resampling.BOX).getchannel("A").crop(RAIL)
    mountain = registered("mountains-depth.png", Image.Resampling.NEAREST).crop(RAIL)
    original = registered("depth.png", Image.Resampling.NEAREST).crop(RAIL)
    samples = [(original.getpixel((x,y)), mountain.getpixel((x,y))) for y in range(rail.height)
               for x in range(rail.width) if rail.getpixel((x,y)) == 255]
    assert len(samples) > 400
    metres = lambda code: .1*460000**(1-code/65535)
    assert all(5 < metres(a) < 35 and b and metres(b) > 400 for a, b in samples)
    print(f"{len(samples)} opaque rail samples have mountain Z behind the original foreground Z; atlas edges match")


def shot(page):
    return Image.open(io.BytesIO(page.screenshot())).convert("RGB")


def split(page, percent):
    page.locator("#split").evaluate("(s,v)=>{s.value=v;s.dispatchEvent(new Event('input'))}", percent)


def check_frames(page, entry):
    page.add_init_script("(" + CLOCK + ")()")
    page.goto(entry + "outputs/bay-weather-comparison.html")
    page.wait_for_function("window.RidgeWeather?.mode==='dynamic'", polling=100, timeout=45000)
    page.add_style_tag(content="""#viewer {position:fixed; inset:0; margin:0; width:100vw; height:100vh}
      header,footer,#divider,.frame-label {visibility:hidden}""")
    split(page, 100)
    original = shot(page)
    split(page, 0)
    initial = shot(page)
    sizes = page.locator("#bay-plates canvas").evaluate_all("cs=>cs.map(c=>[c.width,c.height])")
    assert sizes == [[1584,891], [792,446]], sizes
    errors = {name: round(luminance(initial.crop(box)) - luminance(original.crop(box)), 2)
              for name, box in (("forest", FOREST), ("saddle", SADDLE), ("valley", VALLEY), ("snow", SNOW))}
    assert all(abs(bias) < 4 for bias in errors.values()), errors
    # A mean alone passed the old pale forest. Compare the actual light/dark
    # structure of the individual crowns with the registered original crop.
    def crown_detail(im):
        grey = im.crop(FOREST).convert("L")
        return ImageChops.subtract(grey, grey.filter(ImageFilter.GaussianBlur(3)), offset=128)
    crown_error = ImageStat.Stat(ImageChops.difference(crown_detail(original), crown_detail(initial))).mean[0]
    assert crown_error < 2.5 and difference(original,initial,FOREST) < 3
    print("Original vs live forest crown detail error", round(crown_error,2))
    print("Neutral frame luminance differences on 0-255", errors)

    # Protect the thin rail, including subpixel edges, when fog density changes.
    optics = page.add_style_tag(content=".bay-lens {visibility:hidden}")
    fogged = shot(page)
    page.evaluate("RidgeWeather.configure({fogDensity:0})")
    clear = shot(page)
    hide = page.add_style_tag(content='#bay-plates > img[src*="platform.png"] {visibility:hidden}')
    clear_back = shot(page)
    page.evaluate("RidgeWeather.setPreset('mist')")
    fog_back = shot(page)
    hide.evaluate("e=>e.remove()")
    visible_delta = ImageChops.difference(clear.crop(RAIL), fogged.crop(RAIL))
    back_delta = ImageChops.difference(clear_back.crop(RAIL), fog_back.crop(RAIL))
    # Measure the browser's actual subpixel rail coverage over black and white.
    # The GPU's minification filter is different from an offline box resample.
    isolate = page.add_style_tag(content="""#bay-photo,.bay-weather-layer,#bay-plates>img:not([src*="platform.png"])
      {visibility:hidden} #bay-scene{background:var(--backdrop,black)}""")
    black = shot(page).crop(RAIL)
    page.locator("#bay-scene").evaluate("e=>e.style.setProperty('--backdrop','white')")
    white = shot(page).crop(RAIL)
    mask = ImageChops.invert(ImageChops.difference(black, white).convert("L"))
    isolate.evaluate("e=>e.remove()")
    optics.evaluate("e=>e.remove()")
    opaque = mask.filter(ImageFilter.MinFilter(3)).point(lambda a: 255 if a == 255 else 0)
    assert max(ImageStat.Stat(visible_delta, opaque).mean) < .3
    predicted = Image.composite(Image.new("RGB", mask.size), back_delta, mask)
    edges = mask.point(lambda a: 255 if 20 < a < 235 else 0)
    edge_error = ImageStat.Stat(ImageChops.difference(predicted, visible_delta), edges).mean
    assert max(edge_error) < 1.5, edge_error
    print("Rail edge compositing mean RGB error", [round(v, 2) for v in edge_error])

    elapsed = 0
    def at(seconds):
        nonlocal elapsed
        page.evaluate("advanceWeather", (seconds-elapsed)*1000)
        elapsed = seconds
        return shot(page)

    # Several seconds of ordinary playback must show motion in the cloud and
    # the open valley while leaving the forest and the compact solar core stable.
    short = at(3)
    moved = at(6)
    moves = [difference(initial,short,box) for box in (SKY,VALLEY,SADDLE)]
    assert moves[0] > 2 and min(moves[1:]) > 1.1, moves
    assert difference(initial,moved,VALLEY) > 2.5 and difference(initial,moved,FOREST) < 1.2
    x,y,right,bottom = SKY
    registration = [(luminance(ImageChops.difference(initial.crop(SKY),moved.crop((x+k,y,right+k,bottom)))),k)
                    for k in range(-3,32)]
    error, shift = min(registration)
    assert 12 <= shift <= 28 and error < .5*difference(initial,moved,SKY), (error,shift)
    print("Cloud travel in 6 s",shift,"px; 3 s cloud / valley / saddle change", [round(v,2) for v in moves])
    # The flow map resets each half-cycle. The atlas crosses its join at 180
    # degrees, and the longitude accumulator wraps after 360 degrees.
    speed = page.evaluate("RidgeWeather.parameters.cloudSpeed")
    for boundary in (38, 76, 180/speed, 360/speed):
        before, left, right, after = (at(boundary+dt) for dt in (-.075,-.025,.025,.075))
        # At half a revolution the longitude join is in the middle of the
        # frame. Include open sky on both sides of that exact sampling column.
        for box in (SKY,(696,140,744,198)):
            drift = difference(left,right,box)
            ordinary = max(difference(before,left,box), difference(right,after,box))
            assert drift < ordinary*1.5+.16 and drift < .8, (boundary,drift,ordinary)
        assert difference(initial, right, SUN) < 2, boundary
    cloud_change = difference(initial, moved, SKY)
    wisp_change = max(difference(initial, moved, box) for box in (VALLEY, SADDLE))
    core_change = difference(initial, moved, SUN)
    assert cloud_change > 1 and wisp_change > .1 and core_change < 2, (cloud_change, wisp_change, core_change)
    print("6 s mean absolute change: cloud / valley mist / solar core",
          [round(v, 2) for v in (cloud_change, wisp_change, core_change)])
    print("Continuous at 38 s and 76 s flow resets, panoramic join and full revolution")

    page.add_style_tag(content="header {visibility:visible; position:fixed; top:0; right:0; z-index:8}")
    page.select_option("#preset", "clear")
    clear_day = shot(page)
    clear_luma = luminance(clear_day.crop(VALLEY))
    assert ImageStat.Stat(ImageChops.difference(crown_detail(original), crown_detail(clear_day))).mean[0] < 3
    page.select_option("#preset", "dense")
    assert luminance(shot(page).crop(VALLEY)) > clear_luma + 10
    page.select_option("#preset", "rain")
    assert page.evaluate("RidgeWeather.parameters.wispSpeed") > 3
    page.select_option("#preset", "mist")

    page.emulate_media(reduced_motion="reduce")
    page.wait_for_function("document.querySelector('#preset').disabled", polling=50)
    frozen = page.evaluate(UNIFORMS)
    page.evaluate("advanceWeather(60000)")
    assert frozen == page.evaluate(UNIFORMS)
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_function("!document.querySelector('#preset').disabled", polling=50)
    page.evaluate("advanceWeather(1000)")
    assert page.evaluate(UNIFORMS) != frozen and page.locator("#bay-plates").is_visible()
    # Headless browsers may keep every tab visible. Deliver the visibility
    # event with a controlled hidden property to exercise both lifecycle edges.
    page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'))""")
    frozen = page.evaluate(UNIFORMS)
    page.evaluate("advanceWeather(900000)")
    assert page.evaluate(UNIFORMS) == frozen
    page.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); advanceWeather(1000)")
    resumed = page.evaluate(UNIFORMS)
    assert 0 < (resumed[0]-frozen[0])%1 < .001, (frozen, resumed)
    print("Four presets, reduced motion at centre, hidden-tab pause and elapsed time on resume passed")
    return original, moved


def check_entry(browser, entry):
    page = browser.new_page(viewport=FRAME)
    page.goto(entry)
    page.wait_for_function("window.RidgeWeather?.mode==='dynamic'", timeout=45000)
    page.mouse.move(1220, 480)
    page.wait_for_function("""Math.abs(new DOMMatrixReadOnly(getComputedStyle(
      document.querySelector('#bay-plates > img:last-child')).transform).m41)>6""")
    page.mouse.click(1220, 480)
    page.locator("#bay-contact").wait_for(state="visible")
    frozen = page.evaluate(UNIFORMS)
    page.locator("body[data-projection=map]").wait_for(timeout=20000)
    assert page.evaluate(UNIFORMS) == frozen
    page.keyboard.press("Escape")
    page.wait_for_function("v=>("+UNIFORMS+")()[0]!==v", arg=frozen[0])
    page.evaluate("document.querySelector('.bay-clouds').getContext('webgl').getExtension('WEBGL_lose_context').loseContext()")
    page.wait_for_function("RidgeWeather.mode==='static' && !document.querySelector('.bay-weather-layer')")
    assert page.locator("#bay-plates > img:not([hidden])").count() == 4
    page.close()
    print("Real entrance: parallax, ripple, map freeze, return and WebGL context loss passed")

    for reason in ("missing cloud", "missing valley field", "no WebGL", "reduced on entry"):
        page = browser.new_page(viewport=FRAME)
        requests = []
        page.on("request", lambda request: requests.append(request.url))
        if reason == "reduced on entry":
            page.emulate_media(reduced_motion="reduce")
        elif reason == "no WebGL":
            page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
              HTMLCanvasElement.prototype.getContext=function(type,...args){
                return type.includes('webgl') ? null : get.call(this,type,...args);
              };""")
        else:
            asset = "clouds.png" if reason == "missing cloud" else "valley-wind.png"
            page.route("**/"+asset+"*", lambda route: route.abort())
        page.goto(entry)
        if reason == "reduced on entry":
            page.locator("#bay-trigger:enabled").wait_for()
            assert not any("clouds.png" in url or "mountains-clean.png" in url for url in requests)
            page.emulate_media(reduced_motion="no-preference")
            page.wait_for_function("RidgeWeather.mode==='dynamic'", timeout=45000)
        else:
            page.mouse.move(1380, 405)
            page.wait_for_function("""RidgeWeather.mode==='static' && !document.querySelector('#bay-plates').hidden &&
              document.querySelectorAll('#bay-plates > img:not([hidden])').length===4""", timeout=45000)
            assert not page.locator(".bay-weather-layer").count()
        page.close()
    print("Missing cloud or valley field, unavailable WebGL and a cold reduced-motion visit passed")


def contact_sheet(path, original, moving):
    sheet = Image.new("RGB", (1608, 800), "#151c20")
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("msyh.ttc", 20)
        labels = ("原图", "动态云雾 · 第 6 秒", "山口、松林与栏杆 · 同机位局部")
    except OSError:
        font = ImageFont.load_default(size=20)
        labels = ("Original", "Live weather at 6 s", "Same camera / valley and railing detail")
    for i, im in enumerate((original, moving)):
        x = i*808
        draw.text((x+12, 7), labels[i], font=font, fill="#e3ebea")
        sheet.paste(im.resize((800, 450), Image.Resampling.LANCZOS), (x, 40))
        detail = im.crop((292, 240, 1268, 562)).resize((800, 264), Image.Resampling.LANCZOS)
        sheet.paste(detail, (x, 534))
    draw.text((12, 496), labels[2], font=font, fill="#c2d0d0")
    sheet.save(path, quality=94, subsampling=0)


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--comparison", type=Path, help="Save the verified same-camera stills as a pair")
    options = args.parse_args()
    check_assets()
    class Quiet(PreviewHandler):
        def log_message(self, *args):
            pass
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=LAB)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        entry = f"http://127.0.0.1:{server.server_port}/ridge-relay/"
        browser = pw.chromium.launch(channel="msedge" if sys.platform == "win32" else None,
                                     args=["--enable-unsafe-swiftshader"])
        try:
            page = browser.new_page(viewport=FRAME, device_scale_factor=1)
            original, moving = check_frames(page, entry)
            page.close()
            check_entry(browser, entry)
            if options.comparison:
                contact_sheet(options.comparison, original, moving)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
