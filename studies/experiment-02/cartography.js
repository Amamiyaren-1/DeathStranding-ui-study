// Transit survey of a fictional tidal quarter. All plan and section drawings share
// the rail datum: metres along the line (x) and across the island platform (z).
(() => {
  "use strict";
  const clamp = v => Math.max(0,Math.min(1,v));
  const ease = (a,b,x) => {const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const mix = (a,b,t) => a+(b-a)*t;
  const mid = p => p.reduce((sum,v) => [sum[0]+v[0]/p.length,sum[1]+v[1]/p.length],[0,0]);
  const area = p => Math.abs(p.reduce((s,v,i)=>{const q=p[(i+1)%p.length];return s+v[0]*q[1]-v[1]*q[0];},0))*.5;
  const inset = (p,amount) => {const c=mid(p);return p.map(v=>[mix(v[0],c[0],amount),mix(v[1],c[1],amount)]);};
  let seed=930427;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  function half(p,n,edge,side){
    if(p.length<3)return [];
    const out=[];
    let prev=p[p.length-1],a=(prev[0]*n[0]+prev[1]*n[1]-edge)*side;
    for(const cur of p){
      const b=(cur[0]*n[0]+cur[1]*n[1]-edge)*side;
      if((a>0)!==(b>0)){const t=a/(a-b);out.push([mix(prev[0],cur[0],t),mix(prev[1],cur[1],t)]);}
      if(b>=0)out.push(cur);
      prev=cur;a=b;
    }
    return out;
  }
  // Four old blocks face the bend, two yards follow the disused quay, a finer
  // fabric turns around the basin. The gaps between their outlines are roads.
  const districts=[
    {name:"dry dock",axis:-.19,grain:4.1,poly:[[-40,-12],[-42,-15],[-37,-19],[-35,-21],[-32,-20],[-29,-19],[-25,-14],[-22,-10.2],[-28,-9.4],[-34,-10.1]]},
    {name:"quay road",axis:.60,grain:2.1,poly:[[-35.9,-22.2],[-31.7,-25.6],[-29.6,-24.7],[-28,-26.4],[-25.8,-27],[-22.5,-24.8],[-20.2,-25],[-17,-22.1],[-18.9,-18.1],[-24.4,-15.4],[-29,-20.1]]},
    {name:"market",axis:-.43,grain:1.68,poly:[[-23.6,-14.3],[-18.7,-17.1],[-16.4,-21.5],[-12.4,-20.7],[-10,-17.1],[-11.9,-14.5],[-11.7,-11.4],[-15.4,-10],[-20.6,-10.1]]},
    {name:"haulier street",axis:-.34,grain:2.25,poly:[[-15.7,-22.6],[-12.3,-25],[-9.3,-24.4],[-5.3,-25.9],[-3.6,-22.9],[-.2,-23.9],[2,-20.5],[.7,-16.6],[-3.8,-14.9],[-8.8,-17.9],[-11.8,-21.7]]},
    {name:"junction",axis:.32,grain:2.4,poly:[[-9.2,-16.4],[-4.1,-13.8],[1.4,-15.5],[3.8,-13.4],[3.2,-10.3],[-2.4,-8.7],[-10.6,-10.7],[-10.6,-14.4]]},
    {name:"east bank",axis:-.36,grain:3.1,poly:[[4,-16.7],[6.7,-22],[11.2,-24.8],[14.9,-24],[17.3,-26.5],[20.6,-25.1],[21.7,-20.9],[16.6,-18.6],[12.4,-17.9],[7.4,-14.6]]},
    {name:"east entrance",axis:.20,grain:2.4,poly:[[8.7,-13.7],[12.9,-16.5],[17,-17.2],[19.2,-18.6],[22.8,-19],[25.4,-16.3],[23.7,-11.6],[20.7,-10.8],[14.3,-10.9]]},
    {name:"quayside",axis:.12,grain:3.9,poly:[[-31.4,14.3],[-26.4,11.3],[-19.7,10.1],[-13.5,10.3],[-15.3,13.8],[-19,16.8],[-24.2,16.8],[-27,19],[-30.1,17.9]]},
    {name:"old ramp",axis:-.43,grain:2.2,poly:[[-16.8,16.8],[-12.1,10.3],[-4.4,9.9],[-.8,10.7],[1.8,15],[3.1,17.1],[-2.2,20.0],[-7.1,20.3],[-10.1,18.1],[-14.7,19.1]]},
    {name:"tidal basin",axis:-.65,grain:2.0,poly:[[.8,10.3],[7.4,9.2],[13.8,10.1],[12.5,14.0],[10.2,16.3],[4.6,17.3],[2.4,14.9]]},
    {name:"south yard",axis:.29,grain:2.6,poly:[[14.4,13.6],[16.3,9.9],[22.4,10.5],[26.7,13.7],[29.3,15.9],[27,19.3],[24.3,19.2],[22,21.6],[18.3,21],[16.7,18.2],[12.5,17.1]]}
  ];
  const lots=[], seams=[];
  function subdivide(poly,d,depth,phase){
    const size=area(poly);
    if(size<d.grain*3 || depth>6){
      if(size>.75){
        lots.push({p:inset(poly,.12+.12*random()),axis:d.axis,seed:random(),phase:phase+random()*.12});
      }
      return;
    }
    const ca=Math.cos(d.axis),sa=Math.sin(d.axis);
    const dim=(axis)=>{const v=poly.map(p=>p[0]*axis[0]+p[1]*axis[1]);return Math.max(...v)-Math.min(...v);};
    const len=dim([ca,sa]),width=dim([-sa,ca]);
    const angle=d.axis+(len>=width?0:Math.PI*.5)+(random()-.5)*(depth<3?.3:.14);
    const norm=[Math.cos(angle),Math.sin(angle)];
    const positions=poly.map(p=>p[0]*norm[0]+p[1]*norm[1]);
    const cut=mix(Math.min(...positions),Math.max(...positions),.36+random()*.28);
    const gap=depth<2?.32:.13;
    const a=half(poly,norm,cut-gap,-1),b=half(poly,norm,cut+gap,1);
    if(a.length<3||b.length<3)return;
    if(depth<3)seams.push({p:a,alpha:.15+.12*random(),phase});
    subdivide(a,d,depth+1,phase);subdivide(b,d,depth+1,phase);
  }
  districts.forEach((d,i)=>{d.phase=.12+.17*((i*5)%11)/11;subdivide(d.poly,d,0,d.phase);});
  const houses=[];
  lots.forEach((lot,i)=>{
    const c=mid(lot.p);
    const density=.24+.72*Math.exp(-((c[0]+21)**2)/140-((c[1]+19)**2)/64)
      +.48*Math.exp(-((c[0]-17)**2)/68-((c[1]-15)**2)/35);
    if(random()>density+.16)return;
    const a=lot.axis+(i%3===0?Math.PI*.5:0),n=[Math.cos(a),Math.sin(a)],d=[-n[1],n[0]];
    const vals=lot.p.map(p=>p[0]*n[0]+p[1]*n[1]),back=lot.p.map(p=>p[0]*d[0]+p[1]*d[1]);
    const low=Math.min(...vals),high=Math.max(...vals),setback=mix(Math.min(...back),Math.max(...back),random()*.22+.08);
    const count=Math.max(2,Math.min(8,Math.floor((high-low)/(.38+random()*.48))));
    const boundary=half(inset(lot.p,.12),d,setback,1);
    if(boundary.length<3)return;
    for(let k=0;k<count;k++){
      const row=half(half(boundary,n,mix(low,high,k/count)+.065,1),n,mix(low,high,(k+1)/count)-.07,-1);
      if(row.length>=3 && area(row)>.05)houses.push({p:row,light:random(),d:density});
    }
  });
  // Tidal survey beyond the old quay. Inner contours end at the dredged notch;
  // the dry-dock fingers leave actual holes between the shoreline returns.
  const foreshore=[[-35,19],[-33,19.5],[-30,20.4],[-27.1,21.2],[-24,20.5],[-22.7,19.2],
    [-19.6,18.8],[-18.7,20.4],[-16.6,21.9],[-13.1,22.7],[-10,22.3],[-7.1,22.5],
    [-4.8,22.0],[-1.3,22.1],[1.4,20.8],[4.2,19.7],[6.4,19.9],[8.8,20.8],[10.4,20.0],
    [12.7,18.5],[15.2,19.8],[17.2,22.1],[20.3,22.9],[22.3,22.7],[24.2,21.2],[27.2,20.1],[30.9,17.6]];
  function roundRoute(pts){
    const two=[];
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i],b=pts[i+1];
      two.push([mix(a[0],b[0],.21),mix(a[1],b[1],.21)],[mix(a[0],b[0],.79),mix(a[1],b[1],.79)]);
    }
    return [pts[0],...two,pts[pts.length-1]];
  }
  const contours=Array.from({length:12},(_,i)=>{
    const start=i<3?0:Math.max(0,2+Math.round(i*.6));
    const stop=i<4?foreshore.length:foreshore.length-Math.floor(i/2);
    return roundRoute(foreshore.slice(start,stop).map(([x,z])=>[
      x+.12*i*Math.sin(x*.25+.5),z+i*.30*(.75+.32*Math.sin(x*.17))+.042*i*Math.sin(x*.70)
    ]));
  });
  const northRoad=[[-42,-11.9],[-34,-9.4],[-28.8,-8.6],[-20.9,-9.3],[-15.2,-9.2],[-10.6,-10.0],[-6.8,-8.9],[-2.2,-8],[4.7,-9.9],[9.7,-10.2],[15.8,-9.9],[21.1,-10.2],[25.0,-11.6],[28.3,-14.1],[34.7,-15.9]];
  const oldQuay=[[-34.8,15.6],[-30.3,13.1],[-26.9,10.6],[-20,9.2],[-12.1,9.4],[-4.1,9.1],[.5,9.5],[7.5,8.4],[14.0,9.2],[16,8.9],[22.7,9.7],[28.4,13.6],[31.2,15.2],[34.4,15.4]];
  const alleyBands=[
    [[-35.4,-21.5],[-32.4,-20.8],[-29.4,-19.5],[-27.2,-16.9],[-24.2,-14.7],[-21.6,-10]],
    [[-30.4,-25],[-28.4,-23.8],[-23.9,-21.8],[-20.3,-19.3],[-17.8,-17.2],[-15.3,-15.5],[-12.6,-14.0]],
    [[-4.7,-25.2],[-5.1,-22.3],[-7.4,-19],[-9.6,-17],[-11.2,-14.4],[-11.2,-10.8]],
    [[23.8,-22.9],[21.5,-19.6],[17.3,-18.0],[12.7,-17.1],[7.5,-14],[5.7,-12.1],[4.8,-9.9]],
    [[-30.4,18.8],[-27.3,19.8],[-24.2,17.5],[-19.0,17.4],[-16.0,15.0],[-13,10.2]],
    [[-12.9,21.1],[-8.5,21.9],[-2.3,20.9],[4.2,18],[10.6,17.1],[13.8,14.2],[15.3,10.1]]
  ];
  const concourse=[[2.4,-12.85],[6.6,-12.85],[6.6,7.2],[7.3,7.2],[7.3,10.3],[1.1,10.3],[1.1,7.2],[2.4,7.2]];
  const entrance=[[-24,-12.85],[19.35,-12.85],[19.35,-20.35],[18.8,-20.35],[18.8,-23.35],[23.18,-23.35],
    [23.18,-20.35],[22.59,-20.35],[22.59,-12.85],[25.7,-12.85],[25.7,-10.45],[-24,-10.45]];
  const platform=[[-32,-1.48],[-30.7,-2.92],[-27,-3.39],[24,-3.39],[29.1,-2.97],[32,-1.45],
    [32,1.31],[30.4,2.48],[26.6,3.39],[-26.4,3.39],[-30.8,2.66],[-32,1.54]];
  function railCurve(z,offset){
    const bend=x=>Math.sign(z)*.006*Math.max(0,Math.abs(x)-29)**2;
    const core=[-38,-35,-31,-25,-13,0,14,28,32,35,39].map(x=>[x,z+offset+bend(x)]);
    return [[-47.8,z+offset+4.7+bend(-38)],[-45.4,z+offset+3.5+bend(-38)],[-42.9,z+offset+1.7+bend(-38)],
      ...core,[41.4,z+offset-.5+bend(39)],[44,z+offset-1.8+bend(39)],[47.6,z+offset-4.2+bend(39)]];
  }
  // A contact exposure only develops where there is a roof, a street or a platform
  // marking. Its grain is keyed by those three actual footprints and local light.
  const pitch=10, xmin=-46,zmin=-29, texW=920,texH=570;
  function exposures(){
    const raster=()=>{const a=document.createElement("canvas");a.width=texW;a.height=texH;return a;};
    const mask=raster(),m=mask.getContext("2d",{willReadFrequently:true});
    m.setTransform(pitch,0,0,pitch,-xmin*pitch,-zmin*pitch);
    const paint=(p,ink,width=0)=>{
      m.beginPath();m.moveTo(...p[0]);for(let i=1;i<p.length;i++)m.lineTo(...p[i]);
      if(width){m.lineWidth=width;m.strokeStyle=ink;m.stroke();}
      else{m.closePath();m.fillStyle=ink;m.fill();}
    };
    for(const d of districts)paint(d.poly,"#1b0000");
    for(const l of lots)paint(l.p,"#650000");
    for(const h of houses)paint(h.p,"#cc0000");
    paint(platform,"#002800");
    for(const sign of [-1,1]){
      paint([[-30,sign*2.5],[-26.5,sign*3.15],[26.2,sign*3.15],[30,sign*2.43]],"#00ff00",.52);
    }
    [northRoad,oldQuay,...alleyBands].forEach(p=>paint(p,"#0000ed",.28));
    const map=m.getImageData(0,0,texW,texH).data;
    const pulse=raster(),hold=raster(),pc=pulse.getContext("2d"),hc=hold.getContext("2d");
    const a=pc.createImageData(texW,texH),b=hc.createImageData(texW,texH);
    const zones=[[-23,-17,6.3,4.0,1.05],[-12,-19,2.5,2.6,.88],[12.4,-16.6,3.7,2.0,1.36],
      [22,-16,2.7,4,.65],[-8.3,15.2,4.4,3.7,1.1],[17.4,16.6,4.3,3.2,.8],[-31,12.5,3,2,1]];
    const slabs=[[-26.3,-1.1,4.3,2.5,.91],[-8.4,-.14,6.8,1.85,.82],[7.2,2.4,4.5,1.5,.84],[24,-1.2,3.9,1.9,.77]];
    const lightAt=(x,z,which)=>which.reduce((v,[ax,az,rx,rz,power])=>{
      const dx=(x-ax)/rx,dy=(z-az)/rz;
      return Math.max(v,power*Math.exp(-(dx*dx+dy*dy)*.82));
    },0);
    let rand=517;
    for(let y=0;y<texH;y++){
      const z=zmin+y/pitch;
      for(let x=0;x<texW;x++){
        const off=(y*texW+x)*4;
        if(!map[off+3])continue;
        const wx=xmin+x/pitch;
        rand=(Math.imul(1664525,rand)+1013904223)>>>0;
        const grain=(rand>>>8)/16777216;
        const pattern=.54+.19*Math.sin(wx*1.26+1.9*Math.sin(z*.81))+.17*Math.sin(z*1.72-wx*.71)+.10*Math.cos(wx*3.92+z*1.73);
        const exp=map[off+1]?lightAt(wx,z,slabs):lightAt(wx,z,zones);
        const ink=Math.max(.2+map[off]/255*.78,map[off+1]/255,map[off+2]/255);
        const mote=grain>.956?.55:grain>.855?.28:grain*.09;
        const cell=pattern*ink*(.42+.81*exp);
        const linemap=map[off+2]>120;
        const hot=clamp((linemap?.38:0)+cell*.67+mote*exp);
        const alpha=map[off+3]/255;
        a.data[off]=Math.round(21+95*hot);a.data[off+1]=Math.round(124+124*hot);a.data[off+2]=Math.round(126+96*hot);
        a.data[off+3]=Math.round(255*alpha*clamp(.12+hot*.96));
        b.data[off]=Math.round(18+125*hot);b.data[off+1]=Math.round(120+127*hot);b.data[off+2]=Math.round(118+111*hot);
        b.data[off+3]=Math.round(255*alpha*clamp((.036+exp*(mote+Math.max(0,cell-.26)*.56))*(linemap?1.5:1)));
      }
    }
    pc.putImageData(a,0,0);hc.putImageData(b,0,0);
    return {pulse,hold};
  }
  // Develop the two static exposures before the playback clock starts.
  const plates=exposures();
  function interruptedPath(c,pts,drawTo){
    let end=clamp(drawTo)*(pts.length-1);
    c.beginPath();c.moveTo(...pts[0]);
    for(let i=1;i<=Math.floor(end);i++)c.lineTo(...pts[i]);
    if(end%1){
      const a=pts[Math.floor(end)],b=pts[Math.ceil(end)];
      c.lineTo(mix(a[0],b[0],end%1),mix(a[1],b[1],end%1));
    }
  }
  window.drawTransitPlan=function drawTransitPlan(c,s,project){
    const time=s.map;
    if(time<=0||s.ink<=.002)return;
    c.save();c.globalAlpha*=s.ink;
    const rootAlpha=c.globalAlpha;
    const pt=(p,h=.04)=>{const v=project([p[0],h,p[1]]);return [v[0],v[1]];};
    const draw=(path,col,alpha,width=1,fill=false,reveal=1,height=.04)=>{
      if(alpha<.01||reveal<=0)return;
      c.globalAlpha=rootAlpha*alpha;
      interruptedPath(c,path.map(p=>pt(p,height)),reveal);
      if(fill){c.closePath();c.fillStyle=col;c.fill();}
      else{c.strokeStyle=col;c.lineWidth=width;c.stroke();}
    };
    const trace=(p,ink,a,w)=>draw([...p,p[0]],ink,a,w);
    const point=(p,size,color,alpha,height=.04)=>{
      const [x,y]=pt(p,height);
      c.globalAlpha=rootAlpha*alpha;c.fillStyle=color;
      c.fillRect(x-size*.5,y-size*.5,size,size);
    };
    const label=(p,str,alpha,color,size,weight=500,dy=0)=>{
      if(alpha<=0)return;
      const [x,y]=pt(p,.25),[ax,ay]=pt([p[0]+1,p[1]],.25);
      c.save();c.globalAlpha=rootAlpha*alpha;c.translate(x,y);c.rotate(Math.atan2(ay-y,ax-x));
      c.fillStyle=color;c.font=weight+' '+size+'px "Bahnschrift","Consolas","Microsoft YaHei",sans-serif';
      c.fillText(str,0,dy);c.restore();
    };
    c.lineJoin="round";c.lineCap="round";
    const context=(1-ease(.05,.82,s.fold));
    const road=ease(.25,.58,time)*context;
    const fine=ease(.50,.82,time)*context;
    const latch=ease(.74,.92,time);
    const ghost=ease(.44,.48,time)*(1-ease(.49,.50,time));
    // This contact sheet belongs to the flat survey and drops out before the camera pitches.
    const inPlane=1-ease(0,.27,s.fold);
    if(inPlane>.01){
      const a=pt([xmin,zmin]),b=pt([xmin+texW/pitch,zmin]),d=pt([xmin,zmin+texH/pitch]);
      const flash=ease(.16,.31,time)*(1-ease(.35,.48,time));
      const second=.36*ease(.49,.54,time)*(1-ease(.55,.62,time));
      c.save();c.transform((b[0]-a[0])/texW,(b[1]-a[1])/texW,(d[0]-a[0])/texH,(d[1]-a[1])/texH,a[0],a[1]);
      c.globalCompositeOperation="screen";
      c.globalAlpha=rootAlpha*(flash+second)*inPlane;c.drawImage(plates.pulse,0,0);
      c.globalAlpha=rootAlpha*ease(.53,.70,time)*inPlane;c.drawImage(plates.hold,0,0);
      c.restore();
    }
    const contact=(p,r,a,warm=false)=>{
      const [x,y]=pt(p), halo=c.createRadialGradient(x,y,0,x,y,r);
      halo.addColorStop(0,warm?"rgba(255,197,100,.60)":"rgba(95,227,210,.56)");
      halo.addColorStop(.19,warm?"rgba(242,168,75,.21)":"rgba(59,191,174,.24)");
      halo.addColorStop(1,"rgba(21,93,94,0)");
      c.globalAlpha=rootAlpha*a;c.fillStyle=halo;c.fillRect(x-r,y-r,r*2,r*2);
    };
    for(const district of districts){
      const dt=time-district.phase;
      const latent=ease(0,.10,dt)*(1-ease(.13,.27,dt));
      const outline=ease(0,.19,dt);
      draw(district.poly,"#218a83",(.025*outline+.24*latent)*context,0,true);
      trace(district.poly,"#4f9b9b",(.25*outline+.47*latent)*context,.85);
    }
    for(const seam of seams){
      trace(seam.p,"#6dada8",road*seam.alpha,.65);
    }
    const glitter=ease(.65,.674,time)*(1-ease(.69,.715,time));
    for(const lot of lots){
      const latent=ease(.04,.11,time-lot.phase)*(1-ease(.12,.25,time-lot.phase));
      const exposure=lot.seed>.77?.31:lot.seed*.12;
      draw(lot.p,lot.seed>.86?"#adc2a7":"#70a7a1",context*(latent*exposure+exposure*fine*.41),0,true);
      trace(lot.p,lot.seed>.78?"#99d6c9":"#4c9c9b",fine*(.19+lot.seed*.53),.70);
      if(lot.seed>.76 && glitter>0){point(mid(lot.p),1.4+lot.seed,"#d5f7ce",glitter*context);}
    }
    for(const h of houses){
      const a=fine*h.d;
      draw(h.p,h.light>.74?"#d0bc85":"#7cb9b0",a*(.04+.19*h.light),0,true);
      trace(h.p,h.light>.8?"#c2c8ab":"#82beb7",a*(.31+.42*h.light),.58);
    }
    const pickup=ease(.16,.33,time)*(1-ease(.39,.53,time));
    contact([-20.9,-17.8],34,(pickup*.90+fine*.24)*context);
    contact([23.1,-18.8],25,(pickup*.66+fine*.2)*context);
    contact([-8.4,17.3],19,(pickup*.64+fine*.2)*context);
    contours.forEach((p,i)=>draw(p,i===0?"#a5cabc":"#639897",
      context*(i===0?.83:(.51-.027*i))*ease(.32,.65,time),i===0?1:.69,false,ease(.25,.67,time)));
    for(const [x,z,len] of [[-29.2,20.7,2.6],[-25.1,20.65,2.1],[-19.8,19.05,3.3],[-14.5,22.30,2.8],[8.4,20.75,2.4]]){
      draw([[x,z],[x+.6,z+.22],[x-.12,z+len],[x-.86,z+len-.19],[x,z]],
        "#b4d5c5",fine*.63,.9);
    }
    for(const p of [northRoad,oldQuay]){
      draw(p,"#28cab4",(.08+.17*road)*context,3.8,false,ease(.10,.67,time));
      draw(p,"#a0e4d6",(.31+.67*road)*context,1.15,false,ease(.10,.67,time));
    }
    alleyBands.forEach((p,i)=>{
      const strength=i===1||i===3?1:.66;
      draw(p,"#25c7b8",.22*road*strength,3.65,false,ease(.28+i*.011,.70+i*.015,time));
      draw(p,i%3===0?"#c2eee0":"#87ddd1",road*strength,1.09,false,ease(.28+i*.011,.70+i*.015,time));
      if(i===1||i===3){
        for(const q of [p[1],p[3],p[p.length-1]]){
          contact(q,10,road*.84);point(q,1.9,"#e2f7da",road);
        }
      }
    });
    // Survey dashes are on the platform edge and along the old quay only.
    const {length:count}=lots;
    if(fine>.02)for(let i=1;i<count;i+=5){
      const lot=lots[i],p=lot.p,a=p[0],b=p[1];
      draw([a,[mix(a[0],b[0],.3),mix(a[1],b[1],.3)]],"#b6cdc0",fine*.58,1.12);
    }

    const envelope=ease(.01,.46,time);
    const full=ease(.27,.62,time)*(1-.72*ghost);
    for(const z of [-5.8,5.8]){
      draw(railCurve(z,0),"#629989",envelope*.22,3.2,false,envelope);
      for(const d of [-.72,.72])draw(railCurve(z,d),d<0?"#aaceba":"#72b6ab",envelope*(d<0?.92:.80),d<0?1.25:1.0,false,envelope,.25);
      if(full>.02){
        for(let u=-37;u<=37;u+=1.42){
          const fade=.4+.6*(1-Math.abs(u)/40);
          draw([[u,z-1.08],[u,z+1.08]],"#6aa29c",full*fade*.54,.72);
        }
      }
    }
    draw(platform,"#4a877a",.05*envelope+.19*(1-full)*envelope,0,true);
    draw([...platform,platform[0]],"#8cbcae",.94*envelope,1.29,false,envelope,1.1);
    if(full>.01){
      for(const z of [-2.95,2.95]){
        draw([[-28.2,z],[26.4,z]],"#e8ba77",full*.79,1.1,false,1,1.1);
        for(let x=-27;x<26;x+=1.62)draw([[x,z-.13],[x+.69,z-.13]],"#e8dcae",full*.83,1.30,false,1,1.1);
      }
      for(const [x,z] of [[-15,-1.05],[12.8,-1.05],[23.7,-.83]]){
        const seat=[[x-1.12,z-.23],[x+1.12,z-.23],[x+1.12,z+.23],[x-1.12,z+.23]];
        draw(seat,"#9cae96",full*.54,0,true);
        draw([seat[0],seat[1]],"#c5d2b5",full*.79,1.10);
      }
      for(const [x1,x2] of [[-28.55,-12.41],[-11.96,3.0]]){
        const z=5.8;
        const roof=[[x1,z-.38],[x1+.47,z-1.17],[x1+1.47,z-1.38],[x2-.55,z-1.38],
          [x2,z-.95],[x2,z+1.03],[x2-.61,z+1.38],[x1+1.49,z+1.38],[x1+.49,z+1.13],[x1,z+.47]];
        draw(roof,"#19312f",full*.98,0,true,1,.55);trace(roof,"#d9c49e",full*.85,1.12);
        for(let x=x1+1.3;x<x2-.9;x+=1.55){
          draw([[x,z+1.04],[x+.93,z+1.04]],"#ffbf74",full*.9,1.62);
          draw([[x,z-1.10],[x+.90,z-1.10]],"#abc9bf",full*.76,1.0);
        }
        for(let x=x1+2.5;x<x2-1.1;x+=3.65){
          const unit=[[x-.75,z-.53],[x+.63,z-.53],[x+.63,z+.46],[x-.75,z+.46]];
          trace(unit,"#8bb0a3",full*.69,.8);
        }
      }
      draw(concourse,"#89b5a9",context*full*.16,0,true);
      trace(concourse,"#b0c8bb",context*full*.81,1);
      draw(entrance,"#88b4a8",context*full*.20,0,true);trace(entrance,"#c0d4ba",context*full*.87,1.25);
      for(let k=0;k<28;k++){
        const x=-9.8+(2.62+9.8)*k/28;draw([[x,-1.58],[x,1.44]],"#a8c6b8",context*full*.76,.71,false,1,1.15);
      }
      for(let k=0;k<14;k++){
        const z=-12.45-7.9*k/14;draw([[19.35,z],[22.59,z]],"#aecabe",context*full*.78,.68);
      }
      for(const p of [[2.4,-12.85],[6.6,9.35],[23.18,-23.35]])point(p,2.65,"#d8ddbe",full*.87);
      for(const x of [-22.2,-13.3,-4.4,4.5,13.4,22.3,31.2]){
        const shoe=[[x-.32,-11.33],[x+.32,-11.33],[x+.32,-10.12],[x-.32,-10.12]];
        draw(shoe,"#afc2ac",full*.68,0,true);
      }
      for(const d of [-.77,.77]){
        const branch=Array.from({length:14},(_,i)=>[26+i,-5.8+d-2.95*(i/12)**1.65]);
        draw(branch,"#93b9ac",full*.74,.86,false,1,.25);
      }
    }
    // Two clipped track-section keys sit on the rails; the lock symbol at -11 is drawn by the locator.
    const read=ease(.68,.93,time)*context;
    const berth=[[-13.4,-1.5],[-9.1,-1.5],[-8.2,-.85],[-8.3,1.2],[-12.8,1.2],[-13.5,.53]];
    contact([-11,0],23,latch*.78,true);
    draw(berth,"#d88444",latch*.22,0,true,1,1.12);
    draw([berth[5],berth[0],berth[1]],"#ffbb61",latch*.90,1.63,false,1,1.12);
    draw([berth[2],berth[3],berth[4]],"#e19754",latch*.80,1.05,false,1,1.12);
    if(read>.01){
      label([-32,-7.35],"04  /  OUTBOUND",read*.81,"#a6c9b8",9.5);
      label([17.3,8.3],"04  /  INBOUND",read*.8,"#b2c7b4",9.0);
      label([23.55,-21.1],"A  /  EAST",read*.96,"#e6dec0",10,600);
      label([-23,-21.2],"旧港街",read*.72,"#98b4aa",9.0,450);
      label([-10.9,17.6],"南堤",read*.72,"#9bb4aa",9.0,450);
    }
    c.restore();
  };
})();
