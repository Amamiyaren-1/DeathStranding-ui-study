/* The warning recording is the transport. Pauses, buffering and a change of
   recording length move the exterior light, rain and ambience together. */
(() => {
  "use strict";
  const timing = { clearingSeconds: 1.85, warningRelease: .16 };
  const smooth = p => {const t = Math.min(1,Math.max(0,p)); return t*t*(3-2*t);};

  function paintIcon(canvas, wet) {
    const g = canvas.getContext("2d");
    g.setTransform(canvas.width/24,0,0,canvas.height/24,0,0);
    g.clearRect(0,0,24,24);
    g.lineWidth=1.45; g.strokeStyle="#e0ebea"; g.lineCap="round"; g.lineJoin="round";
    g.beginPath();
    if (wet) {
      g.moveTo(6,15); g.bezierCurveTo(.5,15,.8,7.4,6.8,7.2);
      g.bezierCurveTo(8.4,1.6,17.5,2.6,17.8,8.3);
      g.bezierCurveTo(23.1,8.2,23.1,15,18.3,15); g.lineTo(15.8,15);
      for (const x of [8.2,12.2,16.2]) {g.moveTo(x,17);g.lineTo(x-1.4,20);}
    } else {
      g.arc(12,12,4.25,0,2*Math.PI);
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4, x=Math.cos(a), y=Math.sin(a);
        g.moveTo(12+7*x,12+7*y);g.lineTo(12+9.4*x,12+9.4*y);
      }
    }
    g.stroke();
  }

  function create(view, sound) {
    if (!view) return;
    const byId = id => document.getElementById(id);
    const button=byId("weather-toggle"), warning=byId("timefall-warning"), loop=byId("timefall-rain");
    const icon=button.querySelector("canvas"), status=byId("weather-status");
    let phase="clear", selected=false, epoch=0, armed, prepared=false, rainStart=.62;
    let light=0, rain=0, fromLight=0, fromRain=0, elapsed=0;
    let frame=0, last=null, release=null;

    function state(next) {
      phase=next;
      document.body.dataset.weather=next;
      button.setAttribute("aria-busy",String(next==="preparing"));
      if (next==="warning" || next==="timefall") {
        window.dispatchEvent(new CustomEvent("weather:"+next, {
          detail:{duration:warning.duration, rainStart}
        }));
      }
    }
    function choose(on) {
      selected=on;
      button.setAttribute("aria-pressed",String(on));
      paintIcon(icon,on);
    }
    function syncMute() { warning.muted=loop.muted=sound.muted; }
    function playRain() {
      if (rain>0 && !document.hidden && loop.paused) {
        loop.play().catch(()=>{ /* Retry on the next gesture or foreground resume. */ });
      }
    }
    function mix(nextLight,nextRain) {
      const wasRaining=rain>0;
      light=nextLight; rain=nextRain;
      view.set(light,rain);
      loop.volume=rain;
      if (rain>0 && !wasRaining) playRain();
      if (rain===0 && wasRaining) loop.pause();
    }
    function sampleWarning() {
      if (phase!=="warning" || !Number.isFinite(warning.duration) || warning.duration<=0) return;
      const t=warning.currentTime/warning.duration;
      const onset=smooth((t-rainStart)/(1-rainStart));
      mix(fromLight+(1-fromLight)*smooth(t), fromRain+(1-fromRain)*onset);
    }
    function wake() {
      if (!frame && !document.hidden && (release || phase==="warning" || phase==="clearing")) {
        if (last===null) last=performance.now();
        frame=requestAnimationFrame(tick);
      }
    }
    function tick(now) {
      frame=0;
      if (document.hidden) return;
      const dt=Math.max(0,now-last)/1000;
      last=now;
      if (release) {
        const t=(now-release.start)/(timing.warningRelease*1000);
        warning.volume=release.level*(1-smooth(t));
        if (t>=1) release.finish();
      }
      if (phase==="warning") sampleWarning();
      if (phase==="clearing") {
        elapsed+=dt;
        const remaining=1-smooth(elapsed/timing.clearingSeconds);
        mix(fromLight*remaining,fromRain*remaining);
        if (remaining===0) state("clear");
      }
      wake();
      if (!frame) last=null;
    }
    function fadeWarning() {
      if (release) return release.done;
      if (warning.paused || warning.ended || warning.muted || document.hidden || warning.volume===0) {
        warning.pause(); return Promise.resolve();
      }
      let finish;
      const done=new Promise(resolve=>{finish=resolve;});
      release={done, start:performance.now(), level:warning.volume, finish() {
        warning.volume=0;warning.pause();release=null;finish();
      }};
      wake();
      return done;
    }
    function clear() {
      const wasWarning=phase==="warning";
      ++epoch; prepared=false; choose(false);
      fromLight=light; fromRain=rain; elapsed=0; last=performance.now();
      state(light>0 || rain>0 ? "clearing" : "clear");
      if (wasWarning) fadeWarning();
      wake();
    }
    function failed(id) {
      if (id!==epoch) return;
      clear();
      status.textContent="时间雨资源未能载入，可以再点天气按钮重试。";
    }
    function playWarning() {
      const id=epoch;
      warning.play().catch(error=>{
        if (error.name!=="AbortError" && !document.hidden) failed(id);
      });
    }
    function startPrepared() {
      if (!prepared || !selected || document.hidden || phase!=="preparing") return;
      prepared=false;
      warning.currentTime=0; warning.volume=1; syncMute();
      fromLight=light; fromRain=rain;
      state("warning"); wake();
      playWarning();
    }
    // Grant both file players playback during the first actual button gesture.
    // Keep them silent while the registered Blender plates are being decoded.
    async function prime(media) {
      if (media.error) media.load();
      media.muted=true; media.volume=0;
      await media.play();
      media.pause(); media.currentTime=0;
    }
    function requestRain() {
      const id=++epoch;
      const fraction=Number.parseFloat(button.dataset.rainStart);
      rainStart=fraction>=0 && fraction<1 ? fraction : .62;
      choose(true); state("preparing"); status.textContent="";
      if (!armed) {
        armed=Promise.all([prime(warning),prime(loop)]).catch(error=>{armed=null;throw error;});
      }
      Promise.all([view.prepare(),armed,release?.done]).then(()=>{
        if (id!==epoch) return;
        if (!(Number.isFinite(warning.duration) && warning.duration>0)) {failed(id);return;}
        prepared=true; startPrepared();
      }).catch(()=>failed(id));
    }
    warning.addEventListener("timeupdate",sampleWarning);
    warning.addEventListener("ended",()=>{
      if (phase==="warning" && selected) {mix(1,1);state("timefall");}
    });
    warning.addEventListener("error",()=>{ if (phase==="warning") {armed=null;failed(epoch);} });
    window.addEventListener("ridge:soundchange",()=>{syncMute();if (!sound.muted) playRain();});
    document.addEventListener("visibilitychange",()=>{
      last=null;
      if (document.hidden) {
        cancelAnimationFrame(frame);frame=0;release?.finish();
        if (phase==="warning") warning.pause();
        if (rain>0) loop.pause();
      } else {
        if (phase==="warning") playWarning();
        startPrepared();playRain();wake();
      }
    });
    button.addEventListener("pointerenter",()=>view.prepare().catch(()=>{}));
    button.addEventListener("focus",()=>view.prepare().catch(()=>{}));
    button.addEventListener("click",()=>{if (selected) clear(); else requestRain();});
    choose(false); state("clear"); syncMute(); button.hidden=false;
  }
  window.RidgeTimefall={create};
})();
