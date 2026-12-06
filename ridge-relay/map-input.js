/* Pointer gestures use the same viewport transform as the relief, ink and map buttons. */
(() => {
  "use strict";
  function bind(stage, input) {
    const pointers = new Map();
    let drag = false, suppressClick = false;
    const midpoint = (a,b) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    function pos(event) {
      const rect=stage.getBoundingClientRect();
      return input.flat({x:event.clientX-rect.left,y:event.clientY-rect.top});
    }
    stage.addEventListener("pointerdown",event => {
      if (event.button!==0) return;
      const p=pos(event);
      if (!pointers.size) { drag=false; suppressClick=false; }
      pointers.set(event.pointerId,{...p,start:p});
      event.target.setPointerCapture(event.pointerId);
      if (!event.target.closest("button")) stage.focus({preventScroll:true});
      if (pointers.size>1) { drag=true; input.preview(null); }
    });
    stage.addEventListener("pointermove",event => {
      const p=pos(event);
      const held=pointers.get(event.pointerId);
      if (!held) {
        if (event.pointerType==="mouse" || event.pointerType==="pen") input.preview(p);
        return;
      }
      const last={x:held.x,y:held.y};
      Object.assign(held,p);
      if (pointers.size===2) {
        const other=Array.from(pointers.values()).find(v=>v!==held);
        const from=midpoint(other,last), to=midpoint(other,p);
        const d0=Math.hypot(other.x-last.x,other.y-last.y);
        const d1=Math.hypot(other.x-p.x,other.y-p.y);
        input.camera(from,to,d0>2 && d1>2 ? d1/d0 : 1);
      } else if (pointers.size===1) {
        if (!drag && Math.hypot(p.x-held.start.x,p.y-held.start.y)<5) return;
        input.camera(drag?last:held.start,p,1);
      }
      drag=true; stage.classList.add("is-dragging");
    });
    function release(event) {
      if (!pointers.delete(event.pointerId)) return;
      if (drag || event.type==="pointercancel") suppressClick=true;
      if (!pointers.size) { stage.classList.remove("is-dragging"); drag=false; }
    }
    stage.addEventListener("pointerup",release);
    stage.addEventListener("pointercancel",release);
    stage.addEventListener("lostpointercapture",release);
    stage.addEventListener("pointerleave",()=>input.preview(null));
    stage.addEventListener("click",event=>{
      if (suppressClick && event.detail) { suppressClick=false; return; }
      input.activate(pos(event),event.target.closest("button"));
    });
    stage.addEventListener("wheel",event=>{
      event.preventDefault();
      const p=pos(event);
      const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?stage.clientHeight:1);
      input.camera(p,p,Math.exp(-Math.max(-480,Math.min(480,delta))*.0017));
    },{passive:false});
  }
  window.RidgeInput={bind};
})();
