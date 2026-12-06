(() => {
  "use strict";
  const byId=id=>document.getElementById(id);
  const clamp=value=>Math.max(0,Math.min(1,value));
  function rise(t,a,b) {const p=clamp((t-a)/(b-a));return p*p*(3-2*p);}
  function create({sound,editor,direct}) {
    const root=document.body,terminal=document.querySelector(".terminal"),stage=byId("map-overlay");
    const mount=byId("map-workspace"),panel=byId("projection");
    const trigger=byId("bay-trigger"),stow=byId("stow-map"),status=byId("projection-status");
    const ripple=window.RidgeBayRipple.create(byId("bay-contact"),document.querySelector("#bay-scene img"));
    const film=window.MedaOpening,art=film.create(byId("projection-motion"),editor.siteGrid);
    const {at,contact,pulseAt,frameMs,duration}=film, surface=editor.surface;
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const assets={map:"pending",overview:"pending"};
    const stops=[129,130,133,134,135,138,139,143,144,149,153,158,174,175,176,178,182,186,189,192,194,196,201,207];
    let state="bay",animation=0,start=0,clickTime=0,clockOrigin=0,beat=-1,nextStop=0;
    let lastRipple=-1,lastTime=0,lastCue=0,lastNote="";
    const active=()=>state==="loading" || state==="study" || state==="zoom";
    function change(value) {state=value;root.dataset.projection=value;}
    function announce(text) {if (lastNote!==text) {lastNote=text;status.textContent=text;}}
    function stop() {cancelAnimationFrame(animation);animation=0;}
    function pulse(ms,level) {
      const age=ms-pulseAt;
      if (age<0) return;
      const i=Math.floor(age/1000);
      if (i!==beat) {
        beat=i;
        if (age-i*1000<155) sound.clockTick(level);
      }
    }
    const hud=byId("hud");
    function clock(now=performance.now()) {
      stop();
      if (state!=="map" || document.hidden || hud.dataset.course==="chart" || assets.overview!=="ready") return;
      const ms=motion.matches ? duration : now-clockOrigin;
      const visible=art.park(ms);
      if (!visible || motion.matches) return;
      pulse(ms,.37);
      animation=requestAnimationFrame(clock);
    }
    new MutationObserver(()=>{if (state==="map") clock();})
      .observe(hud,{attributes:true,attributeFilter:["data-course"]});
    function finish(ms=duration) {
      stop();ripple.clear();change("map");delete root.dataset.glass;
      panel.hidden=true;panel.setAttribute("aria-hidden","true");
      trigger.hidden=true;stow.hidden=false;
      root.style.removeProperty("--projection-shade");root.style.setProperty("--map-controls","1");
      surface.reveal(1,1);terminal.inert=false;sound.setPanelOpen(true);
      clockOrigin=performance.now()-ms;clock();
      announce("灰脊配送地图已展开。");stage.focus({preventScroll:true});
    }
    function close() {
      if (state==="bay") return;
      stop();editor.cancelHold();surface.reveal(0,0);art.clear();ripple.clear();
      change("bay");delete root.dataset.glass;terminal.inert=true;stow.hidden=true;trigger.hidden=false;
      trigger.focus({preventScroll:true});panel.hidden=true;panel.setAttribute("aria-hidden","true");
      root.style.removeProperty("--map-controls");
      root.style.removeProperty("--projection-shade");sound.play("back");sound.setPanelOpen(false);
      announce("已返回舱口。");
    }
    function track(key,promise) {
      assets[key]="pending";
      promise.then(()=>{
        assets[key]="ready";
        if (assets.map==="ready" && (active() && (motion.matches || document.hidden) || direct && state==="bay")) {
          direct=false;finish();return;
        }
        if (state==="map" && key==="overview") clock();
      },()=>{
        assets[key]="failed";
        if (key==="overview" && (state==="map" || direct)) return;
        direct=false;close();byId("bay-retry").hidden=false;
        announce("地图材质未载入，可以重试。");
      });
    }
    function revealMap(ms) {
      if (state!=="zoom") change("zoom");
      const frame=129+(ms-at(129))/frameMs;
      surface.enterFocus(frame,art.focusSource(mount.getBoundingClientRect()));
      root.style.setProperty("--map-controls",String(rise(frame,205,217)));
      root.style.setProperty("--projection-shade",String(1-rise(frame,194,212)));
    }
    function tick(now) {
      if (!active()) return;
      if (motion.matches) {stop();ripple.clear();if (assets.map==="ready") finish();return;}
      let ms=Math.max(0,now-start);
      const limit=assets.overview!=="ready" ? contact-1 : assets.map!=="ready" ? at(172) : Infinity;
      ms=Math.min(ms,limit);
      if (nextStop<stops.length) {
        const next=at(stops[nextStop]);
        if (ms>=next) {if (ms>=next+frameMs) ms=next;nextStop++;}
      }
      start=now-ms;lastTime=ms;
      const sample=Math.floor((now-clickTime)*.06);
      if (sample!==lastRipple) {ripple.draw(now-clickTime);lastRipple=sample;}
      if (ms>=duration) {finish(ms);return;}
      if (ms>=contact) {
        if (panel.hidden) {panel.hidden=false;root.dataset.glass="on";}
        if (ms>=at(149) && state==="loading") {
          change("study");stow.hidden=false;announce("区域地图已展开，正在定位灰脊中继区。");
        }
        if (ms>=at(178)) revealMap(ms);
        art.draw(ms);pulse(ms,.88);
        if (lastCue===0 && ms>=at(146)) {sound.play("discOpen");sound.setPanelOpen(true);lastCue++;}
        if (lastCue===1 && ms>=at(153)) {sound.play("regionFocus",-.12);lastCue++;}
        if (lastCue===2 && ms>=at(174)) {sound.play("regionLift",-.24);lastCue++;}
      }
      animation=requestAnimationFrame(tick);
    }
    function open(event) {
      if (state!=="bay") return;
      if (assets.overview==="failed") track("overview",art.load());
      if (assets.map==="failed") track("map",surface.load());
      byId("bay-retry").hidden=true;
      start=clickTime=performance.now();lastTime=0;beat=-1;nextStop=lastCue=0;lastRipple=-1;
      change("loading");trigger.hidden=true;terminal.inert=true;
      const x=event.detail?event.clientX:innerWidth/2,y=event.detail?event.clientY:innerHeight/2;
      sound.setPanelOpen(false);sound.play(motion.matches?"quietOpen":"bayTap",2*x/innerWidth-1);
      announce("正在展开区域地图。");
      if (motion.matches) {if (assets.map==="ready") finish();return;}
      ripple.start(x,y);tick(start);
    }
    trigger.addEventListener("click",open);stow.addEventListener("click",close);
    document.addEventListener("keydown",e=>{
      if (e.defaultPrevented || e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
      if (state==="bay" && document.activeElement===root && (e.key==="Enter" || e.key===" ") && !e.repeat) {
        e.preventDefault();trigger.click();
      } else if (active() && e.key==="Escape") {e.preventDefault();close();}
    });
    window.addEventListener("resize",()=>{
      ripple.clear();
      if (state==="map") {art.resize();clock();}
      else if (active()) {art.resize();if (state==="zoom") revealMap(lastTime);}
    });
    motion.addEventListener("change",()=>{
      if (active() && motion.matches) {stop();ripple.clear();if (assets.map==="ready") finish();}
      else if (state==="map") clock();
    });
    document.addEventListener("visibilitychange",()=>{
      if (document.hidden) {stop();if (active() && assets.map==="ready") finish();}
      else if (state==="map") clock();else if (active()) {stop();tick(performance.now());}
    });
    track("overview",art.ready);track("map",surface.ready);
    return {close};
  }
  window.RidgeProjection={create};
})();
