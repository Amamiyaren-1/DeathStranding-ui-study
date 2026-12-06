/* Refract just the photographed patch around the click, in the image's cover crop. */
(() => {
  "use strict";
  function create(canvas, photo) {
    const ctx=canvas.getContext("2d"), sample=document.createElement("canvas");
    let unit=1, radius=1, live=false;
    let source=photo;
    if (window.createImageBitmap) {
      photo.decode().then(()=>createImageBitmap(photo)).then(bitmap=>{source=bitmap;}).catch(()=>{});
    }
    function clear() { canvas.hidden=true; live=false; }
    function start(x,y) {
      clear();
      const rect=photo.getBoundingClientRect();
      if (!photo.naturalWidth || rect.width<1 || rect.height<1) return;
      const dpr=Math.min(devicePixelRatio||1,2);
      unit=Math.max(.40,rect.height/1080)*dpr;
      radius=Math.ceil(89*unit);
      const side=2*radius+2;
      sample.width=canvas.width=side; sample.height=canvas.height=side;
      const cssSize=side/dpr, left=x-cssSize/2, top=y-cssSize/2;
      Object.assign(canvas.style,{left:left+"px",top:top+"px",width:cssSize+"px",height:cssSize+"px"});
      const cover=Math.max(rect.width/photo.naturalWidth,rect.height/photo.naturalHeight);
      const width=photo.naturalWidth*cover, height=photo.naturalHeight*cover;
      const position=getComputedStyle(photo).objectPosition.split(" ").map(v=>parseFloat(v)/100);
      const sx=(left-(rect.width-width)*position[0])/cover, sy=(top-(rect.height-height)*position[1])/cover;
      const patch=sample.getContext("2d"), span=cssSize/cover;
      if (!window.RidgeBayView?.copyPatch(patch,sx,sy,span)) {
        patch.drawImage(source,sx,sy,span,span,0,0,side,side);
      }
      live=true; canvas.hidden=false;
    }
    function draw(ms) {
      if (!live) return;
      if (ms>=560) { clear(); return; }
      const t=ms/560, reach=2+66*(1-(1-t)**2.6), band=2.8+2.7*t, lag=3+15*Math.sqrt(t);
      const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
      const strength=smooth(t/.043)*(1-smooth((t-.20)/.80));
      const bell=x=>Math.exp(-x*x), side=canvas.width, center=side/2;
      ctx.clearRect(0,0,side,side);
      // Each annulus reads the undisturbed photograph. No pixel readback is
      // needed, so the same optical displacement also works when opened from disk.
      const step=Math.max(.80,unit*.82);
      for (let r=Math.min(radius,(reach+band*3+6)*unit);r>step;r-=step) {
        const d=(r-step/2)/unit-reach;
        const front=bell(d/band)-.83*bell((d-4.7)/(band*1.12));
        const echo=.41*bell((d+lag)/(band*1.13))-.24*bell((d+lag-4.4)/(band*1.26));
        const shift=5.3*unit*strength*(front+echo);
        if (Math.abs(shift)<.055) continue;
        const k=r/Math.max(.5,r+shift);
        ctx.save(); ctx.beginPath(); ctx.arc(center,center,r+.55,0,2*Math.PI);
        ctx.arc(center,center,Math.max(0,r-step-.40),0,2*Math.PI,true); ctx.clip();
        ctx.drawImage(sample,center*(1-k),center*(1-k),side*k,side*k); ctx.restore();
      }
    }
    return {start,draw,clear};
  }
  window.RidgeBayRipple={create};
})();
