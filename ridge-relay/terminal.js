window.RidgeTerminal = {create(sound,close) {
  "use strict";

  const byId = id => document.getElementById(id);
  const terminal = document.querySelector(".terminal");
  const stage = byId("map-overlay");
  const relief = byId("relief");
  const ink = byId("map-ink");
  const leader = byId("leader");
  const readout = byId("readout");
  const strip = readout.querySelector(".name-strip");
  const body = readout.querySelector(".panel-body");
  const shutter = readout.querySelector(".shutter");
  const inventory = Array.from(readout.querySelectorAll(".supplies > div"));
  const stationView = readout.querySelector(".station-view");
  const capacity = readout.querySelector(".capacity");
  const metrics = readout.querySelector(".route-read");
  const sectionCanvas = byId("terrain-section");
  const terrainSection = window.RidgeTerrainSection;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const compactMap = () => stage.clientWidth <= 740 && stage.clientHeight >= stage.clientWidth;
  const map = window.RidgeMap;
  const land = window.RidgeLand;
  const marks = window.RidgeMarks;
  const clamp = v => Math.max(0, Math.min(1, v));
  const between = (value, a, b) => clamp((value-a)/(b-a));
  const changeMs = 360;
  const planner = window.RidgePlanner.create();
  const waypoint = window.RidgeWaypointMotion;
  const plotMotion = window.RidgeProfileMotion;
  let selected = planner.face();
  let displayed = selected;
  let startTime = null;
  let exchange = null, exchangePhase = 1, lastSection = null;
  let frame = 0;
  let view, baseScale, mapContext, lineContext, planContext;
  let zoom = 1, moved = false, preview = null, hoverMark = null, previewFrame = 0;
  const planInk = byId("plan-ink");
  const field = window.RidgeProjectionField.create(byId("projected-land"),relief,ink,planInk);
  const pins = byId("custom-marks");
  const pinElements = new Map();
  let waypointMotion = null, waypointAge = 0;
  let panelPosition = null;
  let mapDirty = true, paintedSite, paintedProgress, paintedCourseInk;
  let docking = null;
  const screenGround = ground => screenPoint(land.project(...ground));
  const course = window.RidgeCourse.create({
    sound, localRect, screen:ground=>field.project(screenGround(ground),view),
    contains:ground=>field.contains(screenGround(ground),view),redraw,
    capture:captureCamera, restore:restoreCamera, reveal:revealBerth, frameBerths,
    clearPreview() {
      cancelAnimationFrame(previewFrame);previewFrame=0;preview=null;hoverMark=null;
      stage.style.cursor="";updateMarkLabel();
    }
  });

  function localRect(element) {
    const box = element.getBoundingClientRect(), origin = stage.getBoundingClientRect();
    return new DOMRect(box.left - origin.left, box.top - origin.top, box.width, box.height);
  }

  function surface(canvas) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    const w = Math.round(width*dpr), h = Math.round(height*dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function numberUnit(element, value, unit) {
    const small = document.createElement("small");
    small.textContent = unit;
    element.replaceChildren(document.createTextNode(value), small);
  }

  const formatDistance = value => value>=1000 ? (value/1000).toFixed(2)+" km" : Math.round(value)+" m";

  function profileDrawing(traceAmount, symbolsAmount) {
    const custom=displayed.kind==="custom";
    const cue=custom && displayed.group===waypointMotion?.groupId ? waypointMotion : null;
    const held=cue?.holdReadings && cue.previousReadout;
    const {profile,stops,active}=held || displayed;
    const canvas=byId("profile"), ctx=surface(canvas);
    const w=canvas.clientWidth, h=canvas.clientHeight;
    ctx.clearRect(0,0,w,h);
    if (!profile?.length) return;
    const chart=held ? null : cue?.plot?.at(waypoint.ease(between(waypointAge,160,320)));
    const points=chart?.points || profile.points, length=chart?.length ?? profile.length;
    const bounds=chart || (custom ? plotMotion.range(profile) : {
      floor:points.reduce((a,p)=>Math.min(a,p.elevation),points[0].elevation),
      ceiling:points[profile.peakIndex].elevation
    });
    const {floor,ceiling}=bounds;
    const movingCursor=cue?.kind==="focus";
    const left=custom?34:5, right=w-7, base=h-20, top=8;
    const x=p=>left+(right-left)*p.distance/Math.max(length,1);
    const y=p=>base-4-(base-4-top)*(p.elevation-floor)/Math.max(ceiling-floor,1);
    ctx.save();
    ctx.beginPath(); ctx.rect(0,0,w*traceAmount,h); ctx.clip();
    ctx.strokeStyle="rgb(173 210 224 / .31)"; ctx.lineWidth=.8;
    ctx.beginPath(); ctx.moveTo(left,base+.5); ctx.lineTo(right,base+.5);
    const tick=length>3500 ? 1000 : length>700 ? 250 : length>150 ? 50 : 10;
    for (let m=tick;m<length;m+=tick) {
      const px=left+(right-left)*m/length;
      ctx.moveTo(px,base); ctx.lineTo(px,base-3);
    }
    ctx.stroke();
    if (custom) {
      ctx.font='10px Bahnschrift,"Microsoft YaHei",sans-serif';
      ctx.fillStyle="rgb(167 197 212 / .78)";
      ctx.textAlign="right";
      for (const [height,gy] of [[ceiling,top],[floor,base-4]]) {
        ctx.fillText(String(Math.round(height)),left-5,gy+3);
        ctx.setLineDash([1,4]);ctx.strokeStyle="rgb(159 198 213 / .2)";
        ctx.beginPath();ctx.moveTo(left,gy+.5);ctx.lineTo(right,gy+.5);ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    const trace=new Path2D();
    points.forEach((p,i)=>i?trace.lineTo(x(p),y(p)):trace.moveTo(x(p),y(p)));
    const fill=new Path2D(trace);
    fill.lineTo(x(points.at(-1)),base); fill.lineTo(left,base); fill.closePath();
    const wash=ctx.createLinearGradient(0,top,0,base);
    wash.addColorStop(0,"rgb(72 154 197 / .26)");wash.addColorStop(1,"rgb(65 130 162 / .025)");
    ctx.fillStyle=wash;ctx.fill(fill);
    ctx.strokeStyle="rgb(8 19 32 / .64)";ctx.lineWidth=2.4;ctx.stroke(trace);
    ctx.strokeStyle="rgb(201 232 239 / .92)";ctx.lineWidth=1.15;ctx.stroke(trace);
    ctx.restore();

    ctx.font='11px "DengXian","Microsoft YaHei",sans-serif';ctx.textBaseline="bottom";
    const occupied=[];
    const labelOrder=stops.map((stop,i)=>i).sort((a,b)=>priority(b)-priority(a));
    function priority(i) { return i===active?3:i===0||i===stops.length-1?2:1; }
    for (const i of labelOrder) {
      const stop=stops[i], point=points[chart?.indices[i] ?? stop.index], px=x(point), py=y(point);
      const arriving=cue?.kind==="place" && cue.node.id===stop.nodeId;
      const amount=arriving ? between(waypointAge,232,315) : clamp((symbolsAmount-.26*i/Math.max(1,stops.length-1))/.72);
      if (!amount) continue;
      const chosen=custom && i===active;
      ctx.save(); ctx.globalAlpha=amount;
      ctx.strokeStyle=stop.kind==="summit"?"rgb(228 183 120 / .55)":"rgb(181 217 231 / .48)";
      if (chosen && !movingCursor) {
        ctx.fillStyle="rgb(235 181 98 / .22)";ctx.fillRect(px-3,2,6,base);
      }
      ctx.lineWidth=.8;ctx.setLineDash([1.5,2.5]);
      ctx.beginPath();ctx.moveTo(px,py+4);ctx.lineTo(px,base+3);ctx.stroke();ctx.setLineDash([]);
      if (custom) {
        ctx.beginPath();ctx.moveTo(px,py-3.5);ctx.lineTo(px+3.5,py);ctx.lineTo(px,py+3.5);ctx.lineTo(px-3.5,py);ctx.closePath();
        ctx.fillStyle=chosen && !movingCursor?"rgb(251 201 124 / .96)":"rgb(20 55 75 / .88)";
        ctx.fill();ctx.strokeStyle=chosen && !movingCursor?"rgb(255 222 165 / .92)":"rgb(185 226 246 / .9)";ctx.lineWidth=1;ctx.stroke();
      } else marks.drawLandmark(ctx,stop.kind,px,py,8);
      const label=chosen?stop.label+" · "+formatDistance(profile.points[stop.index].distance):stop.label;
      const labelWidth=ctx.measureText(label).width;
      const tx=Math.max(1,Math.min(w-labelWidth-1,i===0?px:i===stops.length-1?px-labelWidth:px-labelWidth/2));
      if (!occupied.some(([a,b])=>tx<b+4 && tx+labelWidth>a-4)) {
        occupied.push([tx,tx+labelWidth]);
        ctx.textAlign="left";
        ctx.fillStyle=stop.kind==="summit"?"rgb(245 212 167 / .9)":"rgb(211 232 239 / .9)";
        ctx.fillText(label,tx,h);
      }
      ctx.restore();
    }
    if (movingCursor) {
      const distance=waypoint.cursor(cue,cue.start+waypointAge);
      const px=x({distance}), py=y({elevation:plotMotion.elevationAt(points,distance)});
      ctx.fillStyle="rgb(235 181 98 / .22)";ctx.fillRect(px-3,2,6,base);
      ctx.strokeStyle="rgb(249 205 145 / .67)";ctx.lineWidth=.8;
      ctx.beginPath();ctx.moveTo(px,py+4);ctx.lineTo(px,base);ctx.stroke();
      ctx.beginPath();ctx.moveTo(px,py-4);ctx.lineTo(px+4,py);ctx.lineTo(px,py+4);ctx.lineTo(px-4,py);ctx.closePath();
      ctx.fillStyle="rgb(251 201 124 / .96)";ctx.fill();
      ctx.strokeStyle="rgb(18 46 63 / .95)";ctx.stroke();
    }
  }

  function routeReadings(model) {
    const held=waypointMotion?.holdReadings && model.group===waypointMotion.groupId;
    const reading=(held && waypointMotion.previousReadout) || model;
    byId("site-code").textContent=reading.code;
    numberUnit(byId("peak-height"),Math.round(reading.elevation),"m");
    if (held && !waypointMotion.previousReadout) { byId("route-length").textContent="—"; return; }
    const [value,unit]=formatDistance(reading.profile.length).split(" ");
    numberUnit(byId("route-length"),value,unit);
  }

  function paintPanel(model) {
    displayed=model;
    const kind=model.kind, station=kind==="station", point=kind==="point";
    readout.dataset.face=kind;
    byId("site-title").textContent=model.name;
    byId("site-code").textContent=model.code;
    const symbol=byId("site-symbol"), ctx=surface(symbol);
    ctx.clearRect(0,0,symbol.clientWidth,symbol.clientHeight);
    if (station || model.site==="transfer") marks.drawLandmark(ctx,model.symbol,8.5,8.5,11);
    else {
      ctx.strokeStyle="rgb(211 239 249 / .9)";ctx.lineWidth=1.35;
      const shape=kind==="route"?"M1 12 L6 8 L8.5 9 L12 4.5 L16 7 M1 15 H15":"M8.5 2 L15 8.5 L8.5 15 L2 8.5 Z M6.5 8.5 H10.5";
      ctx.stroke(new Path2D(shape));
    }
    byId("station-sheet").hidden=!station;
    byId("terrain-sheet").hidden=station;
    metrics.hidden=station||point;
    byId("point-sheet").hidden=!point;
    byId("route-sheet").hidden=station||point;
    if (station) {
      marks.drawStation(byId("station-drawing"),.74);
      marks.drawPack(byId("battery"),"battery");marks.drawPack(byId("anchor-pack"),"anchor");
    } else if (point) {
      numberUnit(byId("point-height"),Math.round(model.elevation),"m");
      const slope=Math.round(terrainSection.sample(model.ground).slope*10)/10;
      byId("point-slope").textContent=(slope>0?"+":"")+slope.toFixed(1)+"°";
    } else {
      routeReadings(model);
      byId("elevation-label").textContent=model.elevationLabel || "点位海拔";
      byId("profile").setAttribute("aria-label",model.profileLabel ||
        "定制路线海拔纵剖面，"+model.stops.length+" 个路点，总长 "+formatDistance(model.profile.length));
    }
    positionReadout();
  }

  function paintSection() {
    if (displayed.kind==="station" || course.active) return;
    const held=waypointMotion?.holdReadings && waypointMotion.previousReadout;
    const previous=exchangePhase<.23 && exchange?.previousGround;
    const sample=terrainSection.sample(held?.ground || previous || displayed.ground);
    const opened=1-waypoint.ease(between(exchangePhase,0,.23))+waypoint.ease(between(exchangePhase,.41,.94));
    const ctx=surface(sectionCanvas);
    const {width,height,clientWidth,clientHeight}=sectionCanvas;
    if (lastSection?.sample===sample && lastSection.opened===opened && lastSection.width===width && lastSection.height===height
        && lastSection.clientWidth===clientWidth && lastSection.clientHeight===clientHeight) return;
    terrainSection.draw(ctx,clientWidth,clientHeight,sample,opened);
    lastSection={sample,opened,width,height,clientWidth,clientHeight};
    byId("section-span").textContent=sample.widthM/1000+" km";
  }

  function paintShutter(t) {
    if (t<=0 || t>=.92) {
      shutter.style.opacity="0";
      return;
    }
    shutter.style.opacity="1";
    const entering=t<.49;
    const edge=200*(entering ? between(t,0,.23) : between(t,.49,.92));
    shutter.style.clipPath=entering
      ? "polygon(0 0,"+edge+"% 0,"+(edge-100)+"% 100%,0 100%)"
      : "polygon("+edge+"% 0,100% 0,100% 100%,"+(edge-100)+"% 100%)";
  }

  function setFace(t) {
    if (displayed.key!==selected.key && t>=.31) {
      const previous = readout.getBoundingClientRect();
      readout.style.transform = "";
      paintPanel(selected);
      const next = readout.getBoundingClientRect();
      docking = {offset:previous.top-next.top, scale:previous.width/next.width};
    }
    // At full sweep, carry the shutter continuously from one panel footprint to the next.
    if (docking) {
      const remaining = (1-between(t,.31,.78))**2;
      const offset = docking.offset*remaining, scale = 1+(docking.scale-1)*remaining;
      readout.style.transform = remaining ? "translateY("+offset+"px) scaleX("+scale+")" : "";
      if (!remaining) docking = null;
    }
    const leaving = displayed.key!==selected.key;
    const collapse = between(t,0,.19);
    body.style.transform = leaving ? "scaleY("+(1-.982*collapse)+")" : "";
    const cover=between(exchangePhase,0,.22)*(1-between(exchangePhase,.49,.89));
    const dim=exchange?.focus ? .14 : .78;
    body.style.opacity = (leaving ? 1-.25*collapse : between(t,.31,.60))*(1-dim*cover);
    strip.style.clipPath = leaving ? "inset(0 0 "+(65*collapse)+"% 0)" :
      t<.52 ? "inset(0 "+(76*(1-between(t,.31,.52)))+"% 0 0)" : "";

    if (displayed.kind==="station") {
      stationView.style.opacity = leaving ? 1 : between(t,.32,.65);
      capacity.style.opacity = leaving ? 1 : between(t,.43,.73);
      inventory.forEach((row,i) => {
        const amount = leaving ? 1-collapse : between(t,.57+i*.11,.87+i*.11);
        row.style.opacity=amount;
        row.style.transform=amount<1 ? "translateX("+(4*(1-amount))+"px)" : "";
      });
    } else if (displayed.kind!=="point") {
      metrics.style.opacity = leaving ? 1 : between(t,.39,.64);
      profileDrawing(leaving?1:between(t,.53,.84),leaving?1:between(t,.68,1));
    }
    paintSection();
    paintShutter(exchangePhase);
  }

  function connector(progress) {
    const ctx = lineContext;
    ctx.clearRect(0,0,terminal.clientWidth,terminal.clientHeight);
    const model = exchange ? selected : displayed;
    const flat=screenPoint(model.anchor);
    if (!field.contains(flat,view)) return;
    const a = field.project(flat,view);
    if (a.x<0 || a.y<0 || a.x>view.width || a.y>view.height) return;
    const compact = compactMap();
    const bounds = localRect(strip);
    const side = !compact && (a.x < bounds.left || a.x > bounds.right);
    const end = side
      ? {x:a.x < bounds.left ? bounds.left : bounds.right, y:bounds.top + bounds.height / 2}
      : {x:Math.max(bounds.left + 11, Math.min(a.x, bounds.right - 11)), y:a.y < bounds.top ? bounds.top : bounds.bottom};
    const dx = end.x - a.x, dy = end.y - a.y;
    const outlet = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : (dy > 0 ? 3 : 1);
    const corners = model.site ? null : waypoint.footprint(model.ground, a, view.width < 620 ? 17 : 21);
    const start = corners ? corners[outlet] : {x:a.x+(compact?0:12), y:a.y+(compact?14:2)};
    // Leave from the rim and approach the name strip along its edge.
    const run = Math.min(Math.abs(end.x - start.x), Math.abs(end.y - start.y));
    const bend = side
      ? {x:start.x + Math.sign(dx) * run, y:end.y}
      : {x:end.x, y:start.y + Math.sign(dy) * run};
    ctx.beginPath(); ctx.moveTo(start.x,start.y);
    ctx.lineTo(bend.x,bend.y); ctx.lineTo(end.x,end.y);
    ctx.lineWidth=2; ctx.strokeStyle="rgb(5 16 24 / .5)"; ctx.stroke();
    ctx.lineWidth=.85; ctx.strokeStyle="rgba(150,210,232,"+(.43+.24*progress)+")"; ctx.stroke();
    if (exchange && exchangePhase>.20 && exchangePhase<.55) {
      const length=Math.hypot(bend.x-start.x,bend.y-start.y)+Math.hypot(end.x-bend.x,end.y-bend.y);
      const tail=Math.min(73,length*.36);
      if (tail>0) {
        ctx.save();ctx.setLineDash([tail,length+tail]);
        ctx.lineDashOffset=tail-(length+tail)*waypoint.ease(between(exchangePhase,.20,.55));
        ctx.lineWidth=2;ctx.strokeStyle="rgb(192 238 251 / .90)";ctx.stroke();ctx.restore();
      }
    }
    ctx.fillStyle="rgb(204 237 246 / .81)"; ctx.fillRect(end.x-1.5,end.y-1.5,3,3);
    if (corners) waypoint.drawFootprint(ctx,corners,outlet,exchange ? exchangePhase*exchange.duration : Infinity);
  }

  function render(now) {
    const progress = startTime===null || motion.matches ? 1 : between(now-startTime,0,changeMs);
    const courseMoving=course.frame(now);
    if (exchange && (motion.matches || course.active || now>=exchange.start+exchange.duration)) {
      exchange=null;
      delete readout.dataset.exchange;
    }
    exchangePhase=exchange ? between(now-exchange.start,0,exchange.duration) : 1;
    if (waypointMotion) {
      waypointAge=Math.max(0,now-waypointMotion.start);
      const finished=motion.matches || course.active || waypointAge>=waypointMotion.duration;
      if (waypointMotion.holdReadings && (finished || waypointAge>=160)) {
        waypointMotion.holdReadings=false;
        if (displayed.kind==="custom") routeReadings(displayed);
      }
      if (finished) clearWaypointMotion();
      else styleMovingPins();
    }
    if (mapDirty || paintedSite!==selected.site || paintedProgress!==progress || paintedCourseInk!==course.ink) {
      mapContext.clearRect(0,0,view.width,view.height);
      map.paint(mapContext,view,selected.site,progress,course.ink);
      window.RidgeCourseArt.drawPools(mapContext,view);
      mapDirty=false;paintedSite=selected.site;paintedProgress=progress;paintedCourseInk=course.ink;
    }
    paintPlan();
    setFace(progress);
    if (course.active) {
      lineContext.clearRect(0,0,view.width,view.height);
      course.leader(lineContext);
    } else connector(progress);
    if (progress<1 || courseMoving || waypointMotion || exchange) frame=requestAnimationFrame(render);
    else { frame=0; startTime=null; }
  }

  function positionMapPanel(anchor,preferredTop,footer) {
    const w=readout.offsetWidth, h=readout.offsetHeight, gap=view.width<620 ? 44 : 58;
    const right=view.width-footer.left-w, left=footer.left;
    const key=displayed.group ?? displayed.site ?? "ground";
    const same=panelPosition?.key===key && panelPosition.width===view.width && panelPosition.height===view.height;
    const previous=same ? panelPosition : {x:right,y:preferredTop};
    const headers=[".title-group",".course-switch",".north"].map(s=>localRect(document.querySelector(s)));
    const neighbours=planner.groups.find(g=>g.id===displayed.group)?.nodes
      .filter(n=>n.id!==displayed.nodeId).map(n=>screenGround(n.ground)) || [];
    if (displayed.group==null) {
      for (const id of Object.keys(planner.siteGround)) {
        if (id!==displayed.site) neighbours.push(map.anchor(id,view));
      }
    }
    const shelves=displayed.group==null ? neighbours.flatMap(p=>[p.y+22,p.y-h-22]) : [];
    let best;
    for (const x of new Set([right,left])) {
      const top=Math.max(4,...headers.filter(r=>r.right>x && r.left<x+w).map(r=>r.bottom+6));
      const bottom=Math.max(top,footer.top-h-8);
      for (const candidate of [previous.y,preferredTop,anchor.y+gap,anchor.y-h-gap,bottom,top,...shelves]) {
        const y=Math.max(top,Math.min(bottom,candidate));
        const clearance=p=>Math.hypot(Math.max(0,x-p.x,p.x-(x+w)),Math.max(0,y-p.y,p.y-(y+h)));
        const distance=clearance(anchor);
        const hidden=neighbours.filter(p=>clearance(p)<18).length;
        const cost=Math.max(0,gap-distance)*22+(distance<12?5000:0)+hidden*940
          +Math.abs(y-previous.y)*.6+Math.abs(x-previous.x)*.22+Math.abs(x-right)*(view.width>740 ? .30 : .08);
        if (!best || cost<best.cost) best={x,y,cost};
      }
    }
    panelPosition={...best,key,width:view.width,height:view.height};
    readout.style.left=best.x+"px";readout.style.top=best.y+"px";
  }

  function positionReadout() {
    const a=field.project(screenPoint(displayed.anchor),view);
    const compact=compactMap();
    const h=readout.offsetHeight;
    const footer=localRect(document.querySelector(".map-footer")), footerTop=footer.top;
    let top;
    if (!displayed.site) {
      const limit=footerTop-h-12;
      top=compact ? Math.min(limit,Math.max(view.aperture.bottom-h-15,a.y+33)) : view.height*.52;
    } else if (compact) {
      const route=map.anchor("route",view);
      const station=map.anchor("station",view);
      top=Math.min(footerTop-h-10,Math.max(view.height*.66,Math.max(route.y,station.y)+25,view.aperture.bottom-h-29));
    } else {
      top=Math.max(view.height*.41,a.y+22);
    }
    positionMapPanel(a,top,footer);
  }

  function screenPoint(p) {
    return {x:p.x*view.scale+view.ox,y:p.y*view.scale+view.oy};
  }
  function groundAt(p) {
    if (!field.contains(p,view)) return null;
    return land.unproject((p.x-view.ox)/view.scale,(p.y-view.oy)/view.scale);
  }

  function paintPlan() {
    const ctx=planContext;
    ctx.clearRect(0,0,view.width,view.height);
    ctx.save();ctx.translate(view.ox,view.oy);ctx.scale(view.scale,view.scale);
    ctx.lineJoin="round";ctx.lineCap="round";
    for (const group of planner.groups) {
      const active=group.id===planner.editing || group.id===selected.group;
      if (group.id===waypointMotion?.groupId && waypointMotion.kind!=="focus" && waypointAge<190) {
        waypoint.changedRoute(ctx,view.scale,waypointMotion,waypointAge,active);
      } else if (group.path) {
        waypoint.route(ctx,group.path.path,view.scale,active);
      }
    }
    ctx.restore();
    const pending=preview || (!planner.focus.node && planner.editing!==null ? planner.focus.ground : null);
    if (planner.editing!==null && planner.insertion && pending) {
      const from=planner.insertion.ground;
      ctx.beginPath();
      let pen=false;
      for (let i=0;i<=32;i++) {
        const x=from[0]+(pending[0]-from[0])*i/32, z=from[1]+(pending[1]-from[1])*i/32;
        const visible=land.visible(x,z), p=screenPoint(land.project(x,z));
        if (visible) { if (pen) ctx.lineTo(p.x,p.y); else ctx.moveTo(p.x,p.y); }
        pen=visible;
      }
      ctx.setLineDash([4,5]);ctx.lineWidth=1.3;ctx.strokeStyle="rgb(178 223 249 / .79)";
      ctx.stroke();ctx.setLineDash([]);
    }
    if (preview && !hoverMark && planner.editing!==null) {
      const p=screenGround(preview), focus=screenPoint(selected.anchor);
      if (Math.hypot(p.x-focus.x,p.y-focus.y)>5) {
        waypoint.drawFootprint(ctx,waypoint.footprint(preview,p,13));
      }
    }
    const landInk=byId("hud").style.getPropertyValue("--land-ink");
    field.update(view,landInk===""?1:Number(landInk));
  }

  function syncPins() {
    const present=new Set();
    let slot=0;
    for (const group of planner.groups) {
      group.nodes.forEach((node,i)=>{
        present.add(node.id);
        let button=pinElements.get(node.id);
        if (!button) {
          button=document.createElement("button");button.type="button";button.className="waypoint";
          button.dataset.group=group.id;button.dataset.node=node.id;
          button.append(document.createElement("span"));pins.append(button);pinElements.set(node.id,button);
        }
        const sibling=pins.children[slot++];
        if (sibling!==button) pins.insertBefore(button,sibling || null);
        const label=planner.pointName(group,i), flat=screenGround(node.ground),p=field.project(flat,view);
        button.firstChild.textContent=label;button.setAttribute("aria-label","选择定制标记点 "+label);
        button.setAttribute("aria-pressed",String(planner.focus.node===node.id));
        button.style.left=p.x+"px";button.style.top=p.y+"px";
        button.classList.toggle("label-left",p.x>view.width-43);
        button.hidden=!field.contains(flat,view) || p.x < -12 || p.y < -12 || p.x>view.width+12 || p.y>view.height+12;
      });
    }
    for (const [id,button] of pinElements) if (!present.has(id)) {
      if (document.activeElement===button) stage.focus({preventScroll:true});
      button.remove();pinElements.delete(id);
    }
  }

  function clearWaypointMotion() {
    if (!waypointMotion) return;
    for (const id of waypointMotion.pinWeights?.keys() || [waypointMotion.node?.id]) {
      const style=pinElements.get(id)?.style;
      style?.removeProperty("--pin-focus");style?.removeProperty("--pin-label");
    }
    waypointMotion=null;
  }

  function styleMovingPins() {
    const cue=waypointMotion;
    if (cue.kind==="focus") {
      const t=waypoint.ease(between(waypointAge,0,140));
      for (const [id,from] of cue.pinWeights) {
        const weight=from+(Number(id===cue.focus)-from)*t;
        pinElements.get(id)?.style.setProperty("--pin-focus",weight.toFixed(3));
      }
    } else if (cue.kind==="place") {
      pinElements.get(cue.node.id)?.style.setProperty("--pin-label",between(waypointAge,140,210).toFixed(3));
    }
  }

  function updateMarkLabel() {
    const marked=preview && planner.editing!==null ? hoverMark?.group===planner.editing : !!planner.focus.node;
    const text=marked?"移除标记点":"增加标记点";
    const label=byId("mark-action").lastElementChild;
    if (label.textContent!==text) label.textContent=text;
  }
  function syncControls() {
    const drawing=planner.editing!==null;
    const route=byId("route-action"), undo=byId("undo-action");
    updateMarkLabel();
    route.lastElementChild.textContent=drawing?"在此结束路线":"绘制路线";
    route.setAttribute("aria-pressed",String(drawing));
    route.title=drawing?"结束当前路线（R）":"从当前位置绘制路线（R）";
    undo.hidden=!drawing && !planner.canUndo;undo.disabled=!planner.canUndo;
    byId("hud").dataset.editing=String(drawing);
    readout.dataset.selected=selected.site || selected.key;
    for (const button of document.querySelectorAll("button[data-site]")) {
      button.setAttribute("aria-pressed",String(button.dataset.site===selected.site));
    }
  }

  function redraw() {
    cancelAnimationFrame(frame);
    render(performance.now());
  }
  function change(operation,message,soundCue="read") {
    const before=selected, groups=planner.groups, editing=planner.editing;
    const animate=soundCue!==null;
    const previousReadout=(waypointMotion?.holdReadings && waypointMotion.previousReadout) || displayed;
    operation();
    preview=null;hoverMark=null;
    const next=planner.face();
    const changed=groups!==planner.groups || editing!==planner.editing || before.key!==next.key ||
      before.ground[0]!==next.ground[0] || before.ground[1]!==next.ground[1];
    if (soundCue && changed) {
      // Picking a pin on a different route while drawing actually inserts a new node.
      const inserted=soundCue==="read" && groups!==planner.groups && next.nodeId!=null;
      sound.play(inserted?"pin":soundCue, 2*screenPoint(next.anchor).x/view.width-1);
    }
    const different=next.key!==displayed.key;
    const sameRoute=next.group!=null && next.group===before.group;
    const now=performance.now();
    const cue=animate && !motion.matches ? waypoint.begin(groups,planner.groups,before,next,now,waypointMotion) : null;
    if (cue?.kind==="focus") {
      const ids=new Set([cue.oldFocus,cue.focus,...(waypointMotion?.pinWeights?.keys() || [])]);
      cue.pinWeights=new Map();
      for (const id of ids) {
        const value=pinElements.get(id)?.style.getPropertyValue("--pin-focus");
        const weight=value ? Number(value) : Number(id===cue.oldFocus);
        if (weight>.002 || id===cue.focus) cue.pinWeights.set(id,weight);
      }
    }
    clearWaypointMotion();
    if (cue) {
      waypointMotion=cue;waypointAge=0;
      if (next.kind==="custom" && next.group===cue.groupId && cue.kind!=="focus") {
        cue.plot=plotMotion.prepare(cue);
        cue.previousReadout=previousReadout.kind==="custom" && previousReadout.group===next.group ? previousReadout : null;
        cue.holdReadings=true;
      }
    }
    selected=next;
    const focus=cue?.kind==="focus" || (next.key===before.key && next.ground===before.ground);
    const previousGround=displayed.kind!=="station" && lastSection?.sample.ground;
    exchange=animate && !motion.matches ? {start:now,duration:focus?310:390,focus,previousGround} : null;
    if (exchange) readout.dataset.exchange=focus?"focus":"select";
    else delete readout.dataset.exchange;
    docking=null;
    readout.style.transform="";
    syncPins();syncControls();
    if (cue || sameRoute || !different || !animate || motion.matches) {
      startTime=null;
      paintPanel(next);
    } else startTime=now;
    byId("announcement").textContent=message+"，"+next.name+" "+next.code+
      (next.profile && next.kind==="custom"?"，路线长度 "+formatDistance(next.profile.length):"");
    redraw();
  }

  function refreshCamera() {
    mapDirty=true;
    // The image can move beneath the panel until its edge meets the painted
    // aperture. Apply this also to saved views, berth framing and resizes.
    const f=view.aperture;
    view.ox=Math.max(f.right-land.width*view.scale,Math.min(f.left,view.ox));
    view.oy=Math.max(f.bottom-land.height*view.scale,Math.min(f.top,view.oy));
    const {scale,ox,oy}=view;
    Object.assign(byId("terrain-plate").style,{width:land.width*scale+"px",height:land.height*scale+"px",left:ox+"px",top:oy+"px"});
    for (const button of stage.querySelectorAll(".hotspot")) {
      const flat=map.anchor(button.dataset.site,view),p=field.project(flat,view);
      button.style.left=p.x+"px";button.style.top=p.y+"px";
      button.hidden=!field.contains(flat,view) || p.x < -14 || p.y < -14 || p.x>view.width+14 || p.y>view.height+14;
    }
    const pxPerM=1600*scale/land.metersX;
    const target=compactMap()?54:77;
    const meters=[20,50,100,200,500,1000,2000,5000,10000].reduce((best,m)=>
      Math.abs(Math.log(m*pxPerM/target))<Math.abs(Math.log(best*pxPerM/target))?m:best);
    document.querySelector(".map-scale i").style.width=meters*pxPerM+"px";
    byId("scale-label").textContent=meters>=1000?meters/1000+" km":meters+" m";
    byId("zoom-in").disabled=zoom>=4;byId("zoom-out").disabled=zoom<=view.minZoom;
    syncPins();positionReadout();course.layout(view);
  }

  function moveCamera(from,to,factor) {
    if (course.confirming) return;
    const nextZoom=Math.max(view.minZoom,Math.min(4,zoom*factor));
    const ratio=nextZoom/zoom;
    zoom=nextZoom;moved=true;preview=null;hoverMark=null;updateMarkLabel();
    view.scale=baseScale*zoom;
    view.ox=to.x-(from.x-view.ox)*ratio;
    view.oy=to.y-(from.y-view.oy)*ratio;
    refreshCamera();redraw();
  }
  function stepZoom(factor) {
    const p={x:view.width/2,y:view.height/2};
    const previous=zoom;
    moveCamera(p,p,factor);
    if (zoom!==previous) sound.play("step");
  }
  function resize() {
    docking=null;readout.style.transform="";
    const width=stage.clientWidth, height=stage.clientHeight;
    if (!width || !height) return;
    const old=view;
    const compact=compactMap();
    baseScale=compact?Math.min(height/880,Math.max(1,width-40)/790):Math.min(width/1520,height/945);
    const focusX=compact?.453:.5,centreX=width*(compact?.5:.465),centreY=height*(compact?.407:.47);
    const aperture=field.placeAperture({
      x:centreX-1600*baseScale*focusX,y:centreY-500*baseScale,scale:baseScale,compact,
    },width,height);
    const minZoom=Math.max(.7,(aperture.right-aperture.left)/(land.width*baseScale),
      (aperture.bottom-aperture.top)/(land.height*baseScale));
    zoom=Math.max(zoom,minZoom);
    const scale=baseScale*zoom;
    let ox=centreX-1600*scale*focusX,oy=centreY-500*scale;
    if (moved && old) {
      ox=width/2-(old.width/2-old.ox)*scale/old.scale;
      oy=height/2-(old.height/2-old.oy)*scale/old.scale;
    }
    view={width,height,scale,ox,oy,aperture,minZoom};
    mapContext=surface(ink);lineContext=surface(leader);planContext=surface(planInk);
    marks.drawSigil(byId("sigil"));marks.drawCompass(byId("compass"));
    refreshCamera();paintPanel(displayed);redraw();
  }
  function resetCamera() { moved=false;zoom=1;preview=null;resize(); }
  function captureCamera() {
    return {zoom,moved,cx:(view.width/2-view.ox)/view.scale,cy:(view.height/2-view.oy)/view.scale};
  }
  function restoreCamera(saved) {
    if (!saved.moved) { resetCamera();return; }
    zoom=Math.max(saved.zoom,view.minZoom);moved=true;view.scale=baseScale*zoom;
    view.ox=view.width/2-saved.cx*view.scale;
    view.oy=view.height/2-saved.cy*view.scale;
    refreshCamera();redraw();
  }
  function frameBerths() {
    const positions=()=>window.RidgeCourseArt.berths.map(d=>screenGround(d.ground));
    if (moved && positions().some(p=>!field.contains(p,view))) resetCamera();
    let points=positions();
    const left=Math.min(...points.map(p=>p.x)),right=Math.max(...points.map(p=>p.x));
    if (!moved && right-left>view.width-48) {
      moveCamera({x:(left+right)/2,y:view.height/2},{x:view.width/2,y:view.height/2},(view.width-50)/(right-left));
      points=positions();
    }
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const top=localRect(document.querySelector(".title-group")).bottom+27;
    const footer=localRect(document.querySelector(".map-footer")).top;
    const bottom=compactMap()?footer-byId("course-readout").offsetHeight-43:footer-26;
    const minX=24-Math.min(...xs),maxX=view.width-24-Math.max(...xs);
    const minY=top-Math.min(...ys),maxY=bottom-Math.max(...ys);
    const dx=minX<=maxX?Math.max(minX,Math.min(0,maxX)):0;
    const dy=minY<=maxY?Math.max(minY,Math.min(0,maxY)):0;
    if (dx || dy) moveCamera({x:0,y:0},{x:dx,y:dy},1);
  }
  function revealBerth(ground,backOnMap=false) {
    const p=screenGround(ground);
    const limit=localRect(document.querySelector(".map-footer")).top;
    const card=localRect(readout);
    const obscured=backOnMap && p.x>card.left-24 && p.x<card.right+24 && p.y>card.top-24 && p.y<card.bottom+24;
    if (obscured || !field.contains(p,view)) {
      moveCamera(p,{x:view.width*.42,y:view.height*.39},1);
    } else {
      const x=Math.max(23,Math.min(view.width-23,p.x)),y=Math.max(82,Math.min(limit-24,p.y));
      if (x!==p.x || y!==p.y) moveCamera(p,{x,y},1);
    }
  }
  function selectSite(id) {
    const p=map.anchor(id,view);
    if (!field.contains(p,view) || p.x<20 || p.y<20 || p.x>view.width-20 || p.y>view.height-20) {
      // The southern site is near the surveyed edge. On a phone leave room
      // below its pin for the elevation profile and the route controls.
      const southOnPhone=id==="transfer" && compactMap();
      const target={x:view.width*(southOnPhone?.61:.5),y:view.height*(southOnPhone?.39:.4)};
      const margin=land.height-land.project(...planner.siteGround[id]).y;
      const factor=southOnPhone?Math.max(1,(view.aperture.bottom-target.y)/(margin*view.scale)):1;
      moveCamera(p,target,factor);
    }
    if (id==="transfer" && planner.editing!==null) change(()=>planner.add(planner.siteGround[id]),"已增加路点","pin");
    else change(()=>planner.site(id),"已选中");
  }
  function toggleMark(atPointer=false) {
    if (atPointer && preview && planner.editing!==null) {
      const ground=preview, target=hoverMark;
      if (target?.group===planner.editing) {
        change(()=>{planner.mark(target.group,target.node);planner.remove();},"已移除标记","remove");
      } else change(()=>planner.add(ground),"已增加路点","pin");
      return;
    }
    const removing=!!planner.focus.node;
    change(removing ? planner.remove : ()=>planner.add(),removing?"已移除标记":"已增加标记",removing?"remove":"pin");
  }
  function toggleRoute(atPointer=false) {
    const active=planner.editing!==null;
    if (active && atPointer && preview) {
      const target=hoverMark, ground=preview;
      change(()=>{
        if (target?.group===planner.editing) planner.mark(target.group,target.node);
        else planner.point(ground);
        planner.finish();
      },"已结束路线","routeEnd");
      return;
    }
    change(active?planner.finish:planner.start,active?"已结束路线":"开始绘线，点击地图增加路点",active?"routeEnd":"routeStart");
  }
  function routeAt(p) {
    return planner.hitRoute((p.x-view.ox)/view.scale,(p.y-view.oy)/view.scale,8/view.scale);
  }
  function activate(p,button) {
    if (course.active) {
      if (button?.dataset.berth) course.choose(button.dataset.berth);
      return;
    }
    if (button?.dataset.node) {
      change(()=>planner.mark(Number(button.dataset.group),Number(button.dataset.node)),"已选中标记");
      return;
    }
    if (!button && !field.contains(p,view)) return;
    if (planner.editing===null) {
      const hit=!button && routeAt(p);
      if (hit) { change(()=>planner.mark(hit.group,hit.node),"已选中路线");return; }
      const site=button?.dataset.site || map.hit(p.x,p.y,view);
      if (site) { selectSite(site);return; }
    }
    const ground=button?.dataset.site ? planner.siteGround[button.dataset.site] : groundAt(p);
    if (!ground) return;
    if (planner.editing!==null) change(()=>planner.add(ground),"已增加路点","pin");
    else change(()=>planner.point(ground),"已定位","locate");
  }
  function hover(p) {
    if (course.active) return;
    if (planner.editing===null && !preview) {
      stage.style.cursor=p && field.contains(p,view) && (routeAt(p) || map.hit(p.x,p.y,view))?"pointer":"";
      return;
    }
    stage.style.cursor="";
    const origin=stage.getBoundingClientRect();
    const onScreen=p && field.project(p,view);
    const target=p && document.elementFromPoint(origin.left+onScreen.x,origin.top+onScreen.y)?.closest(".waypoint");
    hoverMark=target ? {group:Number(target.dataset.group),node:Number(target.dataset.node)} : null;
    preview=p && groundAt(p);
    if (hoverMark) {
      const group=planner.groups.find(g=>g.id===hoverMark.group);
      preview=group?.nodes.find(n=>n.id===hoverMark.node)?.ground || preview;
    }
    updateMarkLabel();
    if (!previewFrame) previewFrame=requestAnimationFrame(()=>{previewFrame=0;paintPlan();});
  }

  window.RidgeInput.bind(stage,{activate,preview:hover,camera:moveCamera,flat:p=>field.flat(p,view)});
  for (const b of document.querySelectorAll(".selectors button")) b.onclick=()=>selectSite(b.dataset.site);
  byId("mark-action").onclick=()=>toggleMark();byId("route-action").onclick=()=>toggleRoute();
  byId("undo-action").onclick=()=>change(planner.undo,"已撤销","undo");
  byId("zoom-in").onclick=()=>stepZoom(1.26);byId("zoom-out").onclick=()=>stepZoom(1/1.26);
  function resetView() {
    if (moved) sound.play("step");
    resetCamera();
  }
  byId("reset-view").onclick=resetView;
  function stepCursor(dx,dy,step) {
    const p=screenPoint(land.project(...planner.focus.ground));
    const from={x:Math.max(0,Math.min(view.width,p.x)),y:Math.max(0,Math.min(view.height,p.y))};
    const target={x:from.x+dx*step,y:from.y+dy*step};
    const inset=35;
    const to={x:Math.max(inset,Math.min(view.width-inset,target.x)),y:Math.max(inset,Math.min(view.height-inset,target.y))};
    if (target.x!==to.x || target.y!==to.y) moveCamera(target,to,1);
    let ground=groundAt(to);
    if (!ground && field.contains(from,view) && !field.contains(to,view)) {
      moveCamera(to,from,1);ground=groundAt(from);
    }
    if (ground) change(()=>planner.point(ground),"已移动地图光标",null);
  }
  document.addEventListener("keydown",event=>{
    if (terminal.inert) return;
    if (course.key(event)) return;
    if (event.altKey || event.metaKey) return;
    const k=event.key.toLowerCase();
    if (event.ctrlKey && k!=="z") return;
    if (event.repeat && !k.startsWith("arrow")) return;
    const arrows={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]};
    if (arrows[k] && (stage.contains(event.target) || event.target===document.body)) {
      event.preventDefault();stage.focus({preventScroll:true});
      stepCursor(...arrows[k],event.shiftKey?54:16);return;
    }
    if (k==="escape") close();
    else if (k==="1" || k==="2" || k==="3") selectSite(["station","route","transfer"][Number(k)-1]);
    else if (k==="m") toggleMark(true);
    else if (k==="r") toggleRoute(true);
    else if (k==="delete" && planner.focus.node) toggleMark();
    else if ((k==="backspace" || (event.ctrlKey && k==="z")) && planner.canUndo) change(planner.undo,"已撤销","undo");
    else if ((k==="enter" || k===" ") && event.target===stage) {
      if (!planner.focus.node) change(()=>planner.add(),"已增加标记","pin");
    } else if (k==="+" || k==="=") stepZoom(1.26);
    else if (k==="-") stepZoom(1/1.26);
    else if (k==="home") resetView();
    else return;
    event.preventDefault();
  });
  syncControls();resize();
  new ResizeObserver(resize).observe(terminal);
  motion.addEventListener("change",resize);
  return {surface:field, cancelHold:course.cancelHold,
    siteGrid:planner.siteGround.station};
}};
