/* Three ranges of outdoor rain, occluded by the registered deck and door. */
(() => {
  "use strict";
  const revision=new URL(document.currentScript.src).search;
  function readSkylight(image, levels) {
    const c=document.createElement("canvas");
    c.width=levels.length;c.height=8;
    const g=c.getContext("2d",{willReadFrequently:true});
    g.imageSmoothingQuality="high";
    g.drawImage(image,0,image.naturalHeight*.13,image.naturalWidth,image.naturalHeight*.295,0,0,c.width,c.height);
    try{
      const rgba=g.getImageData(0,0,c.width,c.height).data;
      for(let x=0;x<c.width;x++){
        let light=0;
        for(let y=0;y<c.height;y++){
          const i=4*(y*c.width+x);
          light+=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];
        }
        levels[x]=Math.max(.12,Math.min(1,(light/c.height-58)/76));
      }
    }catch{ /* Local-file previews can display a plate but forbid pixel reads. */ }
  }
  function rainField(calibration, options, skylight) {
    const {near,far,count,width,contrast}=options;
    const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
    const [pw,ph]=calibration.plate, focal=calibration.focalPx;
    const camera=window.GrayridgeWeatherCamera, eye=camera.eye[2];
    const horizon=.5+focal*camera.forward[2]/(ph*camera.up[2]);
    let seed=options.seed;
    function random() {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    const drops=Array.from({length:count},()=>{
      const depth=near+(far-near)*random(), px=focal/depth;
      const x=random(), top=eye+horizon*ph/px+.35;
      return {x,phase:random(),px,top,fall:9.4+4.1*random(),wind:3.15+1.65*random(),
        shutter:.0065+.006*random(),shade:random(),wave:x*5.9+depth*.018};
    });
    function draw(time) {
      const w=canvas.width,h=canvas.height, sw=w/pw,sh=h/ph;
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
      const paths=Array.from({length:5},()=>new Path2D());
      const tails=Array.from({length:5},()=>new Path2D());
      ctx.lineCap="butt";
      for(const d of drops){
        const wave=.79*time+d.wave;
        const gust=Math.sin(wave)+.42*Math.sin(time*.37+d.wave*.60);
        // Integrate the gust for position and use its derivative for the slant.
        const wind=d.wind+gust;
        const advect=d.wind*time-Math.cos(wave)/.79-.42*Math.cos(time*.37+d.wave*.60)/.37;
        let u=d.x+advect*d.px/pw;
        u-=Math.floor(u);
        const dropHeight=d.top*(1-(d.phase+time*d.fall/d.top)%1);
        const v=horizon+(eye-dropHeight)*d.px/ph;
        if(v<.004 || v>.73) continue;
        const x=w*u,y=h*v;
        const sample=u*(skylight.length-1),left=Math.floor(sample);
        const light=skylight[left]+(skylight[Math.min(left+1,skylight.length-1)]-skylight[left])*(sample-left);
        const band=d.shade<.34 && v<.43 ? 0 : 1+Math.min(3,Math.floor((.68*d.shade+.36*light)*4));
        const path=paths[band];
        const dx=wind*d.shutter*d.px*sw,dy=d.fall*d.shutter*d.px*sh;
        path.moveTo(x,y);
        path.lineTo(x-.56*dx,y-.56*dy);
        tails[band].moveTo(x-.56*dx,y-.56*dy);
        tails[band].lineTo(x-dx,y-dy);
      }
      const tones=["25,33,40","103,124,132","132,153,164","160,180,189","197,211,214"];
      const alpha=[.35,.21,.29,.37,.46];
      for(let i=0;i<paths.length;i++){
        const stroke=width*w/1500*(.85+.07*i);
        ctx.lineWidth=stroke*.66;ctx.strokeStyle=`rgba(${tones[i]},${alpha[i]*contrast*.55})`;
        ctx.stroke(tails[i]);
        ctx.strokeStyle=`rgba(${tones[i]},${alpha[i]*contrast})`;ctx.lineWidth=stroke;
        ctx.stroke(paths[i]);
      }
    }
    return {canvas,draw,options};
  }

  function create(stack, calibration) {
    const [pw,ph]=calibration.plate, reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const layers=[], items=[], scratch=document.createElement("canvas");
    const skylight=new Float32Array(32).fill(.55);
    const far=rainField(calibration,{near:75,far:265,count:7200,width:.37,contrast:.54,limit:1690,seed:116},skylight);
    const middle=rainField(calibration,{near:23,far:74,count:6900,width:.40,contrast:.95,limit:2560,seed:527},skylight);
    const near=rainField(calibration,{near:11.5,far:23,count:2350,width:.46,contrast:1.12,limit:3584,seed:983},skylight);
    const fields=[far,middle,near];
    const bt=window.GrayridgeBTField?.create(calibration);
    far.canvas.className="timefall-rain-far";middle.canvas.className="timefall-rain-middle";near.canvas.className="timefall-rain-near";
    const stillFog=new Image();
    let air, surface, ready=false, pending, light=0, rain=0, x=0, y=0, scale=1, width=1,height=1;
    let frame=0,last=null,travel=0,lastDraw=-1;
    function place() {
      for(const item of items){
        item.dx=-x*item.px; item.dy=y*item.px;
        const move=item.dx || item.dy ? `translate(${item.dx*scale}px,${item.dy*scale}px)` : "none";
        item.image.style.transform=move;
        if(item.weather) item.weather.element.style.transform=move;
      }
      stillFog.hidden=!stillFog.naturalWidth || Boolean(layers[1]?.weather);
    }
    function add(image,metres,precipitation=false,bounds=null){
      const item={image,px:metres?calibration.focalPx/metres:0,dx:0,dy:0,precipitation,bounds};
      items.push(item);stack.append(image);return item;
    }
    function drawRain() {
      for(const field of fields)field.draw(travel);
      surface?.water?.draw(travel);surface?.spray.draw(travel);
      if(surface){
        const g=near.canvas.getContext("2d");
        g.setTransform(near.canvas.width/pw,0,0,near.canvas.height/ph,0,0);
        surface.drips(g,travel,x,y);
      }
    }
    function tick(time){
      frame=0;
      if(document.hidden || reduced.matches || rain<=0 || light<=0){last=null;return;}
      if(last!==null) travel+=(time-last)/1000;
      last=time;
      if(time-lastDraw>=1000/31){drawRain();lastDraw=time;}
      frame=requestAnimationFrame(tick);
    }
    function sync(){
      if(!ready) return;
      air?.prepare(); air?.sync();
      if(!frame && rain>0 && light>0 && !document.hidden && !reduced.matches) frame=requestAnimationFrame(tick);
      if(document.hidden || reduced.matches || rain===0 || light===0){
        cancelAnimationFrame(frame);frame=0;last=null;
      }
    }
    function resize(w,h){
      width=w;height=h;
      if(!ready || w<=0 || h<=0)return;
      for(const {canvas,options} of fields){
        const ratio=Math.min(devicePixelRatio||1,options.limit/w,pw/w);
        canvas.width=Math.max(2,Math.round(w*ratio));canvas.height=Math.max(2,Math.round(h*ratio));
      }
      if(surface){
        const k=Math.min((devicePixelRatio||1)*w/pw,1);
        surface.water?.resize(k);surface.spray.resize(k);
      }
      bt?.resize(Math.min((devicePixelRatio||1)*w/pw,1));
      drawRain(); air?.resize(w,h);
    }
    async function load(){
      const dir="scene/bay-layers/";
      const files=["sky.png","mountains.png","platform.png","doorway.png"];
      const pictures=await Promise.all(files.map(async file=>{
        const im=new Image();im.alt="";im.draggable=false;
        im.src=dir+"timefall/"+file+revision;
        await im.decode();
        if(im.naturalWidth!==pw || im.naturalHeight!==ph) throw Error(file+" camera registration");
        return im;
      }));
      const mask=new Image();mask.src=dir+"timefall/puddles.png"+revision;
      stillFog.alt="";stillFog.src=dir+"timefall/valley-still.png"+revision;
      await Promise.all([stillFog.decode().catch(()=>{}),mask.decode().catch(()=>{})]);
      const registered=mask.naturalWidth===pw && mask.naturalHeight===ph;
      readSkylight(pictures[0],skylight);
      surface=window.GrayridgeRainSurface?.create(calibration,registered?mask:null,pictures[2]);
      layers.push(add(pictures[0],null),add(pictures[1],calibration.layers[1].metres));
      add(stillFog,calibration.layers[1].metres);
      add(far.canvas,128,true);add(middle.canvas,41,true);
      layers.push(add(pictures[2],calibration.layers[2].metres));
      if(surface?.water) add(surface.water.canvas,calibration.layers[2].metres,true,surface.water.bounds);
      if(bt) add(bt.platform.canvas,calibration.layers[2].metres,false,bt.platform.bounds);
      if(surface) add(surface.spray.canvas,calibration.layers[2].metres,true,surface.spray.bounds);
      add(near.canvas,15,true);
      pictures[3].className="timefall-door";
      layers.push(add(pictures[3],calibration.layers[3].metres));
      if(bt) add(bt.cabin.canvas,calibration.layers[3].metres,false,bt.cabin.bounds);
      air=window.GrayridgeBayWeather?.create(layers,calibration,place,()=>light>0);
      ready=true; place(); resize(width,height);
      air?.prepare(true);
      sync();
    }
    function prepare(){
      if(!pending) pending=load().catch(err=>{pending=null;throw err;});
      return pending;
    }
    function set(amount,streaks){
      const wasLit=light>0, wasRaining=rain>0;
      light=amount;rain=streaks;
      stack.hidden=!ready || light===0;stack.style.opacity=light;
      for(const item of items)if(item.precipitation)item.image.style.opacity=rain;
      if(wasLit!==(light>0) || wasRaining!==(rain>0)) sync();
    }
    function copyPatch(context,left,top,size,padX,padY){
      if(!ready || light===0) return;
      const blend=light<1;
      const {width:w,height:h}=context.canvas;
      let ctx=context;
      if(blend){
        if(scratch.width!==w || scratch.height!==h){scratch.width=w;scratch.height=h;}
        ctx=scratch.getContext("2d");ctx.clearRect(0,0,w,h);
      }
      ctx.save();
      for(const item of items){
        for(const src of item.weather?.sources || [item.image]){
          if(src.hidden || (src===stillFog && !stillFog.naturalWidth)) continue;
          const crop=item.bounds;
          const sx=(src.naturalWidth||src.width)/(crop?.w || pw),sy=(src.naturalHeight||src.height)/(crop?.h || ph);
          if(!sx || !sy) continue;
          ctx.globalAlpha=item.precipitation ? rain : 1;
          ctx.drawImage(src,(left+padX-item.dx-(crop?.left || 0))*sx,
            (top+padY-item.dy-(crop?.top || 0))*sy,size*sx,size*sy,0,0,w,h);
        }
      }
      ctx.restore();
      if(blend){context.save();context.globalAlpha=light;context.drawImage(scratch,0,0);context.restore();}
    }
    reduced.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    return {prepare,set,resize,copyPatch,bt,get opacity(){return ready ? light : 0;},
      pose(cx,cy,s){x=cx;y=cy;scale=s;if(ready)place();}};
  }
  window.GrayridgeTimefallView={create};
})();
