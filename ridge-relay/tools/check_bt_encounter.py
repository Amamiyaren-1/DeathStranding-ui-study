"""Exercise BT eligibility, cooldown, cancellation and the shared audio switch in the live bay."""
import argparse
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

OBSERVE = """
window.btChecks={starts:[],ends:[],voices:[],gates:[],enteredRain:0};
addEventListener('bt:start',e=>btChecks.starts.push(e.detail));
addEventListener('weather:timefall',()=>btChecks.enteredRain=performance.now());
addEventListener('bt:end',e=>btChecks.ends.push(e.detail.reason));
const play=AudioBufferSourceNode.prototype.start, stop=AudioBufferSourceNode.prototype.stop;
AudioBufferSourceNode.prototype.start=function(at,...args){
  if(Math.abs((this.buffer?.duration||0)-.96)<.0001)btChecks.voices.push({source:this,at});
  return play.call(this,at,...args);
};
AudioBufferSourceNode.prototype.stop=function(at){
  const hit=btChecks.voices.find(v=>v.source===this);if(hit)hit.stopped=at;
  return stop.call(this,at);
};
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...options){
  if(this instanceof GainNode && dest===this.context.destination)btChecks.gates.push(this);
  return connect.call(this,dest,...options);
};
"""

def check_media_mix(browser, entry, *, disable_context=False):
    page=browser.new_page(viewport={"width":960,"height":540}, reduced_motion="reduce")
    if disable_context:
        page.add_init_script("window.AudioContext=window.webkitAudioContext=undefined")
    page.add_init_script("""
      window.contactLag=[];
      addEventListener('bt:step', e=>contactLag.push(btMix.currentTime-e.detail.at));
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(...args){
        if(this.src.endsWith('/bt-encounter.flac'))window.btMix=this;
        return play.apply(this,args);
      };
    """)
    page.goto(entry)
    page.wait_for_function("!document.querySelector('#bay-trigger').disabled")
    weather=page.locator("#weather-toggle")
    weather.click()
    page.locator("body[data-weather=timefall]").wait_for(timeout=45000)
    page.keyboard.press("b")
    page.wait_for_function("window.btMix && !btMix.paused && !btMix.muted && btMix.volume===1 && btMix.currentTime>.24")
    page.wait_for_function("contactLag.length>=2")
    skew=page.evaluate("Math.max(...contactLag.map(Math.abs))")
    assert skew<.085,skew
    mute=page.locator("#bay-sound")
    mute.click()
    assert page.evaluate("btMix.muted")
    mute.click()
    assert page.evaluate("!btMix.muted && !btMix.paused")
    weather.click()
    page.locator("body[data-bt-encounter=fading]").wait_for(timeout=1000)
    mute.click()
    assert page.evaluate("btMix.muted")
    page.wait_for_function("btMix.paused && btMix.volume===0")
    page.close()
    print(f"Spatial mix, mute and cancellation {'without Web Audio' if disable_context else 'from file'} passed ({skew*1000:.0f}ms).",flush=True)

def run(url):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="msedge" if sys.platform=="win32" else None,
                                   args=["--enable-unsafe-swiftshader"])
        p=browser.new_page(viewport={"width":1152,"height":648})
        errors=[]
        p.on("pageerror",lambda e:errors.append(str(e)))
        p.add_init_script(OBSERVE)
        p.goto(url)
        bt=p.locator("#weather-toggle")
        p.wait_for_function("!document.querySelector('#bay-trigger').disabled")
        p.keyboard.press("b")
        bt.click()
        p.locator("body[data-weather=warning]").wait_for(timeout=60000)
        p.keyboard.press("B")
        p.locator("body[data-weather=timefall]").wait_for(timeout=15000)
        assert p.evaluate("btChecks.starts.length") == 0
        p.wait_for_function("btChecks.starts.length===1",timeout=9000)
        auto=p.evaluate("[btChecks.starts[0].manual,btChecks.starts[0].origin-btChecks.enteredRain]")
        assert auto[0] is False and 3500<auto[1]<5200,auto
        p.wait_for_function("btChecks.voices.length===13")
        p.keyboard.press("b")
        p.wait_for_timeout(1150)
        assert p.evaluate("btChecks.starts.length") == 1
        p.locator("#bay-sound").click()
        p.wait_for_timeout(100)
        assert p.evaluate("btChecks.gates[0].gain.value")<.01
        p.locator("#bay-sound").click()
        p.wait_for_timeout(120)
        assert p.evaluate("btChecks.gates[0].gain.value")>.97
        assert p.evaluate("btChecks.voices.length")==13
        bt.click()
        p.locator("body[data-bt-encounter=fading]").wait_for(timeout=1000)
        p.wait_for_function("btChecks.ends.includes('weather')")
        assert p.locator(".bt-platform").is_hidden() and p.locator(".bt-cabin").is_hidden()
        suppressed=p.evaluate("btChecks.voices.filter(s=>s.stopped<s.at).length")
        assert suppressed>=9,suppressed
        p.locator("body[data-weather=clear]").wait_for(timeout=5500)
        bt.click()
        p.locator("body[data-weather=timefall]").wait_for(timeout=9000)
        p.wait_for_timeout(4350)
        assert p.evaluate("btChecks.starts.length")==1
        p.keyboard.press("b")
        p.wait_for_function("btChecks.starts.length===2")
        assert p.evaluate("btChecks.starts[1].manual")
        p.locator(".bt-cabin").wait_for(timeout=6000)
        p.mouse.move(30,55)
        p.wait_for_timeout(320)
        assert p.evaluate("""['.bt-platform','.bt-cabin'].every((c,i)=>{
          const s=document.querySelector('#bay-timefall-plates');
          const own=s.querySelector(c),plate=s.querySelector(i?'.timefall-door':'img[src*="platform.png"]');
          return own.style.transform===plate.style.transform && own.style.transform!=='none';
        })""")
        p.locator("#bay-trigger").click(position={"x":550,"y":360})
        p.locator("body[data-bt-encounter=fading]").wait_for(timeout=1000)
        p.wait_for_function("btChecks.ends.includes('map')")
        p.locator("body[data-projection=map]").wait_for(timeout=20000)
        p.keyboard.press("b")
        assert p.evaluate("btChecks.starts.length")==2
        p.keyboard.press("Escape")
        p.locator("body[data-projection=bay][data-weather=timefall]").wait_for(timeout=8000)
        p.wait_for_timeout(4150)
        assert p.evaluate("btChecks.starts.length")==2
        assert not errors,errors
        print(f"Auto {auto[1]/1000:.2f}s, single use / cooldown, manual B, future strikes cancelled, mute / unmute, weather and map exit passed.",flush=True)
        p.close()
        check_media_mix(browser,url,disable_context=True)
        check_media_mix(browser,(Path(__file__).resolve().parents[1]/"index.html").as_uri())
        browser.close()


if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--url",default="http://127.0.0.1:4183/ridge-relay/")
    run(ap.parse_args().url)
