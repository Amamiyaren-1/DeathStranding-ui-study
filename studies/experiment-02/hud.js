(() => {
  "use strict";
  const {smooth,mix,clamp,timeline}=StationView;
  const zoomTime=fraction=>mix(timeline.zoomStart,timeline.zoomEnd,fraction);
  const tau=2*Math.PI;
  function line(c,ps,col,w=1){
    c.beginPath();c.moveTo(ps[0][0],ps[0][1]);
    for(let i=1;i<ps.length;i++)c.lineTo(ps[i][0],ps[i][1]);c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function disc(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();}
  function txt(c,str,x,y,size,col,align="left"){
    c.fillStyle=col;c.font="500 "+size+'px "Bahnschrift","Microsoft YaHei UI",sans-serif';
    c.textAlign=align;c.fillText(str,x,y);c.textAlign="left";
  }
  function arc(c,cx,cy,rx,ry,a,b,color,w,off=0){if(b<=a)return;
    c.beginPath();c.ellipse(cx,cy,rx,ry,off,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
  function finder(c,s){
    const t=s.time,fadeEnd=zoomTime(.35);if(t>fadeEnd)return;
    const arrive=smooth(0,.34,t),drawer=smooth(1.38,2.75,t),p=smooth(.14,.85,t);
    const scale=mix(1.27,.56,drawer),x=mix(593,1024,drawer),y=mix(336,214,drawer);
    c.save();c.globalAlpha*=arrive*(1-smooth(5.26,fadeEnd,t));c.translate(x,y);c.scale(scale,scale);c.rotate(-.095);
    const axis=Array.from({length:90},(_,i)=>{const v=i/89;return [-176+v*338,8+7*Math.sin(v*5.4)-8*v];});
    line(c,axis.slice(0,Math.max(2,Math.round(p*axis.length))),"#4da5a1",1);
    line(c,axis.slice(42,86).map(([x,y])=>[x,y+4]),"#48716d",.7);
    const sweep=smooth(.37,.94,t);arc(c,-7,1,70,60,-2.78,-2.78+4.90*sweep,"#638f87",.78,-.18);
    arc(c,-7,1,74,63,.44,1.04,"#355759",1,-.18);
    for(let i=0;i<38*p;i++){
      const a=-2.58+i*.080;
      const pt=d=>[-7+(70+d)*Math.cos(a),1+(61+d)*Math.sin(a)-5*Math.cos(a)];
      line(c,[pt(-1),pt(i%6===0?-8:-3)],i%6===0?"#b4d0b8":"#4a7570",i%6===0?1.3:.65);
    }
    c.save();c.globalAlpha*=smooth(.32,.75,t);
    const theta=mix(-2.12,-.66,smooth(.45,1.18,t))+.13*Math.sin(6*t)*Math.exp(-Math.max(0,t-1.1)*3);
    const end=[-4+65*Math.cos(theta),-3+58*Math.sin(theta)];
    const a=[-12,3],b=[-35,33];line(c,[end,a,b],"#91cec0",1);
    arc(c,-12,3,14,12,0,tau,"#85b9ad",1.05,-.22);disc(c,-12,3,8,"#244a47");disc(c,-12,3,2.1,"#ecf2cf");
    disc(c,...end,2.2,"#f7be73");arc(c,...b,5,4.5,0,tau,"#599d94",.9);
    c.restore();
    const impulse=smooth(.68,.89,t)*(1-smooth(1.07,1.34,t))+.42*smooth(1.36,1.48,t)*(1-smooth(1.51,1.78,t));
    if(impulse>.001)for(let j=0;j<112;j++){
      const u=j/111,xx=-166+u*291, y0=8+7*Math.sin(u*4.74)-u*7;
      const h=impulse*(48*Math.exp(-((u-.33)**2)/.012)-32*Math.exp(-((u-.61)**2)/.018));
      line(c,[[xx,y0],[xx,y0-h]],"rgba(255,169,66,"+(.15+.70*impulse)+")",1.15);
    }
    if(t>.67){
      c.globalAlpha*=smooth(.67,1.12,t);
      line(c,[[20,12],[45,24],[108,24]],"#517c73",.75);
      txt(c,"04  /  SB",51,21,10.7,"#c3d1b6");txt(c,"下行",53,35,7.7,"#799e95");
    }
    c.restore();
  }
  // A route cartridge, punched on a seven-row pitch. The two digits and the
  // fork share one exposure; the unlit holes are visible in the afterimage.
  const die = [
    "011110 000110   000000000111",
    "110011 001110   000000001101",
    "110011 011110   000000010111",
    "110011 110110   000000100000",
    "110011 111111   011001000000",
    "110011 000110   100111111111",
    "011110 000110   011000000000"
  ];
  const holes=[];
  for(let row=0;row<die.length;row++)for(let col=0;col<die[row].length;col++){
    if(die[row][col]!=="1")continue;
    for(let j=0;j<2;j++)for(let i=0;i<2;i++){
      const u=2*col+i,v=row*2+j;
      holes.push({u,v,hot:.63+.37*(.5+.5*Math.sin(u*2.35+v*1.43))});
    }
  }
  function routeStamp(c,s,project){
    const t=s.time;
    const fadeEnd=zoomTime(.22);
    if(t<1.40||t>fadeEnd)return;
    const [x,y]=project(StationView.station);
    const travel=smooth(1.40,2.05,t);
    const dock=smooth(1.57,2.10,t);
    const read=smooth(1.55,2.04,t),erase=smooth(2.34,2.76,t);
    c.save();
    // The upper contact traces the same move as the finder. Its other end
    // registers the lower left of the route impression to the selected berth.
    const drawer=smooth(1.38,2.75,t),dialScale=mix(1.27,.56,drawer);
    // Register to the little secondary contact at (-35,33) on the dial.
    const endX=mix(593,1024,drawer)-31.71*dialScale;
    const endY=mix(336,214,drawer)+36.17*dialScale;
    c.globalAlpha*=travel*(1-smooth(5.30,fadeEnd,t));
    const source=c.globalAlpha;
    const tail=1-smooth(2.70,3.52,t);
    c.beginPath();c.moveTo(x-236*tail,y+24*tail);
    c.bezierCurveTo(x-100*tail,y+17*tail,x-28*tail,y+3*tail,x,y);
    c.bezierCurveTo(x+(endX-x)*.43,y-8,endX-110,endY+38,endX,endY);
    c.strokeStyle="rgba(90,173,153,"+(.26+.35*tail)+")";c.lineWidth=.85;c.stroke();
    if(t>2.79){c.restore();return;}
    line(c,[[x-2,y+6],[x+2,y-6]],"#d2ddbb",1);
    // Slant and taper the far columns separately so the lamp bed reads as
    // an angled surface beside the small dial; no backing rectangle.
    c.translate(x-117+14*(1-dock),y-57);c.transform(1,-.083,-.15,1,0,0);
    const wash= c.createRadialGradient(88,26,0,88,26,99);
    wash.addColorStop(0,"rgba(205,119,26,.13)");wash.addColorStop(1,"rgba(190,92,20,0)");
    c.globalAlpha=source*read*(1-erase);c.fillStyle=wash;c.fillRect(-16,-30,225,110);
    for(const h of holes){
      const column=h.u/55,cut=read*1.30-column;
      const clearing=clamp((1.04-erase-column*.32)*4);
      if(cut<=0||clearing<=0)continue;
      const gain=clamp(cut*6)*clearing*h.hot;
      const px=h.u*4.2,py=h.v*(4.19-.48*column)+2.1*column;
      c.globalAlpha=source*gain*.40;disc(c,px,py,2.4,"#ad5b16");
      c.globalAlpha=source*gain;disc(c,px,py,1.32,"#ffc065");
      if(h.hot>.85){c.globalAlpha=source*gain*.78;disc(c,px-.18,py-.26,.62,"#fff0ad");}
    }
    c.restore();
  }
  // Ends of the survey cut, in metres. The east steps wrap around the
  // service entrance. The long south cut follows the platform's waterfront.
  const surveyCuts=[
    [[-43,-10],[-43,-17],[-34,-25],[-17,-25]],
    [[10,-25],[18,-25],[18,-28],[25,-28],[29,-24]],
    [[36,-17],[42,-12],[42,-2]],
    [[42,10],[38,14],[30,19],[21,21]],
    [[-15,23],[-26,22],[-37,17],[-42,13]]
  ];
  function address(c,s,project){
    const t=s.time;
    const fadeEnd=timeline.zoomEnd+.26;
    if(t<3.08||t>=fadeEnd)return;
    const [x,y]=project(StationView.station);
    const ink=smooth(3.08,3.47,t)*(1-smooth(zoomTime(.75),fadeEnd,t));
    const hit=smooth(4.58,4.76,t)*(1-smooth(4.86,5.13,t));
    const mask=smooth(4.77,5.18,t)*(1-smooth(.69,.96,s.zoom));
    c.save();
    c.globalAlpha*=ink;
    if(hit>.001){
      const r=2+hit*29;
      const halo=c.createRadialGradient(x,y,r*.65,x,y,r*1.68);
      halo.addColorStop(0,"rgba(248,149,44,.30)");halo.addColorStop(1,"rgba(251,151,48,0)");
      c.fillStyle=halo;c.fillRect(x-r*1.70,y-r*1.70,3.4*r,3.4*r);
      disc(c,x,y,r,"rgba(255,182,53,"+(.88*hit)+")");
      arc(c,x,y,r+.9,r+.9,3.38,5.62,"rgba(255,223,141,"+hit+")",1.2);
    }
    if(mask>.001){
      for(let j=0;j<surveyCuts.length;j++){
        const cut=surveyCuts[j],progress=smooth(4.80+.035*j,5.24+.035*j,t);
        if(progress<=0)continue;
        const pts=cut.map(p=>project([p[0],0,p[1]]));
        const n=(pts.length-1)*progress,i=Math.floor(n);
        const path=pts.slice(0,i+1);
        if(i+1<pts.length)path.push([mix(pts[i][0],pts[i+1][0],n-i),mix(pts[i][1],pts[i+1][1],n-i)]);
        line(c,path,"rgba(234,161,72,"+(.18*mask)+")",3);
        line(c,path,"rgba(250,193,108,"+(.89*mask)+")",1.14);
        const end=path[path.length-1];disc(c,end[0],end[1],1.08,"rgba(255,225,157,"+mask+")");
      }
    }
    const ring=4+3*smooth(4.55,4.8,t)*(1-smooth(5.18,5.53,t));
    arc(c,x,y,ring,ring,0,tau,"#ecb76f",1.0);disc(c,x,y,1.76,"#ffe6a7");
    const tag=smooth(3.15,3.67,t)*(1-smooth(.21,.42,s.zoom))*(1-hit*.77);
    if(tag>.002){
      c.globalAlpha*=tag;
      line(c,[[x+4,y-5],[x+22,y-29],[x+58,y-29]],"#b39162",.8);
      txt(c,"车站",x+27,y-33,12,"#e8d4a3");
    }
    c.restore();
  }
  // The reconstruction front is a section through actual model faces. Empty space
  // above an aisle yields no pixels, while a rib lights up when the cut crosses it.
  function section(c,s,project,mesh){
    const t=s.stationTime;if(t<5.52||t>8.92)return;
    const k=smooth(5.52,8.80,t),x=mix(-36.5,35,k),height=mix(.21,1,smooth(5.56,7.56,t));
    c.save();c.globalAlpha*=smooth(5.52,5.88,t)*(1-smooth(8.50,8.92,t));
    c.globalCompositeOperation="screen";
    for(const offset of [-.48,0]){
      const slice=x+offset;
      c.strokeStyle=offset===0?"#7adcc9":"#308a88";c.lineWidth=offset===0?1.3:.65;
      c.beginPath();
      for(const poly of mesh.polygons){
        if(poly.group===3&&s.camera.roof<.1)continue;
        const ps=poly.ps;
        let first=null;
        for(let i=0;i<ps.length;i++){
          const a=ps[i],b=ps[(i+1)%ps.length];
          if((a[0]>slice)===(b[0]>slice))continue;
          const q=(slice-a[0])/(b[0]-a[0]);
          const pt=project([slice,mix(a[1],b[1],q)*height,mix(a[2],b[2],q)]);
          if(first){c.moveTo(first[0],first[1]);c.lineTo(pt[0],pt[1]);first=null;}else first=pt;
        }
      }
      c.stroke();
    }
    const foot=project([x,.3,5.8]);
    disc(c,foot[0],foot[1],2.35,"#ffd498");
    c.restore();
  }
  function depthScale(c,s,project){
    if(s.stationTime<7.24)return;
    c.save();c.globalAlpha*=smooth(7.24,8.62,s.stationTime);
    const points=[[32,1.1,-10],[32,6.95,-10],[32,14.2,-10]].map(project);
    const dx=32,dy=-8;
    const linePts=points.map(p=>[p[0]+dx,p[1]+dy]);
    line(c,[linePts[0],linePts[2]],"#557672",.8);
    ["站台","站厅","拱顶"].forEach((label,i)=>{
      if(i===2&&!s.camera.roof)return;
      const [x,y]=linePts[i];
      line(c,[[x-5,y+1],[x+5,y-1]],i===2?"#bdc8ae":"#83a39a",.9);
      txt(c,label,x+9,y+2,9,"#a4b7ad");
    });
    c.restore();
  }
  function labels(c,s,project,raw){
    if(s.build<.70)return;c.save();c.globalAlpha*=smooth(.70,1,s.build);
    for(const item of raw){
      if(item.group===3 && s.camera.roof<.8)continue;
      const pos=project(item.p),o=item.o;
      txt(c,item.text,pos[0],pos[1],Math.min(o.size||9,12),o.color||"#a3b9ab",o.align||"center");
    }
    c.restore();
  }
  window.drawStationOverlay=(c,s,project,mesh)=>{
    if(s.cityEntry>0&&s.cityInk>.001)drawDistrict(c,s,project);
    if(s.map>0&&s.ink>.001)drawTransitPlan(c,s,project);
    finder(c,s);routeStamp(c,s,project);address(c,s,project);
    section(c,s,project,mesh);labels(c,s,project,mesh.labels);depthScale(c,s,project);
  };
})();
