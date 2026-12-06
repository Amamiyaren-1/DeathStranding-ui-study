/* Contact with the apron, handrails and outer lintel. Positions are in metres
   in the Blender camera frame. No part of this pass is drawn over the door. */
(() => {
  "use strict";
  const cellSize=.40, floorZ=.026;
  // Four outside vertices of the six wear plates, and the two top-tube splines.
  const slab=[[-7.16,13.84],[6.97,10.84],[8.29,17.06],[-5.83,20.06]];
  const rails=[
    [[-6.350,14.966],[-5.851,17.313],[-5.419,19.348],[-5.037,19.604],[-3.590,19.297],[-2.416,19.047]],
    [[6.571,12.219],[7.070,14.567],[7.503,16.602],[7.258,16.991],[5.810,17.299],[4.637,17.548]]
  ];
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D apron, puddles, seeds;
    uniform vec2 plate, nativeStep;
    uniform vec4 crop;
    uniform vec3 eye, rightAxis, upAxis, forwardAxis;
    uniform float focal, time;
    vec4 sampleCell(vec2 id) {return texture2D(seeds,(id+.5)/64.);}
    // Gradient of a damped travelling capillary wave. Each neighbouring cell
    // contributes both horizontal components of the water normal at this point.
    vec2 impact(vec2 metres,vec2 id,float pixelSize) {
      vec4 clock=sampleCell(id);
      float period=.89+clock.b*.61, elapsed=time+clock.a*1.37;
      float cycle=floor(elapsed/period),age=elapsed-period*cycle;
      vec4 event=sampleCell(id+cycle*vec2(19.,13.));
      vec2 delta=metres-(id+.07+.86*event.rg)*.40;
      float radius=length(delta), front=age*(.37+.10*event.b);
      float behind=front-radius, wave=.042+.020*event.r;
      if(behind<-.35*wave || behind>2.7*wave || age>.79) return vec2(0.);
      vec2 radial=delta/max(.002,radius);
      float envelope=smoothstep(-.35*wave,.3*wave,behind)*exp(-max(0.,behind)/(wave*.96));
      float amplitude=(.053+.043*event.a)*exp(-age*2.9)*smoothstep(0.,.035,age);
      float footprint=pixelSize*mix(1.,8.,abs(radial.y));
      float filterWeight=1./(1.+1.6*pow(footprint/wave,2.));
      return radial*cos(6.283185*behind/wave)*amplitude*envelope*filterWeight;
    }
    void main() {
      float cover=texture2D(puddles,uv).a;
      if(cover<.004){gl_FragColor=vec4(0.);return;}
      vec2 px=crop.xy+uv*crop.zw;
      vec2 xy=(px-.5*plate)*vec2(1.,-1.)/focal;
      vec3 ray=forwardAxis+rightAxis*xy.x+upAxis*xy.y;
      float distanceM=(.026-eye.z)/min(ray.z,-.0001);
      vec2 metres=eye.xy+distanceM*ray.xy;
      vec2 cell=floor(metres/.40), slope=vec2(0.);
      float pixelSize=distanceM/focal*nativeStep.x;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++)
        slope+=impact(metres,cell+vec2(float(x),float(y)),pixelSize);
      // Short wind-driven capillaries keep quiet patches moving between hits.
      float a=dot(metres,vec2(59.,24.))+time*6.1, b=dot(metres,vec2(31.,-75.))-time*7.4;
      slope+=.0065*vec2(sin(a+sin(.42*b)),sin(b+.55*sin(a)));
      vec2 shift=focal/distanceM*vec2(2.05*slope.x+.20*slope.y,-.58*slope.y);
      vec2 moved=uv+shift/crop.zw;
      float other=texture2D(puddles,moved).a;
      vec3 colour=texture2D(apron,mix(uv,moved,smoothstep(.06,.82,other))).rgb;
      float light=dot(slope,vec2(-.77,.64));
      colour+=vec3(.66,.85,.93)*(.19*max(light,0.)+.055*min(light,0.));
      gl_FragColor=vec4(colour*cover,cover);
    }
  `;

  function create(calibration,mask,plateImage) {
    const camera=window.GrayridgeWeatherCamera, [width,height]=calibration.plate, focal=calibration.focalPx;
    function project(x,y,z) {
      x-=camera.eye[0];y-=camera.eye[1];z-=camera.eye[2];
      const dot=v=>x*v[0]+y*v[1]+z*v[2];
      const k=focal/dot(camera.forward);
      return [width*.5+k*dot(camera.right),height*.5-k*dot(camera.up),k];
    }
    function rect(low,high) {
      const points=slab.flatMap(([x,y])=>[project(x,y,low),project(x,y,high)]);
      const X=points.map(p=>p[0]), Y=points.map(p=>p[1]);
      const left=Math.max(0,Math.floor(Math.min(...X))-8),top=Math.max(0,Math.floor(Math.min(...Y))-8);
      return {left,top,w:Math.min(width,Math.ceil(Math.max(...X))+8)-left,h:Math.min(height,Math.ceil(Math.max(...Y))+8)-top};
    }
    function position(canvas,bounds) {
      const {left,top,w,h}=bounds;
      Object.assign(canvas.style,{left:100*left/width+"%",top:100*top/height+"%",right:"auto",bottom:"auto",
        width:100*w/width+"%",height:100*h/height+"%"});
    }
    let randomState=17431;
    function random() {randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;return randomState/4294967296;}
    const noise=Uint8Array.from({length:64*64*4},()=>Math.floor(random()*256));
    const sample=(x,y)=>4*((x&63)+64*(y&63));
    let water=null;
    if(mask){
      let pass;
      try{
        pass=window.GrayridgeBayWeather.program(fragment,e=>{
          e.preventDefault(); pass.canvas.hidden=true; water=null;
        });
        const bounds=rect(floorZ-.002,floorZ+.002);
        const {gl,uniform,canvas}=pass, {left,top,w,h}=bounds;
        const crop=document.createElement("canvas");
        crop.width=Math.min(w,gl.getParameter(gl.MAX_TEXTURE_SIZE));crop.height=h;
        const g=crop.getContext("2d");
        for(const [name,image] of [["apron",plateImage],["puddles",mask]]){
          g.clearRect(0,0,crop.width,h);g.drawImage(image,left,top,w,h,0,0,crop.width,h);
          pass.texture(name,crop);
        }
        pass.texture("seeds",{width:64,height:64,pixels:noise},true);
        gl.uniform2f(uniform.plate,width,height);gl.uniform4f(uniform.crop,left,top,w,h);
        gl.uniform1f(uniform.focal,focal);gl.uniform3fv(uniform.eye,camera.eye);
        gl.uniform3fv(uniform.rightAxis,camera.right);gl.uniform3fv(uniform.upAxis,camera.up);
        gl.uniform3fv(uniform.forwardAxis,camera.forward);
        canvas.className="timefall-water";position(canvas,bounds);
        water={canvas,bounds,draw(t){
          if(gl.isContextLost())return;
          gl.uniform1f(uniform.time,t);pass.draw();
        },resize(k){
          pass.resize(Math.max(2,Math.round(w*k)),Math.max(2,Math.round(h*k)));
          gl.uniform2f(uniform.nativeStep,w/canvas.width,h/canvas.height);
        }};
      }catch(error){
        pass?.dispose();
        console.info("Using the Cycles water reflection:",error.message);
      }
    }

    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    const bounds=rect(-.01,1.38);
    canvas.className="timefall-impacts";position(canvas,bounds);
    const cells=[];
    function inSlab(x,y) {
      return slab.every(([ax,ay],i)=>{
        const [bx,by]=slab[(i+1)%slab.length];
        return (bx-ax)*(y-ay)-(by-ay)*(x-ax)>.03;
      });
    }
    for(let y=26;y<=51;y++)for(let x=-19;x<=21;x++){
      const i=sample(x,y);
      cells.push({x,y,period:.89+noise[i+2]/255*.61,phase:noise[i+3]/255*1.37});
    }
    const handrail=[];
    for(const line of rails){
      for(let n=1;n<line.length;n++){
        const [ax,ay]=line[n-1],[bx,by]=line[n];
        const count=Math.ceil(7*Math.hypot(bx-ax,by-ay));
        for(let i=0;i<count;i++){
          const s=(i+random())/count;
          handrail.push({x:ax+(bx-ax)*s,y:ay+(by-ay)*s,period:.51+.93*random(),phase:random()*2,aim:random()*6.283});
        }
      }
    }
    const groundLife=.120, railLife=.100, splashScale=.30;
    const turn=2*Math.PI;
    // The eave drip schedule follows this seeded stream. Keep 54 droplets
    // with three samples each so the outlets retain their original timing.
    const beadShapes=[[1,.47],[.47,.32],[.15,.24]];
    const fans=Array.from({length:18},()=>beadShapes.map(([height,opacity],index)=>({
      angle:index*turn/3+(random()-.5)*.32,
      reach:.93+.14*random(),
      lift:height*(.96+.08*random()), opacity
    })));
    function splash(x,y,z,t,aim,energy) {
      const small=energy<=.32;
      const reach=splashScale*(small ? .079 : .143);
      const lift=splashScale*(small ? .047+.06*energy : .197+.02*energy);
      const fan=fans[Math.floor(aim/turn*fans.length)];
      const arc=4*t*(1-t);
      const visibility=(.94+.06*energy)*(1-t*t);
      for(const bead of fan){
        const angle=aim+bead.angle, spread=t*reach*bead.reach;
        const [px,py,scale]=project(x+spread*Math.cos(angle),y+spread*Math.sin(angle),z+arc*lift*bead.lift);
        const radius=splashScale*.0123*scale*bead.reach;
        ctx.globalAlpha=bead.opacity*visibility;
        ctx.beginPath();
        ctx.ellipse(px,py,radius,radius*(1.12-.22*t),0,0,turn);
        ctx.fill();
      }
    }
    function impacts(time){
      const {left,top,w,h}=bounds,sx=canvas.width/w,sy=canvas.height/h;
      ctx.setTransform(sx,0,0,sy,-left*sx,-top*sy);ctx.clearRect(left,top,w,h);
      ctx.fillStyle="rgb(178,192,196)";
      for(const c of cells){
        const t=time+c.phase,cycle=Math.floor(t/c.period),age=t-cycle*c.period;
        if(age>=groundLife)continue;
        const i=sample(c.x+cycle*19,c.y+cycle*13);
        const x=(c.x+.07+.86*noise[i]/255)*cellSize,y=(c.y+.07+.86*noise[i+1]/255)*cellSize;
        if(!inSlab(x,y))continue;
        const e=noise[i+3]/255;
        splash(x,y,floorZ,age/groundLife,e*6.283,e);
      }
      for(const r of handrail){
        const age=(time+r.phase)%r.period;
        if(age<railLife)splash(r.x,r.y,1.104,age/railLife,r.aim,.85);
      }
      ctx.globalAlpha=1;
    }
    const spray={canvas,bounds,draw:impacts,resize(k){
      canvas.width=Math.max(2,Math.round(bounds.w*k));canvas.height=Math.max(2,Math.round(bounds.h*k));
    }};
    // Outer lip on the far side of the header; individual joins shed a short
    // run of drops and then go dry. Gravity sets the speed and streak length.
    const outlets=[-4.2,-2.06,-.82,1.83,3.46].map(x=>({x,period:1.75+2.4*random(),phase:4*random()}));
    function drips(g,time,cameraX,cameraY){
      g.save();g.strokeStyle="rgba(177,192,197,.49)";g.lineWidth=1.22;g.lineCap="round";g.beginPath();
      for(const e of outlets){
        const local=(time+e.phase)%e.period;
        for(let j=0;j<3;j++){
          const age=local-j*.125;
          if(age<=0 || age>1.03) continue;
          const y=11.23-.212*e.x+.22,x=e.x+.12*age*age+j*.009;
          const z=5.20-4.905*age*age;
          const tip=project(x,y,z),tail=project(x-.002,y,z+.008+.076*age);
          const relativePx=tip[2]-focal/15;
          const dx=-cameraX*relativePx,dy=cameraY*relativePx;
          g.moveTo(tip[0]+dx,tip[1]+dy);g.lineTo(tail[0]+dx,tail[1]+dy);
        }
      }
      g.stroke();g.restore();
    }
    return {water,spray,drips};
  }
  window.GrayridgeRainSurface={create};
})();
