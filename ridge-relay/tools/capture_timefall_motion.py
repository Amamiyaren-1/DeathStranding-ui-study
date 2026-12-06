"""Capture the live page at a fixed shutter interval once the warning has finished."""
import base64
import io
import shutil
import subprocess

from PIL import Image


# Native callbacks run normally through the real weather-button and audio flow.
# During capture only the intervals between animation frames are fixed; slow
# readback of a 4K frame cannot introduce a jump in the exported rain.
FRAME_CLOCK = """(() => {
  const request = requestAnimationFrame.bind(window), cancel = cancelAnimationFrame.bind(window);
  const pending = new Map();
  let serial=0, frozen=false, time=0;
  window.requestAnimationFrame = fn => {
    const id=++serial, job={fn,native:0};
    pending.set(id,job);
    if(!frozen) job.native=request(now=>{
      if(!frozen && pending.delete(id)) fn(now);
    });
    return id;
  };
  window.cancelAnimationFrame = id => {
    const job=pending.get(id);
    if(job){cancel(job.native);pending.delete(id);}
  };
  window.freezeRainCapture=()=>new Promise(resolve=>request(now=>{
    frozen=true;time=now;
    for(const job of pending.values())cancel(job.native);
    resolve();
  }));
  window.advanceRainCapture=ms=>{
    time+=ms;
    for(const [id,job] of [...pending])if(pending.delete(id))job.fn(time);
  };
})();"""


def jpeg(session, *, clip=None, quality=96):
    options = {"format":"jpeg", "quality":quality, "fromSurface":True}
    if clip:
        options["clip"] = clip
    result = session.send("Page.captureScreenshot", options)
    return base64.b64decode(result["data"])


def still(session):
    frame = {"x":0,"y":0,"width":1920,"height":1080,"scale":1}
    return Image.open(io.BytesIO(jpeg(session, clip=frame, quality=100))).convert("RGB")


def encode(page, session, path, audio, ffmpeg=None):
    binary = ffmpeg or shutil.which("ffmpeg")
    if not binary:
        raise ValueError("Pass --ffmpeg with the path to FFmpeg")
    fps, seconds = 30, 8
    # Same eye position in both shots. The second shot crops the recorded
    # viewport around the posts and the water immediately in front of them.
    wide = {"x":0,"y":0,"width":1920,"height":1080,"scale":.5}
    close = {"x":470,"y":578,"width":368,"height":207,"scale":960/368}
    offset = page.locator("#timefall-rain").evaluate("el=>el.currentTime % el.duration")
    args = [str(binary), "-hide_banner","-loglevel","error","-y",
            "-f","image2pipe","-framerate",str(fps),"-c:v","mjpeg","-i","pipe:0",
            "-stream_loop","-1","-ss",str(offset),"-i",str(audio),
            "-map","0:v:0","-map","1:a:0","-t",str(seconds),
            "-vf","scale=1920:1080:in_range=pc:out_range=tv:out_color_matrix=bt709,setsar=1,format=yuv420p",
            "-c:v","libx264","-crf","16","-preset","veryfast","-pix_fmt","yuv420p",
            "-colorspace","bt709","-color_trc","bt709","-color_primaries","bt709","-color_range","tv",
            "-c:a","aac","-b:a","192k","-movflags","+faststart",str(path)]
    with subprocess.Popen(args,stdin=subprocess.PIPE) as writer:
        for frame in range(seconds*fps):
            page.evaluate("advanceRainCapture(1000/30)")
            data = jpeg(session,clip=wide if frame<3*fps else close,quality=94)
            if frame in (0,3*fps):
                with Image.open(io.BytesIO(data)) as image:
                    assert image.size==(1920,1080), image.size
            writer.stdin.write(data)
        writer.stdin.close()
        if writer.wait():
            raise RuntimeError("FFmpeg could not encode the browser capture")
