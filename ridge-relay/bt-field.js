/* Coordinates are metres in the locked Blender camera. Each contact was raycast
   against its wear plate or freight hatch; the gap between steps spans the grate. */
(() => {
  "use strict";
  const revision = new URL(document.currentScript.src).search;
  // time, X, Y, finger angle from world +Y (degrees)
  const track = [
    [.12,-1.83,17.65,165], [1.06,-1.21,15.35,191], [2.03,-1.56,13.28,169],
    [2.98,-.95,10.28,185], [3.87,-1.36,7.60,162], [4.79,-.58,5.58,182],
    [5.66,-1.12,5.40,157], [8.58,-.68,6.03,29], [9.47,-.99,7.90,-9],
    [10.34,-.38,10.55,18], [11.24,-.68,13.19,-7], [12.11,.02,15.18,17],
    [12.99,-.25,17.70,-12]
  ];
  const press = .10, dwell = 4.04, erosion = .94;
  const marks = track.map(([at,x,y,angle],i) => {
    const outside = y > 12.6, yaw = angle*Math.PI/180;
    return {at,x,y,z:outside ? .032 : .014,outside,mirror:i%2?-1:1,dx:Math.sin(yaw),dy:Math.cos(yaw),
      width:.475+.025*Math.sin(i*2.4),length:.57+.025*Math.cos(i*1.7),seed:i+1};
  });
  const duration = marks[marks.length-1].at + dwell + erosion;
  const clamp = v => Math.max(0,Math.min(1,v));
  function smooth(v) { const t=clamp(v); return t*t*(3-2*t); }

  let materialPromise;
  function loadMaterial() {
    if (!materialPromise) materialPromise = (async () => {
      if (!window.GrayridgeBTHandPNG) await new Promise((resolve,reject) => {
        const script=document.createElement("script");
        script.src="scene/bt-handprint.js"+revision;
        script.onload=()=>{script.remove();resolve();};
        script.onerror=()=>{script.remove();reject(Error("BT hand material"));};
        document.head.append(script);
      });
      const image=new Image();
      image.src=window.GrayridgeBTHandPNG;
      await image.decode();
      // Filter the palm texture before sampling the most foreshortened prints.
      return [48,96,192,384].map(n=>{
        const canvas=document.createElement("canvas");canvas.width=canvas.height=n;
        const g=canvas.getContext("2d",{willReadFrequently:true});
        g.imageSmoothingQuality="high";g.drawImage(image,0,0,n,n);
        return {n,rgba:g.getImageData(0,0,n,n).data};
      });
    })().catch(err=>{materialPromise=null;throw err;});
    return materialPromise;
  }

  function create(calibration) {
    const [pw,ph]=calibration.plate, focal=calibration.focalPx;
    const {eye,right,up,forward}=window.GrayridgeWeatherCamera;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let textures,scale=.5,lastTime=-1,lastOpacity=1;
    function project(x,y,z) {
      x-=eye[0];y-=eye[1];z-=eye[2];
      const k=focal/(x*forward[0]+y*forward[1]+z*forward[2]);
      return [pw*.5+k*(x*right[0]+y*right[1]+z*right[2]),ph*.5-k*(x*up[0]+y*up[1]+z*up[2]),k];
    }
    function box(points,margin) {
      const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
      const left=Math.max(0,Math.floor(Math.min(...xs)-margin)),top=Math.max(0,Math.floor(Math.min(...ys)-margin));
      return {left,top,w:Math.min(pw,Math.ceil(Math.max(...xs)+margin))-left,
        h:Math.min(ph,Math.ceil(Math.max(...ys)+margin))-top};
    }
    function corners(m) {
      const points=[];
      for(const u of [-.5,.5])for(const v of [-.5,.5])
        points.push(project(m.x+u*m.width*m.dy+v*m.length*m.dx,m.y-u*m.width*m.dx+v*m.length*m.dy,m.z));
      return points;
    }
    function layer(outside) {
      const steps=marks.filter(m=>m.outside===outside);
      const points=steps.flatMap(m=>[...corners(m),project(m.x-.24,m.y,m.z+.30),project(m.x+.24,m.y,m.z+.30)]);
      const bounds=box(points,12),canvas=document.createElement("canvas");
      canvas.className=outside?"bt-platform":"bt-cabin";canvas.hidden=true;
      canvas.width=canvas.height=1;
      Object.assign(canvas.style,{left:100*bounds.left/pw+"%",top:100*bounds.top/ph+"%",
        width:100*bounds.w/pw+"%",height:100*bounds.h/ph+"%",right:"auto",bottom:"auto"});
      return {canvas,bounds,steps,g:canvas.getContext("2d"),tiles:new Map()};
    }
    const platform=layer(true),cabin=layer(false);

    function bake(m) {
      const bounds=box(corners(m),2), canvas=document.createElement("canvas");
      canvas.width=Math.max(2,Math.ceil(bounds.w*scale));canvas.height=Math.max(2,Math.ceil(bounds.h*scale));
      const w=canvas.width,h=canvas.height,g=canvas.getContext("2d"),image=g.createImageData(w,h);
      const coverage=new Uint8Array(w*h),core=new Uint8Array(w*h),arrival=new Uint8Array(w*h);
      const tex=textures[h<10?0:h<22?1:h<45?2:3], n=tex.n, data=tex.rgba;
      // Invert the camera projection for each pixel onto this actual floor plane.
      // Pose translation is subsequently shared with the supporting Blender layer.
      for(let row=0;row<h;row++)for(let col=0;col<w;col++){
        const i=col+row*w, px=(bounds.left+(col+.5)*bounds.w/w-pw*.5)/focal;
        const py=(ph*.5-bounds.top-(row+.5)*bounds.h/h)/focal;
        const t=(m.z-eye[2])/(forward[2]+px*right[2]+py*up[2]);
        const x=eye[0]+t*(forward[0]+px*right[0]+py*up[0])-m.x;
        const y=eye[1]+t*(forward[1]+px*right[1]+py*up[1])-m.y;
        const u=.5+m.mirror*(x*m.dy-y*m.dx)/m.width, v=.5-(x*m.dx+y*m.dy)/m.length;
        if(u<=0||v<=0||u>=1||v>=1)continue;
        const tx=u*(n-1),ty=v*(n-1),ix=Math.floor(tx),iy=Math.floor(ty);
        const j=4*(ix+iy*n),fx=tx-ix,fy=ty-iy;
        function sample(c){
          const a=data[j+c]*(1-fx)+data[j+4+c]*fx, b=data[j+4*n+c]*(1-fx)+data[j+4*n+4+c]*fx;
          return a*(1-fy)+b*fy;
        }
        const alpha=sample(3);
        if(alpha<3)continue;
        const nx=(sample(0)-128)/80*m.mirror,ny=(128-sample(1))/80;
        const wx=nx*m.dy+ny*m.dx, wy=-nx*m.dx+ny*m.dy;
        const edge=sample(2)/255;
        // Only normals facing the cloudy doorway or the warm fixture catch a reflection.
        const sky=clamp(.063-.68*wx+.82*wy),lamp=m.outside?0:clamp(-.26-.85*wx-.47*wy);
        const crease=.18*Math.sin(38*u+12*v+7*edge)+.055*Math.sin(65*v+m.seed);
        const facing=.60*wy-.33*wx+crease+(v-.32)*.42;
        const glazing=clamp(1-Math.abs(facing-.14)/.16)**2*smooth((edge-.2)/.32);
        const sheen=sky*sky*(m.outside?61:48)+glazing*(m.outside?16:13),warm=lamp*lamp*40;
        image.data[i*4]=8+edge*4+sheen*.76+warm;
        image.data[i*4+1]=11+edge*3+sheen*.91+warm*.66;
        image.data[i*4+2]=12+edge*3+sheen+warm*.37;
        coverage[i]=Math.round(alpha*.97);
        core[i]=Math.max(2,Math.round(245*edge));
        arrival[i]=Math.round(255*(.54*(1-v)+.32*(1-edge)));
      }
      return {canvas,g,image,bounds,coverage,core,arrival,stage:null};
    }
    function contact(tile,age) {
      const pushing=age<press, drying=age>dwell;
      const front=pushing?age/press*286:drying?(age-dwell)/erosion*284:-1;
      const stage=pushing?"p"+Math.round(front):drying?"e"+Math.round(front):"set";
      if(tile.stage===stage)return;
      tile.stage=stage;
      const {data}=tile.image;
      for(let i=0;i<tile.coverage.length;i++){
        let a=tile.coverage[i];
        if(pushing) a*=clamp((front-tile.arrival[i])/27);
        if(drying) a*=clamp((tile.core[i]+21-front)/21);
        data[i*4+3]=a;
      }
      tile.g.putImageData(tile.image,0,0);
    }
    function airborne(g,m,age) {
      if(reduced.matches)return;
      if(age<.24){
        const t=age/.24;
        for(let i=0;i<8;i++){
          const a=m.seed*1.65+i*2.40, r=.105+(.042+.012*(i%4))*t;
          const [x,y,k]=project(m.x+r*Math.cos(a),m.y+r*Math.sin(a),m.z+.055*(1+i%3*.35)*4*t*(1-t));
          g.fillStyle=i%4===0?"rgba(81,94,95,.52)":"rgba(10,13,14,.76)";
          g.beginPath();g.ellipse(x,y,Math.max(.37,k*.003*(1-.6*t)),Math.max(.32,k*.0022*(1-t)),0,0,2*Math.PI);g.fill();
        }
      }
      const lift=smooth((age-.13)/.55)*(1-smooth((age-dwell)/erosion));
      if(lift<=0)return;
      for(let i=0;i<2;i++){
        const phase=age*(1.35+.12*i)+m.seed*2.3+i*3.1, shape=[];
        const strength=lift*(.57+.36*Math.sin(phase*.83));
        for(let j=0;j<=10;j++){
          const t=j/10, rise=(.13+.075*i+.029*Math.sin(phase))*t;
          const x=m.x+(i-.45)*.054+.045*t*t+.032*t*Math.sin(phase-5*t+i);
          const y=m.y+.031*t*Math.cos(phase*.8-4*t);
          const [px,py,k]=project(x,y,m.z+rise);
          shape.push([px,py,k*(.001+.0055*Math.sin(Math.PI*t))]);
        }
        const ink=g.createLinearGradient(shape[0][0],shape[0][1],shape[10][0],shape[10][1]);
        ink.addColorStop(0,"rgba(11,15,16,0)");ink.addColorStop(.32,"rgba(8,12,14,"+(.40*strength)+")");
        ink.addColorStop(1,"rgba(13,19,22,0)");
        g.fillStyle=ink;g.beginPath();
        shape.forEach(([x,y,r],j)=>j?g.lineTo(x-r,y):g.moveTo(x-r,y));
        for(let j=shape.length-1;j>=0;j--)g.lineTo(shape[j][0]+shape[j][2],shape[j][1]);
        g.closePath();g.fill();
      }
    }
    function drawLayer(l,time,opacity) {
      const active=l.steps.filter(m=>time>=m.at && time<m.at+dwell+erosion);
      l.canvas.hidden=!active.length||opacity<=0;
      if(l.canvas.hidden)return;
      const {g,bounds,canvas}=l,w=Math.max(2,Math.round(bounds.w*scale)),h=Math.max(2,Math.round(bounds.h*scale));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      const sx=w/bounds.w,sy=h/bounds.h;
      g.setTransform(sx,0,0,sy,-bounds.left*sx,-bounds.top*sy);
      g.clearRect(bounds.left,bounds.top,bounds.w,bounds.h);g.globalAlpha=opacity;
      for(const m of active){
        let tile=l.tiles.get(m);
        if(!tile){tile=bake(m);l.tiles.set(m,tile);}
        const age=time-m.at;
        contact(tile,age);
        g.drawImage(tile.canvas,tile.bounds.left,tile.bounds.top,tile.bounds.w,tile.bounds.h);
        airborne(g,m,age);
      }
    }
    function draw(time,opacity=1){
      lastTime=time;lastOpacity=opacity;
      if(textures){drawLayer(platform,time,opacity);drawLayer(cabin,time,opacity);}
    }
    function clear(){
      lastTime=-1;
      for(const l of [platform,cabin])l.canvas.hidden=true;
    }
    return {platform,cabin,draw,clear,async prepare(){textures=await loadMaterial();},
      resize(k){if(scale===k)return;scale=k;platform.tiles.clear();cabin.tiles.clear();if(lastTime>=0)draw(lastTime,lastOpacity);}
    };
  }
  window.GrayridgeBTField={create,marks,duration};
})();
