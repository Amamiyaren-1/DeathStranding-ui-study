(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const canvas = get("panel"), surface = get("surface");
  const ctx = canvas.getContext("2d", {alpha: false});
  const sockets = [...surface.querySelectorAll(".socket")];
  const labels = {cool: "A　冷却告警", nav: "B　导航偏差"};
  const exchange = new BureauExchange(), sound = new BureauSound();
  const scrub = new BureauNavScrub(), reader = get("nav-reader");
  const cut = new URLSearchParams(location.search).get("cut")==="alert" ? window.BureauAlertCut : null;
  const fps = 24, mature = 180, last = 203;
  let mode, started, frame, displayed, hover = null, focused = null, landing = null;
  let request = 0, dirty = true, hiddenAt = document.hidden ? performance.now() : null, hiddenTotal = 0, revealing = false;
  let drag = null, retract = null, keyReading = false;
  let cutFrame = -1;
  const time = () => (hiddenAt ?? performance.now()) - hiddenTotal;
  const announce = text => { if (get("status").textContent !== text) get("status").textContent = text; };

  function refresh() {
    dirty = true;
    if (!request && !document.hidden) request = requestAnimationFrame(tick);
  }
  function setMode(next, t) {
    resetNav();
    mode = next;
    started = t;
    surface.dataset.mode = next;
    surface.style.cursor = "";
    focused = hover = null;
    const ready = next === "ready";
    const button = get("sequence");
    button.disabled = next === "exit" || next === "ended";
    button.textContent = ({intro:"进入调阅", alert:"直接调阅", "alert-ended":"调阅预警"})[next] || "收束";
    if (next !== "alert" && next !== "alert-ended") delete surface.dataset.cutFrame;
    for (const b of sockets) {
      b.disabled = !ready;
      b.setAttribute("aria-pressed", String(exchange.selected === b.dataset.record));
    }
    announce(({intro:"扫描入场", alert:"正在接入扫描消息", "alert-ended":"预警已收束", ready:"点弧下亮珠调阅", exit:"正在收束", ended:"扫描结束"})[next]);
    dirty = true;
  }
  function startIntro() {
    exchange.reset();
    landing = null;
    sound.stop();
    cutFrame = -1;
    setMode(cut ? "alert" : "intro",time());
    if (cut) {
      delete surface.dataset.frame;
      drawAlert(0);
    }
    if (!document.hidden) resumeSound();
    refresh();
  }
  function enterReady(t) {
    setMode("ready", t);
    sound.stop();
  }
  function navReviewLink() {
    get("review-link").href="../../docs/media/research/nav-alert.mp4#t=5";
    get("review-link").textContent="预警短片";
  }
  function openAlertReading(t) {
    const contactTime = t - (cut.settleFrame-cut.connectFrame)*1000/cut.fps;
    exchange.select("nav",contactTime);
    enterReady(t);
    scrub.setProgress(cut.progressAt(cut.settleFrame),contactTime);
    navReviewLink();
    announce("NAV 偏差两格 · 可沿弧复查");
  }
  function drawAlert(i) {
    if (i === cutFrame) return;
    cut.draw(ctx,i);
    if (i >= cut.exitFrame) announce("扫描面板收束");
    else if (i >= cut.closeFrame) announce("告警盘收回");
    else if (i >= cut.settleFrame) announce("NAV 偏差两格");
    else if (i >= cut.connectFrame) announce("NAV 航向预警");
    cutFrame = i;
    surface.dataset.cutFrame = i;
    get("stamp").value = (i/cut.fps).toFixed(3) + " s";
  }
  function tick() {
    request = 0;
    if (document.hidden) return;
    if (mode === "alert-ended") return;
    const t = time(), elapsed = Math.max(0,(t-started)/1000);
    let i = mature;
    if (mode === "alert") {
      const cutIndex = Math.floor(elapsed*cut.fps);
      drawAlert(Math.min(cutIndex,cut.frames-1));
      if (cutIndex < cut.frames) {
        request = requestAnimationFrame(tick);
      } else {
        setMode("alert-ended",t);
        get("stamp").value = (cut.frames/cut.fps).toFixed(3) + " s";
      }
      return;
    }
    if (mode === "intro") {
      i = Math.min(mature,Math.floor(elapsed*fps));
      if (i === mature) enterReady(t);
    } else if (mode === "exit") {
      i = Math.min(last,mature+Math.floor(elapsed*fps));
      if (elapsed >= (last+1-mature)/fps) setMode("ended",t);
    } else if (mode === "ended") i = last;

    if (retract) {
      const u = Math.min(1,(t-retract.at)/240);
      scrub.setProgress(retract.from*(1-u*u*(3-2*u)),t);
      if (u===1) retract=null;
      dirty=true;
    }
    const pose = exchange.pose(t);
    const nav = navView(pose,t);
    const entering = Boolean(nav && nav.entryAge < 160);
    if (landing && t >= landing.at) {
      sound.settle(landing.id);
      if(mode==="ready") announce(landing.id==="nav" ? "NAV 已就位 · 沿红弧向右拖" : labels[landing.id] + " · 已就位");
      landing = null;
      dirty = true;
    }
    const live = mode === "ready" || mode === "exit";
    if (dirty || i !== frame || entering || revealing || (live && (pose.animating || displayed?.animating))) {
      pose.focus = mode === "ready" ? focused || hover : null;
      displayed = pose;
      CopyScenes.bureau(ctx,32+i/fps,live?{exchange:pose}:{});
      reader.disabled=!nav;
      if (nav) {
        BureauNavArt.draw(ctx,nav);
        reader.style.left=nav.grip.x/1440*100+"%";
        reader.style.top=nav.grip.y/1080*100+"%";
        reader.value=String(nav.progress*100);
        reader.setAttribute("aria-valuetext",readingText(nav));
      }
      frame = i;
      const seconds = cut ? cut.settleFrame/cut.fps + (i-mature)/fps : 32+i/fps;
      get("stamp").value = seconds.toFixed(3) + " s";
      surface.dataset.frame = 768+i;
      for(const b of sockets) {
        const n=pose.nodes.find(n=>n.id===b.dataset.record);
        b.style.left=(1440-n.x)/1440*100+"%";
        b.style.top=n.y/1080*100+"%";
      }
      dirty = false;
    }
    revealing = entering;
    if (mode === "intro" || mode === "exit" || pose.animating || landing || retract || entering) {
      request = requestAnimationFrame(tick);
    }
  }
  function select(id) {
    if (mode !== "ready") return;
    if (id!=="nav") resetNav();
    else navReviewLink();
    const t=time(), change=exchange.select(id,t);
    sound.pick(id,change === "confirm");
    if (change === "move") landing = {id,at:t+BureauExchange.duration};
    else if (landing?.id === id) sound.arm(id);
    announce(id==="nav" && !landing ? "NAV 已就位 · 沿红弧向右拖" : labels[id] + (landing ? " · 换槽中" : " · 已就位"));
    for(const b of sockets) b.setAttribute("aria-pressed",String(b.dataset.record===id));
    hover=null;
    refresh();
  }
  function navView(pose=exchange.pose(time()), t=time()) {
    if (mode!=="ready" || pose.selected!=="nav" || pose.active) return null;
    const n=pose.nodes.find(node=>node.id==="nav");
    return scrub.view({x:1440-n.x,y:n.y},t,document.activeElement===reader || focused==="nav" || hover==="grip");
  }
  function readingText(view) {
    if (view.progress===0) return "起点，向右展开告警盘";
    if (view.open<1) return "正在展盘，已展开 "+Math.min(99,Math.round(view.open*100))+"%";
    return "采样 "+Math.round(view.sample*100)+"%，航向向右偏 "+view.deviation.toFixed(1)+" 格";
  }
  function releaseCapture() {
    const previous=drag;
    drag=null;
    if (previous && surface.hasPointerCapture(previous.id)) surface.releasePointerCapture(previous.id);
    return previous;
  }
  function resetNav() {
    releaseCapture();
    retract=null;
    keyReading=false;
    scrub.reset();
    reader.disabled=true;
    reader.value="0";
    get("review-link").href="../motion-reconstructions/#bureau/948";
    get("review-link").textContent="逐帧回看";
    sound.navCancel();
  }
  function startRetraction() {
    releaseCapture();
    keyReading=false;
    scrub.release();
    sound.navCancel();
    retract=scrub.progress ? {from:scrub.progress,at:time()} : null;
    announce("NAV 已就位 · 沿红弧向右拖");
    refresh();
  }
  function changeReading(progress) {
    const event=scrub.setProgress(progress,time());
    if (event.connected) sound.navConnect();
    refresh();
  }
  function commitReading(moved) {
    scrub.release();
    if (moved && scrub.progress>=.25) sound.navRead();
    announce(scrub.progress===0 ? "NAV 已就位 · 沿红弧向右拖" :
      scrub.progress < .25 ? "继续向右展开侧盘" : "NAV 已停读 · 可沿弧回拨");
    refresh();
  }
  function pointOnCanvas(event) {
    const rect=canvas.getBoundingClientRect();
    return {x:(event.clientX-rect.left)*canvas.width/rect.width,y:(event.clientY-rect.top)*canvas.height/rect.height};
  }
  function gripHit(event, view, id) {
    if (!view) return false;
    const point=pointOnCanvas(event), scale=canvas.width/canvas.getBoundingClientRect().width;
    const radius=Math.max(14,(event.pointerType==="mouse"?11:19)*scale);
    const distance=Math.hypot(point.x-view.grip.x,point.y-view.grip.y);
    if (distance>radius) return false;
    if (id==="cool") {
      const cool=displayed.nodes.find(n=>n.id==="cool");
      if (Math.hypot(point.x-(1440-cool.x),point.y-cool.y)<distance) return false;
    }
    return true;
  }
  function segmentDistance(x,y,a,b) {
    const dx=b.x-a.x, dy=b.y-a.y;
    const u=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-a.x-u*dx,y-a.y-u*dy);
  }
  function hit(event) {
    if(mode !== "ready" || !displayed) return null;
    const rect=canvas.getBoundingClientRect(), scale=1440/rect.width;
    const x=(event.clientX-rect.left)*scale, y=(event.clientY-rect.top)*scale;
    const onGlass=event.pointerType==="touch" || event.pointerType==="pen";
    const reach=Math.max(15,Math.min(55,(onGlass?20:11)*scale));
    let distance=reach, best=null;
    // Preserve direct access to a bead even when its neighbour sweeps past it.
    for(const n of displayed.nodes) {
      const d=Math.hypot(x-(1440-n.x),y-n.y);
      if(d<Math.min(14,distance)) { distance=d; best=n.id; }
    }
    if(best) return best;
    for(const n of displayed.nodes) {
      const path=CopyScenes.bureauHitPath(n);
      for(let j=1;j<path.length;j++) {
        const d=segmentDistance(x,y,path[j-1],path[j]);
        if(d<distance) { distance=d; best=n.id; }
      }
    }
    return best;
  }
  surface.addEventListener("pointerdown",event=>{
    if (event.button !== 0 || !event.isPrimary || drag) return;
    const id=hit(event);
    const point=pointOnCanvas(event);
    let nav=navView();
    const onGrip=gripHit(event,nav,id);
    if(!id && !onGrip) return;
    event.preventDefault();
    if(document.activeElement?.matches(".socket, #nav-reader")) document.activeElement.blur();
    if (!onGrip) {
      select(id);
      nav=navView();
    }
    if (nav && (onGrip || (id==="nav" && !nav.progress && gripHit(event,nav,id)))) {
      retract=null;
      hover=null;
      drag={id:event.pointerId,point,grip:nav.grip,source:nav.source,start:scrub.progress,
        clientX:event.clientX,clientY:event.clientY,moved:false};
      scrub.begin();
      surface.setPointerCapture(event.pointerId);
      surface.style.cursor="grabbing";
      refresh();
    }
  });
  surface.addEventListener("pointermove",event=>{
    if (drag?.id===event.pointerId) {
      if (!drag.moved && Math.hypot(event.clientX-drag.clientX,event.clientY-drag.clientY)<3) return;
      drag.moved=true;
      const point=pointOnCanvas(event);
      const target={x:drag.grip.x + point.x-drag.point.x,y:drag.grip.y + point.y-drag.point.y};
      changeReading(BureauNavScrub.projectPoint(target,drag.source));
      return;
    }
    if(event.pointerType==="touch") return;
    const id=hit(event);
    const onGrip=gripHit(event,navView(),id);
    surface.style.cursor=onGrip?"grab":id?"pointer":"";
    const next=onGrip?"grip":id;
    if(next!==hover) { hover=next; refresh(); }
  });
  surface.addEventListener("pointerup",event=>{
    if (drag?.id!==event.pointerId) return;
    const gesture=releaseCapture();
    surface.style.cursor=event.pointerType==="mouse"?"grab":"";
    commitReading(gesture.moved);
  });
  function cancelDrag() {
    const gesture=releaseCapture();
    if (!gesture) return;
    scrub.setProgress(gesture.start,time());
    scrub.release();
    sound.navCancel();
    surface.style.cursor="";
    refresh();
  }
  for (const type of ["pointercancel","lostpointercapture"]) {
    surface.addEventListener(type,event=>{ if (drag?.id===event.pointerId) cancelDrag(); });
  }
  surface.addEventListener("pointerleave",()=>{ if(hover) { hover=null; refresh(); } });
  for(const b of sockets) {
    b.addEventListener("focus",()=>{ focused=b.dataset.record; refresh(); });
    b.addEventListener("blur",()=>{ focused=null; refresh(); });
    b.addEventListener("click",()=>select(b.dataset.record));
  }
  reader.addEventListener("focus",refresh);
  reader.addEventListener("blur",()=>{
    if (keyReading) { keyReading=false; commitReading(true); }
    refresh();
  });
  reader.addEventListener("input",()=>{
    if (!navView()) return;
    retract=null;
    changeReading(Number(reader.value)/100);
  });
  reader.addEventListener("change",()=>{ if (navView()) commitReading(true); });
  const navKeys={ArrowLeft:-.025,ArrowDown:-.025,ArrowRight:.025,ArrowUp:.025,PageDown:-.1,PageUp:.1};
  function handleReadingKey(event) {
    if (!navView() || drag || event.altKey || event.ctrlKey || event.metaKey) return;
    const absolute=event.key==="Home" ? 0 : event.key==="End" ? 1 : null;
    if (absolute===null && !Object.hasOwn(navKeys,event.key)) return;
    event.preventDefault();
    if (event.type==="keyup") {
      if (keyReading) { keyReading=false; commitReading(true); }
      return;
    }
    retract=null;
    keyReading=true;
    scrub.begin();
    reader.focus({preventScroll:true});
    changeReading(absolute ?? (Math.round((scrub.progress+navKeys[event.key])*1000)/1000));
  }
  for (const target of [reader,surface.querySelector('[data-record="nav"]')]) {
    target.addEventListener("keydown",handleReadingKey);
    target.addEventListener("keyup",handleReadingKey);
  }
  document.addEventListener("keydown",event=>{
    if (event.target===document.body || event.target===canvas) handleReadingKey(event);
  });
  function resumeSound() {
    const elapsed=(time()-started)/1000;
    if (mode==="intro") sound.score(elapsed,mature/fps);
    if (mode==="alert") sound.alertScore(elapsed);
    if (mode==="exit") sound.score(mature/fps+elapsed);
    if (mode==="ready" && landing) sound.arm(landing.id);
  }
  get("audio").onclick=()=>{
    const resuming = sound.setMuted(!sound.muted);
    get("audio").setAttribute("aria-pressed",String(!sound.muted));
    get("audio").textContent=sound.muted?"静音":"有声";
    const playCurrentPosition = () => {
      if (!sound.muted && !document.hidden) resumeSound();
    };
    if (resuming) resuming.then(playCurrentPosition);
    else playCurrentPosition();
  };
  get("sequence").onclick=()=>{
    if (mode==="alert" || mode==="alert-ended") openAlertReading(time());
    else if (mode==="intro") enterReady(time());
    else if (mode==="ready") {
      landing=null;
      setMode("exit",time());
      sound.score(mature/fps);
    }
    refresh();
  };
  get("replay").onclick=startIntro;
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden) {
      cancelDrag();
      if (keyReading) { keyReading=false; scrub.release(); }
      if(hiddenAt===null) hiddenAt=performance.now();
      cancelAnimationFrame(request); request=0;
      sound.stop();
    } else {
      if(hiddenAt!==null) hiddenTotal+=performance.now()-hiddenAt;
      hiddenAt=null;
      if(!sound.muted) resumeSound();
      refresh();
    }
  });
  window.addEventListener("pagehide",()=>{ cancelDrag(); sound.stop(); });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape" && get("help").open) {
      get("help").open=false;
      get("help").querySelector("summary").focus();
    } else if (e.key==="Escape" && navView() && (scrub.progress>0 || drag)) {
      e.preventDefault();
      startRetraction();
    }
  });
  sound.setVolume(.8);
  if (cut) {
    document.title="自动预警版 · 记忆管理局";
    get("edition-title").textContent="自动预警";
    get("edition-link").href="index.html";
    get("edition-link").textContent="手动调阅版";
    get("stamp").setAttribute("aria-label","动画时间");
    get("stamp").value="0.000 s";
    startIntro();
  } else if (location.hash==="#nav") {
    enterReady(time());
    select("nav");
  } else {
    startIntro();
  }
})();
