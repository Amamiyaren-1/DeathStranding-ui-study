(() => {
  "use strict";
  const stage=document.querySelector("#stage"), overlay=document.querySelector("#overlay");
  const ctx=overlay.getContext("2d"),main=document.querySelector("main"),surface=document.querySelector(".surface");
  const district=document.querySelector("#district"),plan=document.querySelector("#plan"),volume=document.querySelector("#volume"),cut=document.querySelector("#cut");
  const siteFocus=document.querySelector("#site-focus"),scale=document.querySelector("#scale"),scaleValue=document.querySelector("#scale-value");
  const hint=document.querySelector("#hint"),status=document.querySelector("#state-label");
  const reduce=matchMedia("(prefers-reduced-motion: reduce)"),proof=new URLSearchParams(location.search).has("proof");
  const mesh=StationMesh(),render=createStationRenderer(stage,mesh),{shot,project,modeAt,timeline,station}=StationView;
  const {districtHold,planHold,end:finished}=timeline;
  const modeNames={intro:"线路寻址",district:"城区线路",zoom:"站区定位",plan:"车站平面",build:"构建站体",volume:"立体剖视"};
  let time=0,yaw=0,pitch=0,magnify=1,roof=1,roofTarget=1,previousMode="",raf=0,last=0,target=0,velocity=1;
  const fingers=new Map(),wide=document.querySelector("#wide");
  let inspect=0,inspectTarget=0,focusPoint=null,downAt=null,currentCamera;
  let viewWidth=0,viewHeight=0;
  function syncMapControls(mode,camera){
    const k=Math.min(viewWidth/1200,viewHeight/675);
    const selectable=mode==="district"&&time>=3.28;
    if(!selectable&&document.activeElement===siteFocus)surface.focus({preventScroll:true});
    siteFocus.hidden=!selectable;
    if(selectable){
      const [x,y]=project(station,camera);
      siteFocus.style.left=(viewWidth/2+(x-600)*k)+"px";
      siteFocus.style.top=(viewHeight/2+(y-337.5)*k)+"px";
    }
    scale.hidden=!["district","zoom","plan"].includes(mode);
    if(scale.hidden||!k)return;
    // The map is orthographic throughout the approach. A metre across the screen
    // covers exactly camera.scale logical pixels, despite the district map's tilt.
    const pixelsPerMetre=camera.scale*k;
    const capacity=(viewWidth<500?64:94)/pixelsPerMetre;
    const power=10**Math.floor(Math.log10(capacity)),unit=capacity/power;
    const metres=(unit>=5?5:unit>=2?2:1)*power;
    scale.style.width=(metres*pixelsPerMetre)+"px";
    const caption=metres+" m";
    if(scaleValue.textContent!==caption)scaleValue.textContent=caption;
  }
  function pointInPolygon(x,y,ps){
    let inside=false;
    for(let i=0,j=ps.length-1;i<ps.length;j=i++){
      const a=ps[i],b=ps[j];
      if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  }
  function pickPart(e){
    const b=surface.getBoundingClientRect(),k=Math.min(b.width/1200,b.height/675);
    const x=(e.clientX-b.left-b.width/2)/k+600,y=(e.clientY-b.top-b.height/2)/k+337.5;
    let chosen=null,depth=-Infinity;
    for(const poly of mesh.polygons){
      if(poly.group===3&&roof<.1)continue;
      const screen=poly.ps.map(p=>project(p,currentCamera));
      if(!pointInPolygon(x,y,screen))continue;
      const z=screen.reduce((s,p)=>s+p[2],0)/screen.length;
      if(z>depth){depth=z;chosen=poly;}
    }
    if(!chosen)return;
    focusPoint=[0,1,2].map(i=>chosen.ps.reduce((n,p)=>n+p[i],0)/chosen.ps.length);
    inspectTarget=1;play(finished);
  }
  function draw(){
    const w=stage.width,h=stage.height;if(!w||!h)return;
    if(target<=planHold&&time<=planHold)resetCamera();
    const s=shot(time,yaw,pitch,roof,w/h);
    if(w/h<1.0){s.camera.yaw+=s.aim*.49;s.camera.pitch+=s.aim*.14;s.camera.scale*=1.08+s.aim*.24;}
    s.camera.scale*=(1+(magnify-1)*s.aim)*(1+1.16*inspect);
    if(focusPoint&&inspect>0){
      const p=project(focusPoint,s.camera);
      s.camera.cx+=(600-p[0])*inspect;s.camera.cy+=(338-p[1])*inspect;
    }
    currentCamera=s.camera;
    render(s);
    const k=Math.min(w/1200,h/675);
    ctx.resetTransform();ctx.clearRect(0,0,w,h);ctx.setTransform(k,0,0,k,(w-1200*k)/2,(h-675*k)/2);
    drawStationOverlay(ctx,s,p=>project(p,s.camera),mesh);
    const mode=modeAt(time);
    syncMapControls(mode,s.camera);
    if(mode!==previousMode){
      previousMode=mode;main.dataset.mode=mode;
      status.textContent=modeNames[mode];
      document.getElementById("sr").textContent=status.textContent;
      hint.textContent=mode==="volume"?"拖动旋看　·　点选近看":mode==="district"?"点选车站":"";
      district.setAttribute("aria-pressed",String(mode==="district"));
      plan.setAttribute("aria-pressed",String(mode==="plan"));volume.setAttribute("aria-pressed",String(mode==="volume"||mode==="build"));
      cut.disabled=mode!=="volume";
    }
    wide.hidden=inspectTarget===0||mode!=="volume";

    const opened=String(roofTarget===0);
    if(cut.getAttribute("aria-pressed")!==opened){
      cut.setAttribute("aria-pressed",opened);cut.textContent=roofTarget===0?"复原拱顶":"剖开拱顶";
    }
  }
  function resize(){
    const b=stage.getBoundingClientRect(),density=Math.min(devicePixelRatio||1,2,1900/Math.max(1,b.width));
    viewWidth=b.width;viewHeight=b.height;
    const w=Math.max(2,Math.round(b.width*density)),h=Math.max(2,Math.round(b.height*density));
    if(stage.width!==w||stage.height!==h){stage.width=overlay.width=w;stage.height=overlay.height=h;}
    draw();
  }
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}
  function frame(now){
    const dt=last===0?0:Math.max(0,(now-last)/1000);last=now;
    time+=Math.sign(target-time)*Math.min(Math.abs(target-time),dt*velocity);
    roof+=Math.sign(roofTarget-roof)*Math.min(Math.abs(roof-roofTarget),dt*1.85);
    inspect+=Math.sign(inspectTarget-inspect)*Math.min(Math.abs(inspectTarget-inspect),dt*2.0);
    draw();
    if(time!==target||Math.abs(roof-roofTarget)>.00001||Math.abs(inspectTarget-inspect)>.00001)raf=requestAnimationFrame(frame);
    else stop();
  }
  function play(end,rate=1){
    target=end;velocity=rate;
    if(reduce.matches){stop();time=target;roof=roofTarget;inspect=inspectTarget;draw();return;}
    if(!raf){last=performance.now();raf=requestAnimationFrame(frame);}draw();
  }
  function resetCamera(){yaw=pitch=inspect=inspectTarget=0;magnify=1;focusPoint=null;}
  function returnToMap(at){
    // Let the current orbit settle as the projection returns to plan. Snapping
    // the orbit to zero here would cut away from a rotated or enlarged carriage.
    inspectTarget=0;roofTarget=1;
    play(at,time>at?2:1);
  }
  function selectSite(){
    if(siteFocus.hidden)return;
    play(planHold);
  }
  district.addEventListener("click",()=>returnToMap(districtHold));
  plan.addEventListener("click",()=>returnToMap(planHold));
  volume.addEventListener("click",()=>{inspectTarget=0;play(finished);});
  siteFocus.addEventListener("click",selectSite);
  wide.addEventListener("click",()=>{inspectTarget=0;play(finished);surface.focus({preventScroll:true});});
  cut.addEventListener("click",()=>{roofTarget=1-roofTarget;play(finished);});
  document.getElementById("replay").addEventListener("click",()=>{
    stop();resetCamera();roofTarget=roof=1;time=0;play(finished);
  });
  const canInspect=()=>main.dataset.mode==="volume";
  const within=(x,a,b)=>Math.max(a,Math.min(b,x));
  function zoom(f){magnify=within(magnify*f,.78,1.73);}
  function turn(dx,dy){yaw=within(yaw+dx,-.98,1.27);pitch=within(pitch+dy,-.22,.48);}
  function span(){const [a,b]=[...fingers.values()];return Math.hypot(b[0]-a[0],b[1]-a[1]);}
  surface.addEventListener("pointerdown",e=>{
    if(!canInspect()||e.button!==0)return;
    downAt=fingers.size===0?[e.clientX,e.clientY]:null;fingers.set(e.pointerId,[e.clientX,e.clientY]);surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener("pointermove",e=>{
    if(!fingers.has(e.pointerId))return;
    if(downAt&&Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1])>=4)downAt=null;
    const prev=fingers.get(e.pointerId),before=fingers.size===2?span():0;
    fingers.set(e.pointerId,[e.clientX,e.clientY]);
    if(before>2)zoom(span()/before);
    else if(fingers.size===1)turn((e.clientX-prev[0])*.006,(e.clientY-prev[1])*.004);
    draw();
  });
  surface.addEventListener("pointerup",e=>{
    if(fingers.has(e.pointerId)&&downAt && !inspectTarget)pickPart(e);
    downAt=null;
  });
  surface.addEventListener("lostpointercapture",e=>fingers.delete(e.pointerId));
  surface.addEventListener("touchmove",e=>{if(canInspect()&&e.cancelable)e.preventDefault();},{passive:false});
  surface.addEventListener("wheel",e=>{if(canInspect()){e.preventDefault();zoom(Math.exp(-e.deltaY*.0012));draw();}},{passive:false});
  surface.addEventListener("dblclick",()=>{resetCamera();draw();});
  surface.addEventListener("keydown",e=>{
    if(e.key==="Enter"&&modeAt(time)==="district"){e.preventDefault();selectSite();return;}
    if(!canInspect())return;
    switch(e.key){
      case "ArrowLeft":turn(-.12,0);break;case "ArrowRight":turn(.12,0);break;
      case "ArrowUp":turn(0,.08);break;case "ArrowDown":turn(0,-.08);break;
      case "+":case "=":zoom(1.12);break;case "-":zoom(1/1.12);break;
      case "Home":case "Escape":resetCamera();break;
      case "Enter":if(!inspectTarget){focusPoint=[-18.4,2.5,5.8];inspectTarget=1;}else inspectTarget=0;play(finished);break;
      default:return;
    }
    e.preventDefault();draw();
  });
  reduce.addEventListener("change",()=>{if(reduce.matches){stop();time=target;roof=roofTarget;inspect=inspectTarget;draw();}});
  window.Metro={ready:Promise.resolve(),duration:finished,seek(value){
    stop();resetCamera();roof=roofTarget=1;target=time=within(value,0,finished);draw();
  }};
  resize();new ResizeObserver(resize).observe(main);
  if(!proof)play(finished);
})();
