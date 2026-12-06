"""Check exported plates, real browser parallax, the click handoff and missing-layer fallback."""
import base64
import io
import json
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import ThreadingHTTPServer
from math import exp
from pathlib import Path
from statistics import median
import sys
from threading import Thread

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

from serve_preview import LAB, PreviewHandler


ROOT = Path(__file__).resolve().parents[1]
PLATES = ROOT / "scene" / "bay-layers"
# Original camera pixels at the four exterior lashing bars.
SOCKETS = [(1169,1387), (1382,1338), (2873,1427), (2816,1367)]


def check_exports():
    manifest = (PLATES / "camera.js").read_text(encoding="utf-8")
    data = json.loads(manifest.split("window.GrayridgeBayPlates = ")[1].rstrip(";\n"))
    w, h = data["frame"]
    pw, ph = data["plate"]
    mx, my = (pw - w) // 2, (ph - h) // 2
    assert mx > 0 and my > 0
    composite = Image.new("RGBA", (pw, ph))
    masks = []
    floor_layers = []
    for layer in data["layers"]:
        with Image.open(PLATES / layer["file"]) as im:
            assert im.mode == "RGBA" and im.size == (pw, ph)
            alpha = im.getchannel("A")
            assert alpha.getextrema() == ((255, 255) if not masks else (0, 255))
            if layer["file"] in ("doorway.png", "platform.png"):
                floor_layers.append((alpha, data["focalPx"] / layer["metres"]))
                # Outside the sill, the concrete covers the steel foundation.
                for u, v in ((.5, .65), (.49, .612), (.23, .604)):
                    apron = alpha.getpixel((mx + round(w*u), my + round(h*v)))
                    assert apron == (255 if layer["file"] == "platform.png" else 0), (layer, u, v, apron)
                for x, y in SOCKETS:
                    patch = alpha.crop((mx+x-26, my+y-10, mx+x+26, my+y+10))
                    expected = 255 if layer["file"] == "platform.png" else 0
                    assert patch.getextrema() == (expected, expected), (layer, x, y, patch.getextrema())
            masks.append(alpha.resize((256, 144), Image.Resampling.NEAREST))
            composite.alpha_composite(im)
    # Looking through the centre of the doorway, the apron must meet the
    # threshold even at maximum travel. A lip baked into the wrong plate
    # looks correct at rest but leaves a slit of distant forest between them.
    for dx in (-.15, .15):
        for dy in (-.08, .08):
            for u in (.46, .5, .54):
                section = [
                    max(a.getpixel((mx + round(u*w + dx*k), my + round(py - dy*k))) for a, k in floor_layers)
                    for py in range(round(.57*h), round(.74*h))
                ]
                first_floor = next(i for i, a in enumerate(section) if a > 245)
                assert min(section[first_floor:]) > 200, (dx, dy, u)
    base = Image.open(ROOT / "scene" / "grayridge-bay.png").convert("RGB")
    with Image.open(PLATES/"platform.png") as apron:
        for x, y in SOCKETS:
            neutral = base.crop((x-24,y-6,x+24,y+6))
            seated = apron.crop((mx+x-24,my+y-6,mx+x+24,my+y+6)).convert("RGB")
            assert max(ImageStat.Stat(ImageChops.difference(neutral,seated)).mean) < 3
    aligned = composite.crop((mx, my, mx+w, my+h)).convert("RGB")
    diff = ImageStat.Stat(ImageChops.difference(base, aligned)).mean
    assert max(diff) < 4, diff
    spec = data["depth"]
    with Image.open(PLATES / spec["file"]) as depth:
        assert depth.mode == "I;16" and depth.size == (pw, ph)
        z = depth.resize((256, 144), Image.Resampling.NEAREST)
    values = [[] for _ in masks]
    for py in range(z.height):
        for px in range(z.width):
            for i in reversed(range(len(masks))):
                alpha = masks[i].getpixel((px, py))
                if alpha > 250:
                    values[i].append(z.getpixel((px, py)))
                if alpha > 5:
                    break
    sky, mountain, platform, door = map(median, values)
    assert sky == 0 and 0 < mountain < platform < door < 65535, (sky, mountain, platform, door)
    print("Canvas", (pw, ph), "centre crop RGB mean error (0-255)", [round(v, 2) for v in diff],
          "median depth codes (sky to door)", [sky, mountain, platform, door])
    return data


def offsets(page):
    return page.locator("#bay-plates > img").evaluate_all("""images => images.map(im => {
      const m = new DOMMatrixReadOnly(getComputedStyle(im).transform);
      return [m.m41, m.m42];
    })""")


def leave(page):
    page.evaluate("""() => document.documentElement.dispatchEvent(new PointerEvent('pointerout',
       {bubbles:true, pointerType:'mouse', relatedTarget:null}))""")


def check_downward_view(page, calibration):
    # Removing the door at the same camera offset must leave every exterior
    # bar and its contact shadow intact, using the browser's own pixel filter.
    k = 1440 / calibration["frame"][0]
    dx, dy = offsets(page)[2]
    assert dy < -5
    shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    hide = page.add_style_tag(content='#bay-plates > img[src*="doorway.png"] {visibility:hidden}')
    platform = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    hide.evaluate("el=>el.remove()")
    for x, y in SOCKETS:
        left, top = round(x*k+dx)-11, round(y*k+dy)-6
        box = (left, top, left+22, top+12)
        error = ImageStat.Stat(ImageChops.difference(shot.crop(box), platform.crop(box))).mean
        assert max(error) < .5, (x, y, dx, dy, error)


def check_camera(browser, entry, calibration):
    page = browser.new_page(viewport={"width": 1440, "height": 810}, offline=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    now = datetime(2026, 1, 1, tzinfo=timezone.utc)
    page.clock.install(time=now)
    page.clock.pause_at(now + timedelta(seconds=1))
    page.goto(entry)
    page.mouse.move(720, 405)
    page.locator("#bay-plates > img").first.wait_for(state="attached")
    stack = page.locator("#bay-plates")
    assert stack.is_hidden()
    page.evaluate("""() => { window.savedFrame = requestAnimationFrame; window.savedCancel = cancelAnimationFrame; }""")
    for interval in (8, 32):
        page.evaluate("""ms => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), ms);
                                window.cancelAnimationFrame = clearTimeout; }""", interval)
        page.mouse.move(1439, 1)
        page.clock.run_for(160)
        motion = offsets(page)
        fraction = 1 - exp(-8 * .16)
        for (dx, dy), layer in zip(motion, calibration["layers"]):
            k = calibration["focalPx"] / layer["metres"] * 1440/3840 if layer["metres"] else 0
            assert abs(dx + fraction * k * .15 * (1-2/1440)) < .03, (interval, motion)
            assert abs(dy - fraction * k * .08 * (1-2/810)) < .03, (interval, motion)
        leave(page)
        assert offsets(page) == motion
        page.clock.run_for(96)
        assert motion[-1][0] < offsets(page)[-1][0] < 0
        page.clock.run_for(1300)
        assert stack.is_hidden()
        page.mouse.move(720, 405)
    page.evaluate("""() => { window.requestAnimationFrame = savedFrame; window.cancelAnimationFrame = savedCancel; }""")
    for px in (720, 20, 1420):
        page.mouse.move(px, 809)
        page.clock.run_for(900)
        check_downward_view(page, calibration)
    print("Four seated lashing bars at straight-down and both diagonal limits passed")
    page.mouse.move(1200, 580)
    page.clock.run_for(480)
    held = offsets(page)
    page.mouse.click(1200, 580)
    assert page.locator("body").get_attribute("data-projection") == "loading"
    assert page.locator("#bay-contact").is_visible()
    page.mouse.move(15, 15)
    page.clock.run_for(420)
    assert offsets(page) == held
    page.clock.run_for(1250)
    assert abs(offsets(page)[-1][0]) < abs(held[-1][0]) * .1
    page.clock.run_for(5200)
    assert page.locator("body").get_attribute("data-projection") == "map" and stack.is_hidden()
    page.mouse.move(1439, 805)
    page.clock.run_for(180)
    assert stack.is_hidden()
    page.keyboard.press("Escape")
    page.set_viewport_size({"width": 393, "height": 852})
    for x, y in ((1, 1), (391, 850)):
        page.mouse.move(x, y)
        page.clock.run_for(1200)
        assert stack.is_visible()
        assert page.locator("#bay-plates > img").evaluate_all("""imgs => imgs.every(im => {
          const r=im.getBoundingClientRect(); return r.left<=0 && r.top<=0 && r.right>=innerWidth && r.bottom>=innerHeight;
        })""")
    page.emulate_media(reduced_motion="reduce")
    page.clock.run_for(32)
    assert stack.is_hidden() and not errors, errors
    page.close()
    print("Offline entry: 8/32 ms frames, mouse leave, held click, loading, map input, portrait overscan and reduced motion passed")


def check_visible_patch(browser, address):
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    try:
        page.goto(address)
        page.mouse.move(1278, 360)
        page.wait_for_function("""() => {
          const im = document.querySelector('#bay-plates img:last-child');
          return im && new DOMMatrixReadOnly(getComputedStyle(im).transform).m41 < -15.35;
        }""")
        # A clip crossing the near jamb. Refraction here must sample the displaced
        # view; the neutral photograph puts the bright outside several pixels away.
        crops = page.evaluate("""() => {
          const photo=document.getElementById('bay-photo'), k=1280/photo.naturalWidth;
          const c=document.createElement('canvas'); c.width=c.height=80;
          const g=c.getContext('2d'), left=215/k, top=236/k, size=80/k;
          g.drawImage(photo,left,top,size,size,0,0,80,80);
          const still=c.toDataURL();
          if (!RidgeBayView.copyPatch(g,left,top,size)) throw Error('moving patch unavailable');
          return [still,c.toDataURL()];
        }""")
        actual = Image.open(io.BytesIO(page.screenshot(clip={"x":215, "y":236, "width":80, "height":80}))).convert("RGB")
        errors = []
        for url in crops:
            patch = Image.open(io.BytesIO(base64.b64decode(url.split(",")[1]))).convert("RGB")
            errors.append(max(ImageStat.Stat(ImageChops.difference(actual, patch)).mean))
        assert errors[1] < 4 and errors[0] > errors[1]+7, errors
        print("Displayed jamb vs ripple sample RGB error", round(errors[1],2), "(static photograph:", round(errors[0],2), ")")
    finally:
        page.close()


def check_http(browser):
    class QuietPreview(PreviewHandler):
        def log_message(self, *args):
            pass
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietPreview, directory=LAB)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        page = browser.new_page()
        try:
            address = f"http://127.0.0.1:{server.server_port}/ridge-relay/"
            check_visible_patch(browser, address)
            page.route("**/bay-layers/platform.png*", lambda route: route.abort())
            with page.expect_event("requestfailed", predicate=lambda r: "/platform.png" in r.url):
                page.goto(address)
                page.mouse.move(20, 30)
            assert page.locator("#bay-plates").is_hidden() and page.locator("#bay-photo").is_visible()
            page.emulate_media(reduced_motion="reduce")
            page.locator("#bay-trigger").click()
            page.locator("body[data-projection=map]").wait_for()
            # The direct map should not even request the photographic plates.
            requests = []
            page.on("request", lambda r: requests.append(r.url))
            page.emulate_media(reduced_motion="no-preference")
            page.goto(address + "?view=map")
            page.locator("body[data-projection=map]").wait_for()
            assert not any("/bay-layers/" in url and ".png" in url for url in requests)
        finally:
            page.close()
            server.shutdown()
            thread.join()
    print("HTTP: missing plate falls back to the photograph; direct map loads independently")


if __name__ == "__main__":
    calibration = check_exports()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge" if sys.platform == "win32" else None)
        try:
            check_camera(browser, (ROOT / "index.html").as_uri(), calibration)
            check_http(browser)
        finally:
            browser.close()
