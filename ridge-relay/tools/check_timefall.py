"""Verify the registered overcast plates and exercise the real weather and audio players."""
import argparse
import base64
import io
import sys
import wave
from functools import partial
from pathlib import Path
from threading import Thread

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageStat
from playwright.sync_api import sync_playwright

from serve_preview import LAB, PreviewHandler, PreviewServer


ROOT = Path(__file__).resolve().parents[1]
PLATES = ROOT / "scene" / "bay-layers"
FRAME = {"width": 1440, "height": 810}
WET = "#bay-timefall-plates"
BUTTON = "#weather-toggle"


def check_assets():
    for name, dry in (("mountains", "mountains-clean"), ("platform", "platform"), ("doorway","doorway")):
        with Image.open(PLATES/"timefall"/(name+".png")) as wet, Image.open(PLATES/(dry+".png")) as original:
            assert wet.mode == "RGBA" and wet.size == original.size == (4224, 2376)
            assert not ImageChops.difference(wet.getchannel("A"), original.getchannel("A")).getbbox()
    with Image.open(PLATES/"timefall/clouds.png") as sky:
        assert sky.mode == "RGBA" and sky.size == (4096, 1024)
        seam = ImageChops.difference(sky.crop((0, 0, 1, 1024)), sky.crop((4095, 0, 4096, 1024)))
        assert max(hi for _, hi in seam.getextrema()) <= 1
    with Image.open(PLATES/"timefall/valley-still.png") as fog:
        assert fog.mode == "RGBA" and fog.size == (2112, 1188)
        frame = fog.crop((96,54,2016,1134)).resize(tuple(FRAME.values()))
        alpha = frame.getchannel("A")
        assert alpha.crop((480,351,752,410)).getextrema() == (0,0)
        for zone in ((838,384,1020,440), (810,240,1040,300), (310,321,417,361)):
            assert alpha.crop(zone).getextrema()[1] > 55
        visible = alpha.point(lambda level:255 if level>45 else 0)
        assert max(v[1] for v in ImageStat.Stat(frame.convert("RGB"), visible).extrema)<94
    with Image.open(PLATES/"timefall/puddles.png") as puddles, Image.open(PLATES/"platform.png") as deck:
        assert puddles.mode == "RGBA" and puddles.size == deck.size
        wet = puddles.getchannel("A")
        assert wet.getextrema() == (0,255) and sum(wet.histogram()[160:]) > 90000
        assert sum(ImageChops.subtract(wet,deck.getchannel("A")).histogram()[16:]) < 16
    seconds = {}
    for name in ("warning", "rain-loop"):
        with wave.open(str(ROOT/"scene/audio"/f"timefall-{name}.wav")) as recording:
            seconds[name] = recording.getnframes()/recording.getframerate()
    print("Identical terrain / railing alpha, seamless cloud atlas. WAV durations:", seconds, flush=True)
    return seconds


def shot(page):
    return Image.open(io.BytesIO(page.screenshot())).convert("RGB")


def photo_labels(labels, fallback):
    try:
        return ImageFont.truetype("msyh.ttc", 23), labels
    except OSError:
        return ImageFont.load_default(size=22), fallback


def comparison(path, dry, rain):
    sheet = Image.new("RGB", (2572, 766), "#131b20")
    draw = ImageDraw.Draw(sheet)
    font, labels = photo_labels(("晴朗", "时间雨"), ("Clear", "Timefall"))
    for x, frame, label in zip((0, 1292), (dry, rain), labels):
        draw.text((x+10, 6), label, font=font, fill="#dce3e2")
        sheet.paste(frame.resize((1280, 720), Image.Resampling.LANCZOS), (x, 46))
    sheet.save(path, quality=95, subsampling=0)


def detail_sheet(path, first, later):
    assert first.size == later.size == (3840,2160)
    sheet = Image.new("RGB",(3840,2160),"#131b20")
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("msyh.ttc",45)
        labels = ("外平台与扶手  ·  4K 实机局部","栏杆倒影与水面落点","同一处积水  ·  0.20 秒后")
    except OSError:
        font = ImageFont.load_default(size=43)
        labels = ("Platform and rails / 4K camera detail","First frame","Same water / 0.20 s later")
    draw.text((30,14),labels[0],font=font,fill="#dce3e2")
    deck = first.crop((690,842,3500,1544))
    sheet.paste(deck.resize((3840,960),Image.Resampling.LANCZOS),(0,85))
    for x, label, source in ((0,labels[1],first),(1930,labels[2],later)):
        draw.text((x+30,1062),label,font=font,fill="#dce3e2")
        pool = source.crop((945,1193,1570,1534))
        sheet.paste(pool.resize((1910,1042),Image.Resampling.LANCZOS),(x,1118))
    sheet.save(path,quality=97,subsampling=0)


def capture_art(browser, entry, overview, detail, full=None, motion=None, ffmpeg=None):
    from capture_timefall_motion import FRAME_CLOCK, encode, still
    page = browser.new_page(viewport={"width":1920,"height":1080},device_scale_factor=2)
    session = page.context.new_cdp_session(page)
    session.send("Emulation.setDeviceMetricsOverride",
                 {"width":1920,"height":1080,"deviceScaleFactor":2,"mobile":False})
    page.add_init_script(FRAME_CLOCK)
    page.goto(entry)
    page.wait_for_function("RidgeWeather.mode==='dynamic'",timeout=60000)
    page.mouse.move(960,540)
    dry = shot(page) if overview else None
    page.locator(BUTTON).focus()
    page.keyboard.press("Space")
    page.locator("body[data-weather=timefall]").wait_for(timeout=45000)
    page.locator(WET+" .bay-valley-fog").wait_for(timeout=60000)
    page.locator(WET+" .timefall-water").wait_for(timeout=45000)
    page.locator(BUTTON).evaluate("el=>el.blur()")
    page.evaluate("freezeRainCapture()")
    wet = still(session)
    # A 4K viewport can run out of compositor tiles while both skies are
    # present. Check the actual visible floor and jambs against the Blender
    # plate, excluding interface labels and anti-aliased silhouette edges.
    with Image.open(PLATES/"timefall/doorway.png") as door:
        reference = door.crop((192,108,4032,2268)).resize((1440,810),Image.Resampling.LANCZOS)
        diff = ImageChops.difference(wet.resize(reference.size).convert("RGB"), reference.convert("RGB"))
        opaque = reference.getchannel("A").point(lambda a:255 if a==255 else 0)
        for box in ((28,658,750,793),(1290,405,1420,575),(138,30,210,250),(780,600,1140,770)):
            error = max(ImageStat.Stat(diff.crop(box),opaque.crop(box)).mean)
            assert error < 6, ("4K foreground",box,error)
    if overview:
        comparison(overview,dry,wet)
    if full:
        wet.save(full,quality=97,subsampling=0)
    if detail:
        page.evaluate("for(let i=0;i<6;i++) advanceRainCapture(1000/30)")
        detail_sheet(detail,wet,still(session))
    if motion:
        encode(page, session, motion, ROOT/"scene/audio/timefall-rain-loop.wav", ffmpeg)
    page.close()


def check_water(page):
    water = page.locator(WET+" .timefall-water")
    readings = water.evaluate("""async c=>{
      const image=new Image();
      const deck=document.querySelector('#bay-timefall-plates > img[src*="platform.png"]');
      image.src=new URL('puddles.png',deck.src);
      await image.decode();
      const m=document.createElement('canvas');m.width=c.width;m.height=c.height;
      const surfaceBox=c.getBoundingClientRect(), deckBox=deck.getBoundingClientRect();
      const kx=image.naturalWidth/deckBox.width,ky=image.naturalHeight/deckBox.height;
      const g=m.getContext('2d');
      g.drawImage(image,(surfaceBox.x-deckBox.x)*kx,(surfaceBox.y-deckBox.y)*ky,
          surfaceBox.width*kx,surfaceBox.height*ky,0,0,m.width,m.height);
      const mask=g.getImageData(0,0,m.width,m.height).data;
      const read=document.createElement('canvas');read.width=c.width;read.height=c.height;
      const surface=read.getContext('2d',{willReadFrequently:true});
      function pixels(){
        surface.clearRect(0,0,c.width,c.height);surface.drawImage(c,0,0);
        return surface.getImageData(0,0,c.width,c.height).data;
      }
      const before=pixels();
      await new Promise(r=>setTimeout(r,240));
      const after=pixels();
      let outside=0,wet=0,changed=0;
      for(let i=3;i<mask.length;i+=4){
        if(after[i]>16){
          wet++;
          if(mask[i]<4 && ![-1,0,1].some(dy=>[-1,0,1].some(dx=>mask[i+4*(dy*c.width+dx)]>4))) outside++;
        }
        if(mask[i]>225 && Math.abs(before[i-2]-after[i-2])>2) changed++;
      }
      // A moving highlight cannot reverse a 200-level black/white edge.
      // Replace only the reflection source in a second copy of the real pass.
      const pattern=document.createElement('canvas');pattern.width=image.width;pattern.height=image.height;
      const ink=pattern.getContext('2d');
      ink.fillStyle='#111';ink.fillRect(0,0,pattern.width,pattern.height);
      ink.fillStyle='#eee';
      for(let x=0;x<pattern.width;x+=24)ink.fillRect(x,0,12,pattern.height);
      const test=GrayridgeRainSurface.create(GrayridgeBayPlates,image,pattern).water;
      test.resize(c.width/test.bounds.w);
      const sample=t=>{
        test.draw(t);surface.clearRect(0,0,read.width,read.height);surface.drawImage(test.canvas,0,0);
        return surface.getImageData(0,0,read.width,read.height).data;
      };
      const t0=sample(1.05),t1=sample(1.26);
      let brighter=0,darker=0;
      for(let i=3;i<t0.length;i+=4){
        if(t0[i]<245 || t1[i]<245)continue;
        const delta=t1[i-2]-t0[i-2];
        if(delta>80)brighter++;
        if(delta<-80)darker++;
      }
      test.canvas.getContext('webgl').getExtension('WEBGL_lose_context')?.loseContext();
      return [outside,wet,changed,brighter,darker];
    }""")
    assert readings[0] < 5 and min(readings[1:]) > 140, readings
    print("Water outside matte / visible / moving RGB / light-to-dark edge swaps in each direction:",readings,flush=True)


def check_storm_air(page):
    values=page.locator(WET+" .bay-valley-fog").evaluate("""async fog=>{
      const m=document.createElement('canvas');m.width=1440;m.height=810;
      const g=m.getContext('2d',{willReadFrequently:true});
      function frame(){
        g.clearRect(0,0,1440,810);
        g.drawImage(fog,fog.width/22,fog.height/22,fog.width/1.1,fog.height/1.1,0,0,1440,810);
        return g.getImageData(0,0,1440,810).data;
      }
      const a=frame();await new Promise(resolve=>setTimeout(resolve,2200));const b=frame();
      return [[480,351,752,410],[838,384,1020,440],[915,136,980,181]].map(([x0,y0,x1,y1])=>{
        let change=0,max=0;
        for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
          const i=(1440*y+x)*4+3;change+=Math.abs(a[i]-b[i]);max=Math.max(max,b[i]);
        }
        return [change/((x1-x0)*(y1-y0)),max];
      });
    }""")
    assert values[0]==[0,0] and all(delta>.55 and peak>40 for delta,peak in values[1:]), values
    print("2.2 s fog change and peak alpha, near trees / valley rain / summit:", values,flush=True)


def check_occlusion(page):
    # Turn the rain field white and then black. Any difference under a solid
    # door or (for the far rain) a railing means rain is visible indoors.
    def mask(name):
        box = page.locator(f'{WET} > img[src*="{name}.png"]').bounding_box()
        with Image.open(PLATES/(name+".png")) as im:
            rx, ry = im.width/box["width"], im.height/box["height"]
            return im.getchannel("A").transform(tuple(FRAME.values()), Image.Transform.AFFINE,
                (rx, 0, -box["x"]*rx, 0, ry, -box["y"]*ry), Image.Resampling.BILINEAR)
    for x, y in ((1439, 809), (1, 1)):
        page.mouse.move(x, y)
        page.wait_for_timeout(1250)
        door, deck = mask("doorway"), mask("platform")
        assert page.locator(WET+" .timefall-water").evaluate("""el=>el.style.transform===
          el.parentElement.querySelector('img[src*="platform.png"]').style.transform""")
        for field, cover in (("near", door), ("middle", ImageChops.lighter(door, deck)), ("far", ImageChops.lighter(door, deck))):
            opaque = cover.filter(ImageFilter.MinFilter(3)).point(lambda v: 255 if v == 255 else 0)
            css = page.add_style_tag(content=f".timefall-rain-{field} {{background:black}}")
            black = shot(page)
            css.evaluate("el=>el.textContent=el.textContent.replace('black','white')")
            white = shot(page)
            css.evaluate("el=>el.remove()")
            delta = ImageChops.difference(black, white)
            assert max(ImageStat.Stat(delta, opaque).mean) < .45
            assert min(ImageStat.Stat(delta).mean) > 20
    print("All three rain depths occluded at opposite camera limits", flush=True)


TRACE = """addEventListener('weather:warning', event=>{
  (window.transitions??=[]).push('warning');
  const track=document.querySelector('#timefall-warning');
  const readings=window.warningSamples=[];
  function sample(){
    if(document.body.dataset.weather!=='warning') return;
    const stack=document.querySelector('#bay-timefall-plates'), field=stack.querySelector('.timefall-rain-near');
    readings.push([track.currentTime/track.duration, Number(stack.style.opacity), Number(field.style.opacity)]);
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
});
addEventListener('weather:timefall',()=>transitions.push('timefall'))"""


def check_flow(browser, entry, seconds):
    page = browser.new_page(viewport=FRAME, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script(TRACE)
    page.goto(entry)
    page.wait_for_function("RidgeWeather.mode==='dynamic'", timeout=45000)
    button = page.locator(BUTTON)
    button.click()
    page.mouse.move(720, 405)
    page.locator("body[data-weather=timefall]").wait_for(timeout=45000)
    page.wait_for_function("!document.querySelector('#timefall-rain').paused")
    data = page.evaluate("""() => {
      const w=document.querySelector('#timefall-warning'), r=document.querySelector('#timefall-rain');
      return [w.duration,w.currentTime,w.ended,r.duration,r.loop,transitions,warningSamples];
    }""")
    print("Browser audio and transition samples:", data[:6], len(data[6]), flush=True)
    assert data[:5] == [seconds["warning"], seconds["warning"], True, seconds["rain-loop"], True]
    assert data[5] == ["warning", "timefall"]
    assert any(.15 < t < .61 and 0 < light < 1 and rain == 0 for t, light, rain in data[6]), data[6]
    assert any(.67 < t < 1 and 0 < rain < 1 for t, light, rain in data[6]), data[6]
    page.locator(WET+" .bay-valley-fog").wait_for(timeout=45000)
    assert page.locator(WET+' > img[src*="valley-still"]').is_hidden()
    assert page.locator("body").get_attribute("data-projection") == "bay"
    check_water(page)
    check_storm_air(page)
    check_occlusion(page)
    page.locator("#bay-sound").click()
    assert page.evaluate("document.querySelector('#timefall-rain').muted && document.querySelector('#timefall-warning').muted")
    page.evaluate("""() => {
      const contact=document.querySelector('#bay-contact');
      new MutationObserver(records=>{
        if(records.some(r=>r.oldValue!==null)) window.sawWetRipple=true;
      }).observe(contact,{attributes:true,attributeOldValue:true,attributeFilter:['hidden']});
    }""")
    page.mouse.click(790, 390)
    page.wait_for_function("window.sawWetRipple===true", timeout=8000)
    page.locator("body[data-projection=map][data-weather=timefall]").wait_for(timeout=25000)
    page.locator("#sound-toggle").click()
    assert not page.evaluate("document.querySelector('#timefall-rain').muted")
    page.locator('.selectors [data-site="transfer"]').click()
    page.wait_for_function("document.querySelector('#site-code').textContent==='T-03'")
    for width, height in ((1440, 810), (390, 844), (844, 390)):
        page.set_viewport_size({"width":width, "height":height})
        clear = button.evaluate("""el=>{
          const a=el.getBoundingClientRect();
          return document.elementFromPoint(a.x+a.width/2,a.y+a.height/2).closest('button')===el &&
            [...document.querySelectorAll('.course-switch button:not([hidden]), .selectors, .camera-tools')].every(b=>{
              const r=b.getBoundingClientRect();
              return a.right<=r.left || r.right<=a.left || a.bottom<=r.top || r.bottom<=a.top;
            });
        }""")
        assert clear, (width, height)
    page.locator("#stow-map").click()
    page.locator("body[data-projection=bay][data-weather=timefall]").wait_for()
    button.click()
    page.locator("body[data-weather=clear]").wait_for()
    assert page.locator(WET).is_hidden() and page.locator("#timefall-rain").evaluate("el=>el.paused && el.volume===0")
    assert not errors, errors
    page.close()
    print("Full warning, late rain, both mute buttons, map entry / return, touch and desktop controls passed", flush=True)


def check_interruptions(browser, entry):
    # A different length on the same URL catches a wall-clock or hardcoded
    # timing regression. Both phrases here are copies of the real recording.
    with wave.open(str(ROOT/"scene/audio/timefall-warning.wav")) as source:
        test_duration = 2*source.getnframes()/source.getframerate()
        twice = io.BytesIO()
        with wave.open(twice, "wb") as dest:
            dest.setparams(source.getparams())
            dest.writeframes(source.readframes(source.getnframes())*2)
    page = browser.new_page(viewport={"width":844, "height":390}, reduced_motion="reduce", has_touch=True)
    page.route("**/timefall-warning.wav", lambda r: r.fulfill(body=twice.getvalue(), content_type="audio/wav"))
    page.add_init_script(TRACE)
    page.goto(entry+"?view=map")
    page.locator("body[data-projection=map]").wait_for()
    button = page.locator(BUTTON)
    button.evaluate("el=>el.dataset.rainStart='.78'")
    button.click()
    page.wait_for_function("""() => {
      const w=document.querySelector('#timefall-warning');
      return document.body.dataset.weather==='warning' && w.currentTime>w.duration*.22;
    }""")
    t, light, rain = page.evaluate("""() => {
      const w=document.querySelector('#timefall-warning'), stack=document.querySelector('#bay-timefall-plates');
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));
      return [w.currentTime,Number(stack.style.opacity),Number(stack.querySelector('.timefall-rain-near').style.opacity)];
    }""")
    page.wait_for_timeout(350)
    assert page.locator("#timefall-warning").evaluate("el=>el.paused && el.currentTime") == t
    assert .05 < light < .6 and rain == 0
    page.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_function("!document.querySelector('#timefall-warning').paused")
    levels = page.evaluate("""async () => {
      const w=document.querySelector('#timefall-warning'), b=document.querySelector('#weather-toggle');
      b.click();
      const initial=w.volume;
      await new Promise(resolve=>setTimeout(resolve,55));
      const fading=w.volume, brightness=Number(document.querySelector('#bay-timefall-plates').style.opacity);
      b.click();
      return [initial,fading,brightness];
    }""")
    assert 0 < levels[1] < levels[0] and levels[2] > 0, levels
    page.locator("#sound-toggle").click()
    page.locator("body[data-weather=timefall][data-projection=map]").wait_for(timeout=15000)
    playback = page.evaluate("""() => {
      const w=document.querySelector('#timefall-warning'), r=document.querySelector('#timefall-rain');
      return [transitions,w.duration,w.ended,w.muted,r.muted,!r.paused,warningSamples];
    }""")
    assert playback[:6] == [["warning", "warning", "timefall"], test_duration, True, True, True, True]
    assert any(.66 < p < .75 and 0 < light < 1 and rain == 0 for p, light, rain in playback[6])
    assert any(.83 < p < .96 and 0 < rain < 1 for p, _, rain in playback[6])
    assert page.locator(WET+' > img[src*="valley-still"]').is_visible()
    near = page.locator(".timefall-rain-near")
    still = near.evaluate("el=>el.toDataURL()")
    page.wait_for_timeout(160)
    assert near.evaluate("el=>el.toDataURL()") == still
    assert not page.locator(WET+" .bay-weather-layer").count()
    page.locator("#stow-map").click()
    page.locator("body[data-projection=bay][data-weather=timefall]").wait_for()
    page.close()
    print("Direct map, alternate recording length, hidden-tab pause, warning release, rapid reversal and reduced motion passed", flush=True)


def check_fallback(browser, entry):
    page = browser.new_page(viewport={"width":960, "height":540})
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...rest){
        return type.includes('webgl') ? null : get.call(this,type,...rest);
      };""")
    asset = "**/timefall/platform.png*"
    page.route(asset, lambda r: r.abort())
    page.goto(entry)
    button = page.locator(BUTTON)
    button.click()
    page.wait_for_function("document.querySelector('#weather-status').textContent.length>0")
    assert button.get_attribute("aria-pressed")=="false" and page.locator("#bay-photo").is_visible()
    page.unroute(asset)
    button.click()
    page.locator("body[data-weather=timefall]").wait_for(timeout=20000)
    assert page.locator(WET+' > img[src*="valley-still"]').is_visible()
    assert not page.locator(WET+" .bay-weather-layer").count()
    page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));""")
    rain = page.locator(".timefall-rain-far")
    hidden = rain.evaluate("el=>el.toDataURL()")
    page.wait_for_timeout(150)
    assert rain.evaluate("el=>el.toDataURL()") == hidden and page.locator("#timefall-rain").evaluate("el=>el.paused")
    page.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_timeout(200)
    assert rain.evaluate("el=>el.toDataURL()") != hidden
    assert not errors, errors
    page.close()
    print("Missing-plate retry, static fog without WebGL, hidden rain and ambience pause / resume passed", flush=True)


def bake_fog(browser, entry):
    # Read the exact initial premultiplied fog pass, with no platform, forest
    # colour or sky in it. This plate also covers WebGL context loss.
    page = browser.new_page(viewport=FRAME, device_scale_factor=1)
    page.add_init_script("window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{}")
    page.goto(entry + "?view=map")
    page.evaluate("""async () => {
      const wet=RidgeBayView.timefall;
      await wet.prepare();
      wet.resize(...GrayridgeBayPlates.plate);
      wet.set(1,0);
    }""")
    selector = "#bay-timefall-plates .bay-valley-fog"
    page.wait_for_function("s=>!!document.querySelector(s)", arg=selector, polling=100, timeout=60000)
    encoded = page.locator(selector).evaluate("el=>el.toDataURL().split(',')[1]")
    with Image.open(io.BytesIO(base64.b64decode(encoded))) as image:
        assert image.mode == "RGBA" and image.size == (2112, 1188)
        lo, hi = image.getchannel("A").getextrema()
        assert lo == 0 and hi > 120, (lo, hi)
        image.save(PLATES / "timefall" / "valley-still.png", optimize=True)
    page.close()
    print("Baked static valley fog at the calibrated half resolution", flush=True)


class Quiet(PreviewHandler):
    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bake-fog", action="store_true", help="Regenerate the static fallback with the production shader")
    parser.add_argument("--comparison", type=Path, help="Save the two weather states from the same browser camera")
    parser.add_argument("--detail",type=Path,help="Save native browser crops of standing water and storm forest")
    parser.add_argument("--full",type=Path,help="Save the whole 4K rain frame")
    parser.add_argument("--motion",type=Path,help="Record eight seconds of live rain with the approved ambience")
    parser.add_argument("--ffmpeg",type=Path,help="FFmpeg executable for motion export")
    args = parser.parse_args()
    with PreviewServer(("127.0.0.1", 0), partial(Quiet, directory=LAB)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        entry = f"http://127.0.0.1:{server.server_port}/ridge-relay/"
        browser = pw.chromium.launch(channel="msedge" if sys.platform == "win32" else None,
                                     args=["--enable-unsafe-swiftshader"])
        try:
            if args.bake_fog:
                bake_fog(browser, entry)
            seconds = check_assets()
            check_flow(browser, entry, seconds)
            check_interruptions(browser, entry)
            check_fallback(browser, entry)
            if any((args.comparison,args.detail,args.full,args.motion)):
                capture_art(browser,entry,args.comparison,args.detail,args.full,args.motion,args.ffmpeg)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
