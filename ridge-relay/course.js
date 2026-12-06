/* The ship and the highlighted berth have separate positions until departure is confirmed. */
(() => {
  "use strict";
  const art=window.RidgeCourseArt;
  const docks=art.berths;
  const $=id=>document.getElementById(id);
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const ramp=(v,from,to)=>clamp((v-from)/(to-from),0,1);
  const holdMs=450;

  function create(host) {
    const hud=$("hud"), stage=$("map-overlay"), panel=$("course-readout"), entry=$("course-entry");
    const layer=$("berths"), manifest=$("ship-manifest"), modal=$("sailing-confirm");
    const actions=$("embark"), exit=$("course-exit"), reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const normalControls=[...stage.querySelectorAll(".hotspot"),$("custom-marks"),$("readout"),document.querySelector(".selectors")];
    const ordinaryHud=[...hud.children].filter(el=>el!==modal && el.id!=="announcement");
    let active=false, moored=docks[0], target=moored, pending=null;
    let savedCamera, returnFocus, hold=null, holdTimer=0, suppressUntilUp=false;
    let openedAt=null, from=0, mix=0, selectedAt=null, dockPoints=[], lastView, displayDpr=0;
    let previousFrame="", touchId=null, discardReleaseClick=false;

    const buttons=docks.map(dock=>{
      const b=document.createElement("button");b.type="button";b.className="berth";
      b.dataset.berth=dock.id;
      const c=document.createElement("canvas");c.setAttribute("aria-hidden","true");
      const label=document.createElement("span");b.append(c,label);layer.append(b);
      return b;
    });
    const materialCanvases=art.materials.map(([name,count])=>{
      const item=document.createElement("div"),term=document.createElement("dt"),qty=document.createElement("dd");
      const icon=document.createElement("canvas");icon.setAttribute("aria-hidden","true");
      const label=document.createElement("span");label.textContent=name;label.className="sr-only";
      item.title=name;term.append(icon,label);qty.textContent=count;item.append(term,qty);$("ship-materials").append(item);
      return icon;
    });
    function drawArt() {
      art.emblem($("ship-seal"));materialCanvases.forEach((c,i)=>art.material(c,i));
      buttons.forEach((b,i)=>art.marker(b.firstChild,docks[i]===moored,active && docks[i]===target));
      displayDpr=devicePixelRatio;
    }
    function sync() {
      hud.dataset.course=active ? "chart" : "map";
      stage.setAttribute("aria-label",active?"灰脊航线泊位图":"灰脊区域地形图");
      stage.setAttribute("aria-describedby",active?"course-help":"map-help");
      hud.dataset.moored=moored.id;panel.dataset.target=target.id;
      entry.hidden=active;exit.hidden=!active;
      $("map-title").textContent=active?"设置航线":"灰脊中继区";
      $("map-context").textContent=active?"灰脊中继区":"山地配送终端";
      $("berth-legend").hidden=!active;
      if (active) panel.hidden=false;
      const aboard=target===moored;
      if (active || panel.hidden) {
        $("course-name").textContent=aboard?"DHV 麦哲伦号":target.name+" · 麦哲伦号泊位";
        $("moored-at").textContent=moored.name;
        manifest.hidden=!aboard;actions.hidden=aboard;
      }
      buttons.forEach((b,i)=>{
        const d=docks[i], occupied=d===moored;
        b.dataset.moored=String(occupied);b.setAttribute("aria-pressed",String(active && d===target));
        b.setAttribute("aria-label",d.name+(occupied?"，麦哲伦号当前停靠":"，可选泊位"));
        b.lastChild.textContent=occupied?"麦哲伦号":d.name;
      });
      modal.hidden=!pending;
      for (const el of ordinaryHud) el.inert=!!pending;
      for (const el of normalControls) el.inert=active;
      layer.inert=!active || !!pending;panel.inert=!active || !!pending;
      drawArt();
      if (lastView) layout(lastView);
    }
    function announce(s) { $("announcement").textContent=s; }
    function stopHold(completed=false) {
      if (hold && !completed) host.sound.stop("hold");
      clearTimeout(holdTimer);holdTimer=0;hold=null;touchId=null;
      entry.style.setProperty("--held",0);
    }
    function open() {
      if (active) return;
      discardReleaseClick=hold?.source==="pointer";
      hud.classList.toggle("chart-pointer",discardReleaseClick);
      stopHold(true);savedCamera=host.capture();target=moored;pending=null;
      active=true;from=mix;openedAt=performance.now();selectedAt=null;
      host.sound.play("chartOpen");
      host.clearPreview();sync();host.frameBerths();host.reveal(target.ground);
      stage.focus({preventScroll:true});
      announce("设置航线，麦哲伦号当前停靠"+target.name+"。左右键选择目的地。");
      host.redraw();
    }
    function beginHold(source) {
      if (active || hold) return;
      returnFocus=document.activeElement;hold={source,start:performance.now()};
      holdTimer=setTimeout(open,holdMs);
      host.sound.startHold(holdMs);host.redraw();
    }
    function leave(committed) {
      if (!active) return;
      active=false;pending=null;from=mix;openedAt=performance.now();selectedAt=null;
      host.sound.play(committed?"sail":"back");
      sync();
      if (committed) host.reveal(moored.ground,true);
      else host.restore(savedCamera);
      const focus=returnFocus?.isConnected && !returnFocus.closest("[inert],[hidden]") && returnFocus!==document.body ? returnFocus:stage;
      focus.focus({preventScroll:true});
      announce(committed?"麦哲伦号已停靠"+moored.name:"已返回灰脊地图");
      host.redraw();
    }
    function select(dock) {
      if (!active || pending || !dock) return;
      if (target!==dock) {
        target=dock;selectedAt=performance.now();sync();
        host.sound.play("berth",2*host.screen(dock.ground).x/stage.clientWidth-1);
        announce(dock===moored?"麦哲伦号当前停靠"+dock.name:"已预选"+dock.name+"泊位");
      }
      host.reveal(dock.ground);host.redraw();
    }
    function cycle(step) { select(docks[(docks.indexOf(target)+step+docks.length)%docks.length]); }
    function embark() {
      if (!active || pending || target===moored) return;
      pending=target;
      host.sound.play("prompt");
      $("sail-journey").textContent=moored.name+"　→　"+pending.name;
      sync();$("commit-sailing").focus({preventScroll:true});
    }
    function cancelDialog() {
      if (!pending) return;
      pending=null;host.sound.play("back");sync();actions.focus({preventScroll:true});host.redraw();
    }
    $("commit-sailing").onclick=()=>{
      if (!pending) return;
      moored=pending;leave(true);
    };
    $("cancel-sailing").onclick=cancelDialog;
    for (const [id,direction] of [["berth-prev",-1],["berth-next",1]]) {
      $(id).onclick=e=>{cycle(direction);if (e.detail>0) stage.focus({preventScroll:true});};
    }
    actions.onclick=embark;exit.onclick=()=>leave(false);
    entry.addEventListener("pointerdown",e=>{
      if (e.button!==0 || hold) return;
      touchId=e.pointerId;entry.setPointerCapture(e.pointerId);beginHold("pointer");
    });
    entry.addEventListener("pointermove",e=>{
      if (hold?.source!=="pointer" || e.pointerId!==touchId) return;
      const r=entry.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) stopHold();
    });
    for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
      entry.addEventListener(type,e=>{if (hold?.source==="pointer" && e.pointerId===touchId) stopHold();});
    }
    entry.addEventListener("contextmenu",e=>e.preventDefault());
    // A touchscreen can dispatch the long press's final click to the new button
    // under the finger after the entry control has left the layout.
    document.addEventListener("pointerdown",()=>{
      discardReleaseClick=false;
      if (active) hud.classList.add("chart-pointer");
    },true);
    document.addEventListener("click",e=>{
      if (!discardReleaseClick || !e.detail) return;
      discardReleaseClick=false;e.preventDefault();e.stopPropagation();
    },true);
    entry.addEventListener("click",e=>{if (e.detail===0 && !active && !suppressUntilUp) {returnFocus=entry;open();}});
    window.addEventListener("blur",()=>{suppressUntilUp=false;stopHold();});
    document.addEventListener("visibilitychange",()=>{if(document.hidden) stopHold();});
    document.addEventListener("keyup",e=>{
      const k=e.key.toLowerCase();
      if (hold?.source===k) {e.preventDefault();stopHold();}
      if (k===" " || k==="enter" || k==="x") suppressUntilUp=false;
    });
    function key(e) {
      const k=e.key.toLowerCase();
      if (e.altKey || e.metaKey) return false;
      if (!active) {
        if (e.ctrlKey || (k!=="x" && !(e.target===entry && (k===" " || k==="enter")))) return false;
        e.preventDefault();if (!e.repeat) {suppressUntilUp=true;beginHold(k);}return true;
      }
      hud.classList.remove("chart-pointer");
      if (pending) {
        if (k==="escape") {e.preventDefault();cancelDialog();}
        if (k==="tab") {
          e.preventDefault();
          (document.activeElement===$("commit-sailing")?$("cancel-sailing"):$("commit-sailing")).focus();
        }
        if (e.repeat && (k===" " || k==="enter")) e.preventDefault();
        return true;
      }
      if (k==="escape") {e.preventDefault();leave(false);return true;}
      if (k==="arrowleft" || k==="arrowright") {
        e.preventDefault();cycle(k==="arrowleft"?-1:1);stage.focus({preventScroll:true});return true;
      }
      if (k==="enter" && (!e.target.closest("button") || e.target.closest(".berth"))) {
        e.preventDefault();if (e.repeat) return true;
        const berth=e.target.closest(".berth");
        if (berth && berth.dataset.berth!==target.id) select(docks.find(d=>d.id===berth.dataset.berth));
        else embark();
        return true;
      }
      if (e.repeat && (k==="enter" || k===" ")) e.preventDefault();
      return !["+","=","-","home"].includes(k);
    }

    function layout(view) {
      lastView=view;
      if (displayDpr!==devicePixelRatio) drawArt();
      dockPoints=docks.map(d=>host.screen(d.ground));
      const w=view.width,h=view.height;
      buttons.forEach((b,i)=>{
        const p=dockPoints[i];b.style.left=p.x+"px";b.style.top=p.y+"px";
        b.hidden=!host.contains(docks[i].ground) || p.x < -18 || p.y < -18 || p.x>w+18 || p.y>h+18;
        b.classList.toggle("label-left",p.x>w-142);
      });
      if (panel.hidden) return;
      // Try both sides and above/below the selected berth. In portrait the sheet
      // can span the viewport, so also try the free space beyond all three pins.
      const a=dockPoints[docks.indexOf(target)];
      const pad=w<740?15:Math.min(w*.035,70);
      const pw=panel.offsetWidth,ph=panel.offsetHeight;
      const minY=Math.max(9,host.localRect(document.querySelector(".title-group")).bottom+9);
      const maxY=Math.max(minY,host.localRect(document.querySelector(".map-footer")).top-ph-7);
      const maxX=Math.max(pad,w-pad-pw);
      const below=Math.max(...dockPoints.map(p=>p.y))+29;
      if (w<=740 && h>w && !manifest.hidden && below>=minY && below<=maxY) {
        panel.style.left=pad+"px";panel.style.top=below+"px";return;
      }
      const ys=[a.y-15,a.y+31,a.y-ph-30,below,Math.min(...dockPoints.map(p=>p.y))-ph-29,maxY,minY];
      let best=null;
      for (const left of [a.x+30,a.x-pw-30,maxX]) for (const top of ys) {
        const x=clamp(left,pad,maxX),y=clamp(top,minY,maxY);
        const covers=(p,margin)=>p.x>x-margin && p.x<x+pw+margin && p.y>y-margin && p.y<y+ph+margin;
        const covered=dockPoints.filter(p=>covers(p,21)).length;
        const cost=covered*2000+(covers(a,22)?3000:0)+Math.abs(y+15-a.y)*1.12+Math.abs(x-(a.x+30))*.72;
        if (!best || cost<best.cost) best={x,y,cost};
      }
      panel.style.left=best.x+"px";panel.style.top=best.y+"px";
    }

    function frame(now) {
      if (hold) entry.style.setProperty("--held",ramp(now,hold.start,hold.start+holdMs).toFixed(3));
      const goal=active?1:0;
      if (openedAt===null || reduced.matches) mix=goal;
      else {
        const direction=active?1:-1;
        mix=clamp(from+direction*(now-openedAt)/(active?250:165),0,1);
      }
      if (mix===goal) openedAt=null;
      const pick=selectedAt===null || reduced.matches?1:ramp(now,selectedAt,selectedAt+130);
      if (pick===1) selectedAt=null;
      const signature=mix+"|"+pick;
      if (signature!==previousFrame) {
        const set=(name,v)=>hud.style.setProperty(name,v.toFixed(4));
        set("--chart-ink",ramp(mix,.04,.45));set("--land-ink",1-ramp(mix,.04,.45));
        set("--land-band",1-ramp(mix,0,.13));set("--land-deck",1-ramp(mix,.43,.52));
        set("--course-actions",ramp(mix,.47,.54));
        set("--course-band",ramp(mix,.61,.73)*(.24+.76*ramp(pick,0,.56)));
        set("--course-stock",ramp(mix,.65,.74)*ramp(pick,0,.63));
        set("--course-seal",ramp(mix,.82,.94)*ramp(pick,.18,1));
        previousFrame=signature;
      }
      if (!active && mix===0 && !panel.hidden) panel.hidden=true;
      return !!hold || openedAt!==null || selectedAt!==null;
    }
    function leader(ctx) {
      if (!active || !dockPoints.length) return;
      const a=dockPoints[docks.indexOf(target)],x=panel.offsetLeft,y=panel.offsetTop;
      if(a.x<0 || a.y<0 || a.x>lastView.width || a.y>lastView.height) return;
      const ex=clamp(a.x,x+3,x+panel.offsetWidth-3),ey=y+15;
      const dir=Math.sign(ey-a.y) || 1, knee=Math.min(18,Math.abs(ey-a.y-9*dir)*.45);
      ctx.save();ctx.globalAlpha=ramp(mix,.43,.70);
      ctx.beginPath();ctx.moveTo(a.x,a.y+10*dir);ctx.lineTo(a.x,ey-knee*dir);
      ctx.lineTo(a.x+Math.sign(ex-a.x)*Math.min(knee,Math.abs(ex-a.x)),ey);ctx.lineTo(ex,ey);
      ctx.lineWidth=2.2;ctx.strokeStyle="rgb(5 19 27 / .73)";ctx.stroke();
      ctx.lineWidth=.9;ctx.strokeStyle="rgb(157 213 242 / .85)";ctx.stroke();ctx.restore();
    }
    sync();
    return {get active(){return active;},get confirming(){return !!pending;},get ink(){return ramp(mix,.04,.45);},
      frame,layout,leader,key,cancelHold:stopHold,choose(id){select(docks.find(d=>d.id===id));}};
  }
  window.RidgeCourse={create};
})();
