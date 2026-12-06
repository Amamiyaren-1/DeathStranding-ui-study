"""Check the MEDA opening and the independent Grayridge editor from their actual entries."""
import io
import sys
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import ThreadingHTTPServer
from math import dist
from pathlib import Path
from statistics import correlation
from threading import Thread
from urllib.parse import parse_qs, urlsplit

from PIL import Image, ImageChops, ImageFilter, ImageStat
from playwright.sync_api import sync_playwright

from serve_preview import LAB, PreviewHandler


def check_mixed_preview(browser):
    # Simulate a preview retaining the pre-expansion height script and 8:5
    # plate. Also return that plate on the first versioned image request.
    class QuietPreview(PreviewHandler):
        def log_message(self, *args):
            pass

    stale=io.BytesIO()
    Image.new("RGB",(24,15)).save(stale,format="WEBP")
    context=browser.new_context(viewport={"width":1722,"height":1227})
    context.route("**/relief.js",lambda route: route.fulfill(content_type="text/javascript",body="window.RidgeLand={}"))
    requests=[]
    def terrain(route):
        query=parse_qs(urlsplit(route.request.url).query)
        requests.append(query)
        if "retry" in query:
            route.continue_()
        else:
            route.fulfill(content_type="image/webp",body=stale.getvalue())
    context.route("**/land/grayridge.webp*",terrain)
    with ThreadingHTTPServer(("127.0.0.1",0),partial(QuietPreview,directory=LAB)) as server:
        thread=Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            page=context.new_page()
            response=page.goto(f"http://127.0.0.1:{server.server_port}/ridge-relay/?view=map")
            assert response.headers["cache-control"]=="no-cache"
            page.wait_for_selector("body[data-projection=map]")
            assert requests and all("v" in q for q in requests) and any("retry" in q for q in requests)
            coverage=page.locator("#projected-land").evaluate("""c=>{
              const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height).data;
              let filled=0;
              for (let i=3;i<d.length;i+=16) if (d[i]>160) filled++;
              return filled/(d.length/16);
            }""")
            assert coverage>.25 and page.locator("#scale-label").inner_text()!="20 m",coverage
            page.locator('.selectors [data-site="transfer"]').click()
            page.wait_for_function("document.getElementById('site-code').textContent==='T-03'")
            print(f"Mixed preview cache: recovered terrain coverage {coverage:.0%} and reached T-03")
        finally:
            context.close()
            server.shutdown()
            thread.join()

def blue_fraction(deck):
    image = Image.open(io.BytesIO(deck.screenshot())).convert("RGB")
    image.thumbnail((120, 80))
    pixels = image.load()
    samples = (pixels[x, y] for y in range(image.height) for x in range(image.width))
    return sum(b > 81 and b - r > 45 and b - g > 14 for r, g, b in samples) / (image.width * image.height)


def opening_pixels(page):
    frame = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    w, h = frame.size
    scale = min(w*.95/1066, h*.96/600)
    def crop(box):
        x0,y0,x1,y1 = box
        return frame.crop((round(w*.5+(x0-652)*scale), round(h*.48+(y0-282)*scale),
                           round(w*.5+(x1-652)*scale), round(h*.48+(y1-282)*scale)))
    gold = crop((415,251,649,332))
    land = crop((420,104,540,212))
    def pixels(image):
        data=image.load()
        return (data[x,y] for y in range(image.height) for x in range(image.width))
    dots = sum(r>125 and r>1.23*g and g>b*1.55 for r,g,b in pixels(gold))
    blue = sum(b-r>64 and g-r>38 for r,g,b in pixels(land)) / (land.width*land.height)
    return dots, blue


def same_picture(before, after):
    # Compositing a resized canvas can round a handful of antialiased pixels
    # differently from repainting it at that size.
    diff = ImageChops.difference(Image.open(io.BytesIO(before)), Image.open(io.BytesIO(after)))
    return max(ImageStat.Stat(diff).mean) < .02


def check_clock_docking(page):
    # Sample the painted circles. The clock canvas also contains both moving
    # branches, so its bounding box cannot tell us where the dial actually is.
    canvas = page.locator("#clock-motion")
    canvas.evaluate("""c => {
      const g=c.getContext('2d'), arc=g.arc;
      c.circles={};
      g.arc=function(x,y,r,...args) {
        const key=r===58.8?'dial':r>13 && r<32?'satellite':null;
        if (key) {
          const m=g.getTransform();
          c.circles[key]=[m.a*x+m.e,m.d*y+m.f,m.a*r];
        }
        return arc.call(g,x,y,r,...args);
      };
    }""")
    read = """c => {
      const box=c.getBoundingClientRect();
      const circle=key=>{
        const [x,y,r]=c.circles[key], k=box.width/c.width;
        return [box.x+x*k,box.y+y*box.height/c.height,r*k];
      };
      const label=id=>{const b=document.getElementById(id).getBoundingClientRect();return [b.x,b.y,b.width];};
      return [circle('dial'),circle('satellite'),label('clock-period'),label('clock-sector')];
    }"""
    age = 0
    frames = []
    turn = page.evaluate("MedaOpening.at(133)+3000")
    for offset in (-245, -65, 86, 430, 555):
        target = round(turn+offset)
        page.clock.run_for(target-age)
        age = target
        frames.append(canvas.evaluate(read))
    initial, lead, turned, upper_settled, parked = frames
    assert initial[0][1]-lead[0][1] > 20 and lead[0][0] > initial[0][0]
    assert dist(lead[0][:2],lead[1][:2]) > dist(initial[0][:2],initial[1][:2])+8
    assert abs(lead[0][2]-initial[0][2]) < .10*(initial[0][2]-parked[0][2])
    assert abs(turned[0][2]-parked[0][2]) < .5 and turned[0][1]-parked[0][1] > 10
    assert dist(upper_settled[2],parked[2]) < .5 and dist(upper_settled[3],parked[3]) > 2
    assert parked[0][2] > 36 and canvas.is_visible()
    canvas.evaluate("c=>{delete c.getContext('2d').arc;delete c.circles;}")
    page.clock.run_for(4880-age)
    print("Dial leads the satellite, contracts on the hand change, then SYNC and RELAY settle in order")


def check_instrument_motion(page):
    canvas=page.locator("#clock-motion")
    # Read just the two dotted traces. Neither crop contains a clock hand;
    # a moving hand cannot make a frozen trace pass this check.
    read="""c => {
      const g=c.getContext('2d'), k=c.width/477;
      return [[829,295,863,343],[943,349,975,400]].map(([x,y,r,b])=>{
        const w=Math.round((r-x)*k), h=Math.round((b-y)*k);
        const d=g.getImageData(Math.round((x-765)*k),Math.round((y+30)*k),w,h).data;
        let hash=0,weight=0,moment=0;
        for(let j=0;j<h;j++) for(let i=0;i<w;i++) {
          const a=d[4*(j*w+i)+3];
          hash=(Math.imul(hash,31)+a)|0; weight+=a; moment+=a*j;
        }
        return [hash,moment/(weight*k)];
      });
    }"""
    frames=[]
    for _ in range(76):
        page.clock.run_for(16)
        frames.append(canvas.evaluate(read))
    for k in (0,1):
        hashes,centres=zip(*(f[k] for f in frames))
        moving=sum(a!=b for a,b in zip(hashes,hashes[1:]))
        step=max(abs(a-b) for a,b in zip(centres,centres[1:]))
        assert moving==len(frames)-1 and max(centres)-min(centres)>3 and step<5, (k,moving,step,centres)
        print(f"Trace {k+1}: {moving} consecutive updates, largest centroid step {step:.2f} reference pixels")
    page.emulate_media(reduced_motion="reduce")
    page.clock.run_for(32)
    still=canvas.evaluate(read)
    page.clock.run_for(192)
    assert canvas.evaluate(read)==still
    page.emulate_media(reduced_motion="no-preference")


def check_south_delivery(page):
    stage=page.locator("#map-overlay")
    stage.focus()
    page.keyboard.press("Home")
    page.locator('.selectors [data-site="transfer"]').click()
    page.clock.run_for(450)
    assert page.locator("#site-code").inner_text()=="T-03"
    assert "南谷桥" in page.locator("#profile").get_attribute("aria-label")
    distance,height,dx,dz=page.evaluate("""() => {
      const ground=RidgeMap.siteGround('transfer'), p=RidgeLand.project(...ground);
      const g=RidgeLand.unproject(p.x,p.y);
      if (p.y<=1000 || !RidgeLand.visible(...ground)) throw Error('Destination outside the new survey');
      return [RidgeMap.southProfile.length,Math.round(RidgeLand.heightAt(...ground)),g[0]-ground[0],g[1]-ground[1]];
    }""")
    assert abs(dx)<1e-6 and abs(dz)<1e-6
    assert page.locator("#route-length").text_content()==f"{distance/1000:.2f}km"
    assert page.locator("#peak-height").text_content()==f"{height}m"
    # Click bare ground south of the original plate through the ordinary
    # pointer handler. Its readout must sample the actual clicked pixel.
    x,y,elevation=page.evaluate("""() => {
      const r=document.getElementById('terrain-plate').getBoundingClientRect(), s=r.width/RidgeLand.width;
      const p=RidgeLand.project(.573,1.175);
      const x=Math.round(r.x+p.x*s), y=Math.round(r.y+p.y*s);
      const ground=RidgeLand.unproject((x-r.x)/s,(y-r.y)/s);
      return [x,y,Math.round(RidgeLand.heightAt(...ground))];
    }""")
    page.mouse.click(x,y)
    page.clock.run_for(450)
    assert page.locator("#site-title").inner_text()=="地图位置"
    assert page.locator("#point-height").text_content()==f"{elevation}m"
    target=page.locator('.hotspot[data-site="transfer"]')
    target.click()
    page.keyboard.press("1")
    page.keyboard.press("r")
    page.keyboard.press("3")
    page.keyboard.press("r")
    page.clock.run_for(450)
    d=page.evaluate("""RidgeMap.measureRoute(['station','transfer'].map(id=>RidgeMap.siteGround(id))).length""")
    assert page.locator("#route-length").text_content()==f"{d/1000:.2f}km"
    assert page.locator(".waypoint").count()==2
    assert page.locator("#route-action").get_attribute("aria-pressed")=="false"
    print(f"South bridge delivery road {distance/1000:.2f} km, destination {height} m, cross-district custom route verified")


def check_pan_outline(page):
    stage = page.locator("#map-overlay")
    stage.focus()
    page.keyboard.press("Home")
    box = stage.bounding_box()
    x, y = box["x"] + .42*box["width"], box["y"] + .43*box["height"]
    canvas = page.locator("#projected-land")
    # Paint only the actual map canvas black on white. This measures coverage
    # after the edge curvature, including in offline file:// previews.
    style = """#projected-land { filter: brightness(0) !important }
        #map-stage { background: white !important }
        #hud, #projection, #relay-clock, #stow-map, .bay-lens { visibility: hidden !important }"""

    def silhouette():
        im = Image.open(io.BytesIO(canvas.screenshot(style=style))).convert("L")
        return im.crop((2,2,im.width-2,im.height-2)).point(lambda v: 255 if v < 128 else 0)

    initial = silhouette()
    area = initial.histogram()[255]
    assert .15*initial.width*initial.height < area < .90*initial.width*initial.height

    def check_edge(action):
        changed = ImageChops.difference(initial,silhouette()).histogram()[255]
        assert changed <= 8, (action, changed, area)

    def drag(dx,dy):
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+dx,y+dy,steps=5)
        page.mouse.up()

    route = page.locator('.hotspot[data-site="route"]')
    before = route.bounding_box()
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+16,y+12,steps=3)
    check_edge("drag held")
    page.mouse.up()
    after = route.bounding_box()
    assert abs(after["x"]-before["x"]-16) < 2 and abs(after["y"]-before["y"]-12) < 2
    page.mouse.click(after["x"]+after["width"]/2,after["y"]+after["height"]/2)
    page.clock.run_for(400)
    assert page.locator("#site-code").inner_text() == "P-02"

    stage.focus()
    for _ in range(3):
        page.keyboard.press("+")
    check_edge("zoomed in")
    for sign in (1,-1):
        drag(sign*.38*box["width"],sign*.35*box["height"])
        check_edge("long drag")
    for _ in range(10):
        page.keyboard.press("-")
    assert page.locator("#zoom-out").is_disabled()
    for sign in (-1,1):
        drag(sign*.38*box["width"],sign*.35*box["height"])
        check_edge("survey limit")
    page.keyboard.press("Home")
    check_edge("reset")
    page.keyboard.press("3")
    check_edge("southern district")
    page.keyboard.press("Home")
    print(f"Fixed outline and moving route verified at {round(box['width'])} x {round(box['height'])}")


def check_push(page, age):
    # Sample the rendered page, including the three frames that used to go
    # empty. The branch northwest of the fork is visible at both map scales.
    frames = {}
    metrics = {}
    for n in [178.4, 184.4, 187.4, 188.4, 189.4, 190.4, 191.3, 192.5, 193.85, 195.8, 199.5]:
        ms = round(760 + (n - 129) * 41.184 + 8)
        page.clock.run_for(ms - age)
        age = ms
        shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
        if n in (178.4, 193.85):
            frames[n] = shot
        sample = shot.resize((720,450), Image.Resampling.BOX).crop((151,85,490,360))
        pixels = list(zip(*(band.tobytes() for band in sample.split())))
        roads = sum(g > 80 and g-r > 28 and b > g-42 for r,g,b in pixels)
        cyan = Image.new("L",sample.size)
        cyan.putdata([255 if b>157 and g>126 and b-r>88 else 0 for r,g,b in pixels])
        # Five contiguous bright pixels across survive erosion on coarse dots.
        broad = cyan.filter(ImageFilter.MinFilter(5)).histogram()[255]
        warm = sum(r>116 and g>98 and r-b>36 and g-b>14 for r,g,b in pixels)
        metrics[n] = (roads, broad, warm)
    assert min(row[0] for row in metrics.values()) > 2000, metrics
    assert metrics[192.5][1] > 3*max(metrics[191.3][1],metrics[193.85][1]) + 60, metrics
    assert metrics[195.8][2] > metrics[193.85][2] + 10, metrics
    before, after = frames.values()
    w,h = before.size
    k = min(w*.95/1066,h*.96/600)
    fork = (w*.5+(577-652)*k,h*.48+(301-282)*k)
    button = page.locator('.hotspot[data-site="route"]').bounding_box()
    saddle = (button["x"] + button["width"]/2,button["y"] + button["height"]/2)
    def branch(image,anchor,scale):
        x,y = anchor
        box = (x-46*scale,y-34*scale,x-12*scale,y-1*scale)
        green = image.getchannel("G").transform((40,40),Image.Transform.EXTENT,box,Image.Resampling.BICUBIC)
        detail = ImageChops.subtract(green,green.filter(ImageFilter.GaussianBlur(1.8)),offset=128)
        return detail.tobytes()
    a = branch(before,fork,k)
    # The footage registration is accurate to about one source pixel. Allow
    # that residual and subpixel rasterization when comparing the two roads.
    match = max(correlation(a,branch(after,(saddle[0]+dx*k,saddle[1]+dy*k),k*3.9))
                for dx in (-2,0,2) for dy in (-2,0,2))
    assert match > .42, (match, metrics)
    print(f"Road fork to pass at 3.9x: correlation {match:.2f}; coarse dots and fine station lights passed")


def check_ground_mark(page, point):
    # Read both map overlays. The middle must expose the rock, the four edges
    # must register a selection, and the only distant ink may be its fine lead.
    ink = page.evaluate("""([x,y]) => {
      const canvas=document.createElement('canvas');
      canvas.width=168; canvas.height=80;
      const ctx=canvas.getContext('2d');
      for (const id of ['plan-ink','leader']) {
        ctx.drawImage(document.getElementById(id),84-x,40-y);
      }
      const data=ctx.getImageData(0,0,168,80).data;
      let middle=0, outside=0; const quarters=[0,0,0,0];
      for(let i=0;i<data.length/4;i++) {
        if(data[i*4+3]<35) continue;
        const dx=i%168-84, dy=Math.floor(i/168)-40;
        if(Math.abs(dx)<4 && Math.abs(dy)<4) middle++;
        if(Math.abs(dx)>27 || Math.abs(dy)>21) outside++;
        else if(Math.abs(dx)>5 && Math.abs(dy)>2) quarters[(dx>0?1:0)+(dy>0?2:0)]++;
      }
      return {middle,outside,quarters};
    }""", point)
    assert ink["middle"] == 0 and min(ink["quarters"]) > 8 and ink["outside"] < 340, ink


def check_sailing_decay(browser, entry):
    page = browser.new_page(viewport={"width":1366, "height":768}, reduced_motion="reduce", offline=True)
    page.add_init_script("""
      window.sailingNotes=[];
      const tracked=new WeakMap();
      const start=AudioBufferSourceNode.prototype.start, stop=AudioBufferSourceNode.prototype.stop;
      AudioBufferSourceNode.prototype.start=function(at,...args){
        const buffer=this.buffer, bank=window.RidgeSoundBank;
        const clip=bank && buffer && ['enter','register'].find(id=>
          buffer.sampleRate===bank.rate && 4*Math.ceil(buffer.length*4/3)===bank.clips[id].length);
        if(clip){
          const note={clip,at,duration:buffer.duration};
          tracked.set(this,note);sailingNotes.push(note);
          this.addEventListener('ended',()=>note.ended=true);
          if(clip==='enter' && !window.sailingTail){
            const ch=buffer.getChannelData(0), rate=buffer.sampleRate;
            const rms=(from,to)=>{
              const part=ch.subarray(Math.round(from*rate),Math.round(to*rate));
              return Math.sqrt(part.reduce((s,v)=>s+v*v,0)/Math.max(1,part.length));
            };
            window.sailingTail=[rms(.48,.55),rms(buffer.duration-.024,buffer.duration)];
          }
        }
        return start.call(this,at,...args);
      };
      AudioBufferSourceNode.prototype.stop=function(at){
        const note=tracked.get(this);if(note)note.stop=at;
        return stop.call(this,at);
      };
    """)
    page.goto(entry+"?view=map")
    page.locator("body[data-projection=map]").wait_for()
    page.keyboard.down("x")
    page.locator("#hud[data-course=chart]").wait_for()
    page.keyboard.up("x")
    page.keyboard.press("ArrowRight")
    page.locator("#embark").click()
    page.wait_for_timeout(90)
    page.locator("#commit-sailing").click()
    page.wait_for_timeout(145)
    page.locator("#zoom-in").click()
    page.wait_for_function("sailingNotes.length===3 && sailingNotes.every(n=>n.ended)")
    prompt, confirm, accent = page.evaluate("sailingNotes")
    assert [n["clip"] for n in (prompt,confirm,accent)] == ["enter","enter","register"]
    assert 0 < confirm["at"]-prompt["at"] < prompt["duration"]
    assert abs(accent["at"]-confirm["at"]-.125) < .001
    assert all("stop" not in n for n in (prompt,confirm,accent))
    ring, end = page.evaluate("sailingTail")
    assert ring > .002 and end < ring*.035, (ring,end)
    page.close()
    print("Embark, fast confirmation and the following map input preserve the stereo decay")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge" if sys.platform == "win32" else None)
        check_mixed_preview(browser)
        page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1, offline=True)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        now = datetime(2026, 1, 1, tzinfo=timezone.utc)
        page.clock.install(time=now)
        page.clock.pause_at(now + timedelta(seconds=1))
        entry = (Path(__file__).resolve().parents[1] / "index.html").as_uri()
        page.goto(entry)
        page.evaluate("""Promise.all([document.fonts.ready, document.querySelector('#bay-scene img').decode(),
                      (async()=>{const im=new Image();im.src=RidgeAssets.url('land/meda-opening.webp');await im.decode();})()])""")
        page.clock.run_for(50)
        state = lambda: page.locator("body").get_attribute("data-projection")
        assert state() == "bay" and page.locator(".terminal").evaluate("e => e.inert")
        page.keyboard.press("Enter")
        assert state() == "loading"
        page.keyboard.press("Escape")
        page.clock.run_for(2300)
        assert state() == "bay" and page.locator("#bay-trigger").evaluate("e => e === document.activeElement")
        page.keyboard.press("m")
        page.keyboard.down("x")
        page.clock.run_for(500)
        page.keyboard.up("x")
        assert state() == "bay" and not page.locator("#map-workspace").is_visible()
        page.locator("#bay-sound").click()
        assert state() == "bay" and page.locator("#sound-toggle").get_attribute("aria-pressed") == "false"
        page.locator("#bay-sound").click()
        page.mouse.click(345, 427)
        assert state() == "loading" and page.locator("#bay-contact").is_visible()
        spot = page.locator("#bay-contact").bounding_box()
        assert abs(spot["x"]+spot["width"]/2-345) < 1 and abs(spot["y"]+spot["height"]/2-427) < 1
        page.mouse.click(345, 427)
        page.clock.run_for(420)
        assert page.locator("#projection").is_hidden() and page.locator("#relay-clock").is_hidden()
        page.mouse.click(345,427)
        age=420
        samples={}
        for ms in [788,830,950,993,1041,1153,1198,1360,1403,1640]:
            page.clock.run_for(ms-age)
            samples[ms]=opening_pixels(page)
            age=ms
        assert samples[788][0] > 15 and samples[830][0] < 8, samples
        assert samples[1041][1] > .90 and samples[993][1] < .02, samples
        assert samples[1153][0] > 1000 and samples[1198][0] < 12, samples
        assert samples[1360][1] > samples[1403][1]+.05, samples
        assert state()=="study" and page.locator(".terminal").evaluate("e=>e.inert")
        assert page.locator("#clock-period strong").inner_text().startswith("SYNC")
        assert page.locator("#clock-sector").is_visible()
        page.keyboard.press("r")
        page.clock.run_for(1008)
        frame=Image.open(io.BytesIO(page.screenshot())).convert("RGB")
        def district_pixel(u,v):
            k=min(1440*.95/1066,900*.96/600)
            return frame.getpixel((round(720+(u-652)*k),round(432+(v-282)*k)))
        blue=district_pixel(559,87)
        assert blue[2]-blue[0]>90 and blue[1]-blue[0]>60,blue
        check_push(page, 2648)
        assert state()=="zoom" and page.locator(".terminal").evaluate("e=>e.inert")
        page.mouse.click(650,450)
        assert page.locator(".waypoint").count()==0
        page.keyboard.press("Escape")
        assert state()=="bay" and page.locator("#projection").is_hidden()
        page.clock.run_for(1800)
        assert state()=="bay" and page.locator("#relay-clock").is_hidden()
        page.emulate_media(reduced_motion="reduce")
        page.keyboard.press("Enter")
        assert state()=="map" and not page.locator("#bay-contact").is_visible()
        page.locator("#stow-map").click()
        page.emulate_media(reduced_motion="no-preference")
        page.keyboard.press("Space")
        page.clock.run_for(1600)
        page.emulate_media(reduced_motion="reduce")
        page.clock.run_for(48)
        assert state()=="map"
        page.keyboard.press("Escape")
        page.emulate_media(reduced_motion="no-preference")
        page.mouse.click(510,452)
        check_clock_docking(page)
        assert state()=="map" and page.locator("#map-overlay").evaluate("e=>e===document.activeElement")
        assert page.locator("#readout").is_visible() and not page.locator(".terminal").evaluate("e=>e.inert")
        hand=page.locator("#clock-motion").screenshot()
        page.clock.run_for(1016)
        assert not same_picture(hand, page.locator("#clock-motion").screenshot())
        check_instrument_motion(page)
        print("Doorway delay, two blue flashes, exposed overview, selected district, lift, cancel, clock and handoff passed")
        deck = page.locator(".panel-deck")
        section = page.locator("#terrain-section")
        shutter = page.locator(".shutter")

        def check(action, code, ground=None):
            action()
            page.clock.run_for(128)
            if ground:
                check_ground_mark(page, ground)
            peak = blue_fraction(deck)
            page.clock.run_for(306)
            if ground:
                check_ground_mark(page, ground)
            settled = blue_fraction(deck)
            assert peak > .75 and peak - settled > .48, (code, peak, settled)
            assert shutter.evaluate("e => +getComputedStyle(e).opacity") == 0
            assert page.locator("#site-code").text_content() == code
            print(f"{code or 'terrain'}: blue coverage {peak:.0%} / settled {settled:.0%}")
            return section.evaluate("canvas => canvas.toDataURL()")

        plate = page.locator("#terrain-plate").bounding_box()
        stage = page.locator("#map-overlay").bounding_box()
        # Open air between the northern spurs must not select invisible ground.
        notch = page.evaluate("RidgeLand.project(.595,.157)")
        scale=plate["width"]/1600
        page.mouse.click(plate["x"] + notch["x"]*scale, plate["y"] + notch["y"]*scale)
        page.clock.run_for(400)
        assert page.locator("#site-code").text_content() == "R-02"
        def on_plate(x, y):
            return (round(plate["x"] + x/1440*plate["width"]), round(plate["y"] + y/900*1000*scale))
        def local(p):
            return (round(p[0]-stage["x"]), round(p[1]-stage["y"]))
        a, b, c = map(lambda p: on_plate(*p), [(310, 700), (465, 540), (800, 560)])
        first = check(lambda: page.mouse.click(*a), "", local(a))
        assert check(lambda: page.mouse.click(*b), "", local(b)) != first
        check(lambda: page.mouse.click(*a), "", local(a))
        check(lambda: page.keyboard.press("r"), "C1")
        second = check(lambda: page.mouse.click(*b), "C2")
        third = check(lambda: page.mouse.click(*c), "C3")
        assert third != second and page.locator("#route-length").text_content() == "3.96km"
        assert check(lambda: page.mouse.click(*b), "C2") == second
        check(lambda: page.keyboard.press("Delete"), "C1")
        assert check(lambda: page.keyboard.press("Backspace"), "C2") == second

        page.mouse.click(*c)
        page.clock.run_for(48)
        page.mouse.click(*b)
        page.clock.run_for(32)
        page.mouse.click(*c)
        page.emulate_media(reduced_motion="reduce")
        page.clock.run_for(32)
        assert page.locator("#site-code").text_content() == "C3"
        assert shutter.evaluate("e => +getComputedStyle(e).opacity") == 0
        assert section.evaluate("canvas => canvas.toDataURL()") == third
        # Pointer hit tests and labels still share the plate after a camera move.
        page.mouse.move(*a)
        page.mouse.wheel(0, -144)
        page.clock.run_for(70)
        assert page.locator("#terrain-plate").bounding_box()["width"] > plate["width"]
        before = page.locator("#terrain-plate").bounding_box()
        page.mouse.move(*b)
        page.mouse.down()
        page.mouse.move(b[0]+65, b[1]+32, steps=3)
        page.mouse.up()
        assert page.locator("#terrain-plate").bounding_box()["x"] > before["x"]+50
        count = page.locator(".waypoint").count()
        page.keyboard.press("Home")
        page.keyboard.down("x")
        page.clock.run_for(510)
        page.keyboard.up("x")
        assert page.locator("#hud").get_attribute("data-course") == "chart"
        page.keyboard.press("ArrowRight")
        page.keyboard.press("Enter")
        assert page.locator("#sailing-confirm").is_visible()
        for target in ["chart", "map"]:
            page.keyboard.press("Escape")
            assert state() == "map" and page.locator("#hud").get_attribute("data-course") == target
        page.keyboard.press("Escape")
        assert state() == "bay"
        page.keyboard.press("Enter")
        assert state() == "map" and page.locator(".waypoint").count() == count
        page.locator("#stow-map").click()
        page.emulate_media(reduced_motion="no-preference")
        page.keyboard.press("Space")
        page.clock.run_for(720)
        page.keyboard.press("Escape")
        assert state() == "bay"
        page.clock.run_for(3200)
        assert state() == "bay"
        page.set_viewport_size({"width": 390, "height": 844})
        page.mouse.click(120, 410)
        page.clock.run_for(4800)
        assert state() == "map"
        box = page.locator("#map-overlay").bounding_box()
        for target in ["#course-entry", "#route-action", "#zoom-in"]:
            rect = page.locator(target).bounding_box()
            assert box["x"] <= rect["x"] and rect["x"]+rect["width"] <= box["x"]+box["width"]+1
            assert box["y"] <= rect["y"] and rect["y"]+rect["height"] <= box["y"]+box["height"]+1
        page.goto(entry + "?view=map")
        page.wait_for_selector("body[data-projection=map]")
        assert state() == "map" and page.locator("#readout").is_visible()
        page.emulate_media(reduced_motion="reduce")
        check_pan_outline(page)
        page.set_viewport_size({"width": 1440, "height": 900})
        page.clock.run_for(64)
        check_pan_outline(page)
        check_south_delivery(page)
        assert not errors, errors
        check_sailing_decay(browser, entry)
        browser.close()


if __name__ == "__main__":
    main()
