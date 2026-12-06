"""Film the live bay and capture its actual stereo mix, including the looping rain."""
import argparse
import base64
import math
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
import wave

from playwright.sync_api import sync_playwright
from capture_timefall_motion import FRAME_CLOCK, jpeg

ROOT = Path(__file__).resolve().parents[1]
FPS, SECONDS = 30, 18.6

# Only the capture page installs these taps. Audio continues going to the original
# destination. The first scheduled strike supplies the exact speaker sample origin.
PROBE = """
window.btLog=[];window.btSounds=[];
const Context=window.AudioContext;
window.AudioContext=class extends Context {
  constructor(...args){super(...args);window.captureContext=this;}
};
for(const name of ['bt:start','bt:step','bt:end'])
  addEventListener(name,e=>btLog.push([name,e.detail]));
const nativeStart=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(...args){
  const result=nativeStart.apply(this,args), duration=this.buffer?.duration;
  if(this.context===window.captureContext && btLog.some(e=>e[0]==='bt:start')){
    btSounds.push([duration,args[0],args[1]]);
    if(Math.abs(duration-.960)<.0001 && window.soundOrigin===undefined){
      window.soundOrigin=args[0]-GrayridgeBTField.marks[0].at;
      captureTap.port.postMessage({first:Math.round(soundOrigin*this.context.sampleRate),
        count:Math.round(window.captureSeconds*this.context.sampleRate)});
    }
  }
  return result;
};
"""

WORKLET = """
class BayMix extends AudioWorkletProcessor {
  constructor(){
    super();this.history=new Int16Array(32768);
    this.port.onmessage=({data:{first,count}})=>{
      this.first=first;this.pcm=new Int16Array(count*2);
      for(let f=Math.max(first,currentFrame-16384);f<Math.min(currentFrame,first+count);f++){
        const i=2*(f-first),r=(f&16383)*2;this.pcm[i]=this.history[r];this.pcm[i+1]=this.history[r+1];
      }
    };
  }
  process(inputs,outputs){
    const left=inputs[0]?.[0],right=inputs[0]?.[1]||left,n=outputs[0][0].length;
    for(let i=0;i<n;i++){
      const f=currentFrame+i,r=(f&16383)*2;
      const l=Math.round(Math.max(-1,Math.min(1,left?.[i]||0))*32767);
      const h=Math.round(Math.max(-1,Math.min(1,right?.[i]||0))*32767);
      this.history[r]=l;this.history[r+1]=h;
      if(!this.pcm||f<this.first)continue;
      const j=(f-this.first)*2;
      if(j<this.pcm.length){this.pcm[j]=l;this.pcm[j+1]=h;}
      else{this.port.postMessage(this.pcm.buffer,[this.pcm.buffer]);this.pcm=null;}
    }
    return true;
  }
}
registerProcessor('bay-mix-tap',BayMix);
"""

INSTALL = """async ({code,seconds})=>{
  const ctx=window.captureContext;window.captureSeconds=seconds;
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  await ctx.audioWorklet.addModule(url);URL.revokeObjectURL(url);
  const tap=window.captureTap=new AudioWorkletNode(ctx,'bay-mix-tap',{outputChannelCount:[2]});
  const quiet=ctx.createGain();quiet.gain.value=0;tap.connect(quiet).connect(ctx.destination);
  tap.port.onmessage=e=>{
    const reader=new FileReader();reader.onload=()=>window.btPCM=reader.result.split(',')[1];
    reader.readAsDataURL(new Blob([e.data]));
  };
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(to,...params){
    if(this.context===ctx && to===ctx.destination)connect.call(this,tap,params[0]||0,0);
    return connect.call(this,to,...params);
  };
  // The approved rain plays through an HTML media element in the normal page.
  // Feed it to precisely the same device and to the stereo recording tap.
  const rain=ctx.createMediaElementSource(document.querySelector('#timefall-rain'));
  rain.connect(ctx.destination);window.captureRain=rain;
}"""

def bake_media_fallback(entry, ffmpeg):
    """Use the live production mixer to print the BT-only stem for file previews."""
    dest = ROOT / "scene/audio/bt-encounter.flac"
    with TemporaryDirectory(dir=dest.parent) as scratch, sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge" if sys.platform == "win32" else None)
        page = browser.new_page()
        page.goto(entry)
        page.wait_for_function("window.GrayridgeBTField && window.GrayridgeBTAudio")
        encoded = page.evaluate("""async () => {
          const rate=48000, frames=Math.ceil(GrayridgeBTField.duration*rate);
          const ctx=new OfflineAudioContext(2,frames,rate);
          const samples=await GrayridgeBTAudio.decode(ctx);
          const mix=GrayridgeBTAudio.schedule(ctx,ctx.destination,samples,0);
          const buffer=await ctx.startRendering();mix.dispose();
          const pcm=new Int16Array(2*frames);
          for(let ch=0;ch<2;ch++){
            const data=buffer.getChannelData(ch);
            for(let i=0;i<frames;i++)pcm[i*2+ch]=Math.round(Math.max(-1,Math.min(1,data[i]))*32767);
          }
          return new Promise(resolve=>{
            const r=new FileReader();r.onload=()=>resolve(r.result.split(",")[1]);
            r.readAsDataURL(new Blob([pcm.buffer]));
          });
        }""")
        browser.close()
        target = Path(scratch) / dest.name
        subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-f", "s16le", "-ar", "48000",
                        "-ac", "2", "-i", "pipe:0", "-c:a", "flac", "-compression_level", "8",
                        str(target)], input=base64.b64decode(encoded), check=True)
        target.replace(dest)
        print(f"Saved the stereo BT mix to {dest}", flush=True)


def record(entry, output, ffmpeg):
    output = output.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.parent) as stage, sync_playwright() as pw:
        stage = Path(stage)
        browser = pw.chromium.launch(channel="msedge" if sys.platform == "win32" else None,
                                     args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width":1920,"height":1080},device_scale_factor=1)
        errors = []
        page.on("pageerror",lambda err:errors.append(str(err)))
        page.add_init_script(FRAME_CLOCK+PROBE)
        page.goto(entry)
        page.wait_for_function("window.RidgeWeather?.mode==='dynamic'",timeout=60000)
        page.keyboard.press("Shift")
        page.wait_for_function("window.captureContext?.state==='running'",timeout=8000)
        page.evaluate(INSTALL,{"code":WORKLET,"seconds":SECONDS})
        page.mouse.move(960,540)
        page.locator("#weather-toggle").focus()
        page.keyboard.press("Space")
        page.locator("body[data-weather=timefall]").wait_for(timeout=60000)
        page.locator("#weather-toggle").evaluate("b=>b.blur()")
        page.evaluate("freezeRainCapture()")
        frozen = page.evaluate("()=>{let t;requestAnimationFrame(now=>t=now);advanceRainCapture(0);return t}")
        page.keyboard.press("b")
        page.wait_for_function("window.soundOrigin!==undefined",polling=30,timeout=8000)
        detail = page.evaluate("btLog.find(e=>e[0]==='bt:start')[1]")
        assert detail["manual"] and 14<=detail["duration"]<=18
        origin = detail["origin"]
        base_time = time.monotonic()
        page.evaluate("""now=>{
          window.filmNow=now;Object.defineProperty(performance,'now',{value:()=>filmNow});
        }""",frozen)
        session = page.context.new_cdp_session(page)
        video = stage/"video.mp4"
        args = [ffmpeg,"-y","-loglevel","error","-f","image2pipe","-framerate",str(FPS),
                "-c:v","mjpeg","-i","pipe:0","-vf","scale=1920:1080:in_range=pc:out_range=tv:out_color_matrix=bt709,setsar=1",
                "-c:v","libx264","-pix_fmt","yuv420p","-colorspace","bt709","-color_primaries","bt709",
                "-color_trc","bt709","-preset","veryfast","-crf","16",str(video)]
        shifts = []
        with subprocess.Popen(args,stdin=subprocess.PIPE) as writer:
            for i in range(round(SECONDS*FPS)):
                t = i/FPS
                phase = max(0,min(1,(t-1)/1.4))*max(0,min(1,(15-t)/1.4))
                if i%3==0:
                    page.mouse.move(960+680*phase*math.sin(.82*t),540+218*phase*math.sin(.65*t+.2))
                stamp = origin+t*1000
                page.evaluate("now=>{const dt=now-filmNow;window.filmNow=now;advanceRainCapture(dt)}",stamp)
                if i%15==0:
                    shifts.append(page.evaluate("""()=>{
                      const stack=document.querySelector('#bay-timefall-plates');
                      const pairs=[['.bt-platform','img[src*="platform.png"]'],['.bt-cabin','.timefall-door']];
                      return pairs.map(([a,b])=>{
                        const decal=stack.querySelector(a),plate=stack.querySelector(b);
                        const m=new DOMMatrixReadOnly(getComputedStyle(plate).transform);
                        return [decal.style.transform===plate.style.transform,m.m41,m.m42];
                      });
                    }"""))
                writer.stdin.write(jpeg(session,quality=94))
                ahead=base_time+t-time.monotonic()
                if ahead>0:time.sleep(min(ahead,1/FPS))
                if i%120==0:print(f"Captured frame {i}",flush=True)
            writer.stdin.close()
            if writer.wait():raise RuntimeError("FFmpeg did not encode the screen capture")
        page.wait_for_function("!!window.btPCM",polling=100,timeout=35000)
        pcm,rate,log,sounds,contact_times = page.evaluate("""()=>[btPCM,captureContext.sampleRate,btLog,btSounds,GrayridgeBTField.marks.map(m=>m.at)]""")
        assert len([e for e in log if e[0]=="bt:step"])==len(contact_times)==13
        assert log[-1]==["bt:end",{"reason":"complete"}],log
        hits=[s[1] for s in sounds if abs(s[0]-.96)<.0001]
        assert len(hits)==13
        assert max(abs((t-hits[0])-(s-contact_times[0])) for t,s in zip(hits,contact_times))<.001
        assert all(pair[0] for frame in shifts for pair in frame)
        assert all(max(frame[i][1] for frame in shifts)-min(frame[i][1] for frame in shifts)>14 for i in (0,1))
        assert not errors,errors
        browser.close()
        data=base64.b64decode(pcm)
        assert len(data)==round(SECONDS*rate)*4
        audio = stage/"browser.wav"
        with wave.open(str(audio),"wb") as f:
            f.setparams((2,2,rate,0,"NONE","not compressed"));f.writeframes(data)
        complete=stage/"encounter.mp4"
        subprocess.run([ffmpeg,"-y","-loglevel","error","-i",str(video),"-i",str(audio),
                        "-map","0:v:0","-map","1:a:0","-c:v","copy","-c:a","aac","-b:a","224k",
                        "-movflags","+faststart",str(complete)],check=True)
        complete.replace(output)
        print(f"{output}: {SECONDS}s, 1080p/{FPS}, live stereo, 13 synchronized contacts and both ground transforms verified.",flush=True)


if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--url",default="http://127.0.0.1:4183/ridge-relay/")
    ap.add_argument("--output",type=Path,default=ROOT/"outputs"/"bt-encounter.mp4")
    ap.add_argument("--bake-media-only",action="store_true",help="Rebuild only the file-preview audio from the live mix")
    ap.add_argument("--ffmpeg",default=shutil.which("ffmpeg"))
    args=ap.parse_args()
    if not args.ffmpeg:ap.error("Supply the FFmpeg executable with --ffmpeg")
    if args.bake_media_only:
        bake_media_fallback(args.url,args.ffmpeg)
    else:
        record(args.url,args.output,args.ffmpeg)
