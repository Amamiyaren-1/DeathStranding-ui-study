/* All station coordinates use the rail centreline as x, height as y and cross-track as z. */
(() => {
  "use strict";
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=v=>{const n=Math.hypot(...v)||1;return v.map(a=>a/n);};
  const palette=new Map();
  function rgb(hex){
    if(!palette.has(hex))palette.set(hex,[1,3,5].map(n=>parseInt(hex.slice(n,n+2),16)/255));
    return palette.get(hex);
  }
  function geometry(){
    const faces=[],edges=[],lights=[],labels=[],polygons=[],paths=[];
    const groups=["platform","train","hall","vault"];
    const materials=["auto","steel","glass","lamp","enamel","masonry"];
    let group=0,material=0;
    const glazings=[],polished=new Map();
    function addNormal(p,n,buffer,offset){
      const key=material+"/"+p.map(v=>Math.round(v*1000)).join("/");
      if(!polished.has(key))polished.set(key,[]);
      polished.get(key).push({n,buffer,offset});
    }
    function line(ps,col,gain=1){
      if(ps.length<2)return;
      const ink=rgb(col);
      paths.push({ps,ink,group,gain});
      for(let i=1;i<ps.length;i++){
        const a=ps[i-1],b=ps[i];
        // Screen-space triangle strips retain subpixel detail at any Windows display scale.
        for(const [k,side] of [[0,-1],[0,1],[1,-1],[1,-1],[0,1],[1,1]])
          edges.push(...a,...b,...ink,group,gain,k,side,material);
      }
    }
    function face(ps,col,edge){
      if(ps.length<3)return;
      const ink=rgb(col),n=unit(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])));
      polygons.push({ps,ink,group,n,material});
      let out=faces;
      if(material===2){
        const center=[0,1,2].map(k=>ps.reduce((sum,p)=>sum+p[k],0)/ps.length);
        out=[];glazings.push({center,vertices:out});
      }
      for(let i=1;i<ps.length-1;i++)for(const p of [ps[0],ps[i],ps[i+1]]){
        if(group===1&&(material===4||material===2))addNormal(p,n,out,out.length+3);
        out.push(...p,...n,...ink,group,material);
      }
      if(edge)line([...ps,ps[0]],edge,.78);
    }
    function prism(pts,col,edge){
      const sides=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];
      for(const ids of sides)face(ids.map(i=>pts[i]),col);
      if(edge){
        for(const ids of [[0,1,2,3,0],[4,5,6,7,4],[0,4],[1,5],[2,6],[3,7]])line(ids.map(i=>pts[i]),edge,.75);
      }
    }
    const corners=[[-1,-1],[-1,1],[1,1],[1,-1]];
    function box([x,y,z],[w,h,d],col,edge){
      prism([-1,1].flatMap(s=>corners.map(([i,j])=>[x+i*w/2,y+s*h/2,z+j*d/2])),col,edge);
    }
    function beam(a,b,w,h,col,edge){
      const axis=unit(sub(b,a)), ref=Math.abs(axis[1])>.97?[1,0,0]:[0,1,0];
      const side=unit(cross(axis,ref)),up=unit(cross(side,axis));
      prism([a,b].flatMap(p=>corners.map(([i,j])=>p.map((v,k)=>v+i*w/2*side[k]+j*h/2*up[k]))),col,edge);
    }
    function dot(p,col,size=1.5){lights.push(...p,...rgb(col),group,size);}
    const g={group:name=>{group=groups.indexOf(name);if(group<0)throw Error("Unknown station layer "+name);},
      material:name=>{material=Math.max(0,materials.indexOf(name));},box,beam,face,line,dot,label:(p,text,o={})=>labels.push({p,text,o,group})};
    buildLowerStation(g);buildUpperStation(g);
    // Roll the reflection around each joined carriage shoulder, but leave the
    // windscreen seal and the sharp stamped body creases intact.
    for(const records of polished.values())for(const item of records){
      const sum=[0,0,0],seen=new Set();
      for(const other of records){
        if(seen.has(other.n))continue;seen.add(other.n);
        const d=item.n.reduce((a,v,i)=>a+v*other.n[i],0);
        if(d>.66)for(let i=0;i<3;i++)sum[i]+=other.n[i];
      }
      const average=unit(sum);for(let i=0;i<3;i++)item.buffer[item.offset+i]=average[i];
    }
    return {faces:new Float32Array(faces),edges:new Float32Array(edges),lights:new Float32Array(lights),glazings,polygons,paths,labels};
  }
  window.StationMesh=geometry;
})();
