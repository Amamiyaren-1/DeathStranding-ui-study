/* MEDA, local recording frames 110–221. Drawing coordinates in this module are
   half of the recording raster; the two map modules use the full native raster. */
(() => {
  "use strict";
  const scene = window.CopyScenes ||= {};
  const TAU = Math.PI * 2;
  const clamp = (n, a=0, b=1) => Math.max(a, Math.min(b, n));
  const blend = (a,b,t) => a+(b-a)*t;
  function key(f, keys) {
    for (let i=1; i<keys.length; i++) {
      const [t,v] = keys[i], [t0,v0] = keys[i-1];
      if (f<=t) return blend(v0,v,clamp((f-t0)/(t-t0)));
    }
    return keys[keys.length-1][1];
  }
  function line(c, x1,y1,x2,y2, color, width=1) {
    c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function ellipse(c,x,y,rx,ry,color,edge,w=1) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,TAU);
    if(color) {c.fillStyle=color; c.fill();}
    if(edge) {c.strokeStyle=edge; c.lineWidth=w;c.stroke();}
  }
  function beam(c,d,col,width=1) {
    c.strokeStyle=col;c.lineWidth=width;c.stroke(new Path2D(d));
  }
  function glow(c,x,y,r,color) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,"rgba(30,70,72,0)");
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function pin(c,x,y,lit=1,chromatic=false,size=3.6) {
    c.save();c.translate(x,y);c.globalAlpha*=lit;
    glow(c,0,0,size*3.5,"rgba(195,227,222,.23)");
    c.fillStyle=chromatic?"rgba(189,126,28,.8)":"rgba(80,164,159,.8)";
    c.save();c.shadowColor=chromatic?"#e6a232":"#a7d5d2";c.shadowBlur=3.5;
    c.fillRect(-size*.22,-size*.61,size*1.25,size*1.18);c.restore();
    c.fillStyle=chromatic?"#4ea9d4":"#afd1d8";
    c.fillRect(-size*.73,-size*.55,size*1.14,size*1.05);
    c.fillStyle="#e8e8d7";c.fillRect(-size*.36,-size*.46,size*.78,size*.88);
    c.restore();
  }
  function hollow(c,x,y,r,color="#e4d9cd") {
    c.save();c.translate(x,y);c.rotate(.082);
    c.strokeStyle="rgba(21,171,186,.70)";c.lineWidth=1.3;c.strokeRect(-r-1,-r,2*r,2*r);
    c.strokeStyle="rgba(212,114,72,.53)";c.strokeRect(-r+1,-r,2*r,2*r);
    c.strokeStyle=color;c.lineWidth=1.15;c.strokeRect(-r,-r,2*r,2*r);
    c.fillStyle="#273639";c.fillRect(-r+.9,-r+.9,2*r-1.8,2*r-1.8);c.restore();
  }
  function type(c,s,x,y,w,font,color) {
    c.save();c.translate(x,y);c.font=font;c.textBaseline="alphabetic";c.fillStyle=color;
    c.scale(w/Math.max(1,c.measureText(s).width),1);c.fillText(s,0,0);c.restore();
  }
  let background;
  function ground(c) {
    if(!background) {
      background=document.createElement("canvas");background.width=2134;background.height=1200;
      const ctx=background.getContext("2d"),data=ctx.createImageData(2134,1200);
      let k=8129;
      for(let y=0;y<1200;y++)for(let x=0;x<2134;x++){
        const i=(y*2134+x)*4;
        k=(Math.imul(1664525,k)+1013904223)>>>0;
        const central=Math.exp(-Math.pow((x-1000)/670,4));
        const weave=central*(Math.sin(x*1.53)*2.9+Math.cos(x*.055+y*.0018)*.7);
        const light=24-central*2.8+weave+(k/4294967296-.5)*1.0;
        data.data[i]=light+central*Math.sin(x*1.3)*1.2;
        data.data[i+1]=light;data.data[i+2]=light+central*1.5;data.data[i+3]=255;
      }
      ctx.putImageData(data,0,0);
    }
    c.drawImage(background,118.5,0,1067,600);
  }
  const centerTrack=[[110,661],[124,661],[125,665],[126,723],[127,963],[128,1008],[129,1014],[130,1019],[131,1021],[132,1022.6],[133,1023]];
  const longDegrees=[[110,202.5],[111,200],[113,200],[116,202],[119,203],[125,203],[126,204],[127,205],[132,205],
    [133,25.5],[134,41.5],[135,47],[136,48],[138,46.5],[140,43.5],[142,42],[144,41],[156,41],
    [157,226],[158,221],[159,219.5],[161,219.5],[162,221.5],[164,222],[166,224.5],[168,225],[180,225],
    [181,258.5],[182,319],[183,325],[184,327.5],[185,327.5],[186,327],[188,323],[190,320.5],[192,319],[204,319],
    [205,272],[206,229.5],[207,215],[208,208.5],[209,209],[210,210],[211,212],[212,215.5],[213,217],[214,218],[216,219.5]];
  const shortDegrees=[[110,82],[111,63.5],[113,60.5],[116,63.5],[119,66],[125,66],[127,69.5],[132,70.5],
    [133,132],[134,134],[135,136.5],[138,136.5],[141,135],[156,135],[157,6.5],[158,2.5],[159,1.5],[161,1],[163,2],
    [165,2.5],[168,3.5],[180,3.5],[181,257],[182,243],[185,243],[187,245.5],[191,247.5],[204,247.5],
    [205,296],[206,299],[207,300],[208,299],[210,297],[212,295],[216,294]];
  function spin(c,f,dx,dy,travel) {
    const lg=key(f,longDegrees)*Math.PI/180, sh=key(f,shortDegrees)*Math.PI/180;
    // The swept arc runs between the two sockets. It grows in interrupted strokes.
    const rx=blend(61,79,travel),ry=blend(63,73,travel);
    function at(theta,len) {return [dx+Math.cos(theta)*len,dy+Math.sin(theta)*len];}
    const radius=ang=>1/Math.hypot(Math.cos(ang)/rx,Math.sin(ang)/ry);
    const longAnchor=at(lg,radius(lg)),shortAnchor=at(sh,radius(sh));
    const arcStart=Math.atan2((longAnchor[1]-dy)/ry,(longAnchor[0]-dx)/rx);
    const arcEnd=Math.atan2((shortAnchor[1]-dy)/ry,(shortAnchor[0]-dx)/rx);
    const reverse=Math.atan2(Math.sin(arcEnd-arcStart),Math.cos(arcEnd-arcStart))<0;
    if(f>=121) {
      c.save();const partial= f===207?.67:f>=157 ? ([.88,.69,.58,.86,.21,1,.73,1,1,1,1,1][(f-157)%12]) : 1;
      const end=arcStart+Math.atan2(Math.sin(arcEnd-arcStart),Math.cos(arcEnd-arcStart))*partial;
      c.beginPath();c.ellipse(dx,dy,rx,ry,0,arcStart,end,reverse);c.strokeStyle="#164b5c";c.lineWidth=2.1;c.stroke();
      c.beginPath();c.ellipse(dx-.7,dy-.35,rx,ry,0,arcStart,end,reverse);c.strokeStyle="#28768b";c.lineWidth=.7;c.stroke();c.restore();
    }
    const longLength=blend(206,231+12*Math.cos(lg)-7*Math.sin(lg),travel);
    const shortLength=blend(102,115+7*Math.cos(sh),travel);
    const armAlpha=({124:.08,125:.27,130:.05,148:.08,153:.1,155:.12,172:.05,173:.38,179:.025,196:.05,197:.42,202:.035,221:.46})[f]??1;
    const distal=at(lg,longLength);
    const shortTip=at(sh,shortLength);
    const ray=(angle,length,start,color,lit)=>{
      const a=at(angle,start), b=at(angle,length);
      c.save();c.globalAlpha*=lit;c.shadowBlur=3.2;c.shadowColor="rgba(45,158,164,.48)";
      const g=c.createLinearGradient(...a,...b);g.addColorStop(0,"rgba(40,122,119,.37)");g.addColorStop(.36,color);g.addColorStop(.73,"#19b9b6");g.addColorStop(1,"#2e7c78");
      line(c,...a,...b,"rgba(26,162,167,.13)",5);line(c,a[0]+.8,a[1],b[0]+.8,b[1],"rgba(39,102,185,.56)",2.65);line(c,...a,...b,g,2.24);c.restore();
    };
    ray(lg,longLength,blend(39,42,travel),"#0bbeb8",armAlpha);
    ray(sh,shortLength,0,"#14aba8",f<157?.46:1);
    hollow(c,...longAnchor,3.4);hollow(c,...shortAnchor,3.45);
    pin(c,...distal,armAlpha<.15?.67:1,longAnchor[0]>dx,4.5);
    pin(c,...shortTip,f<133?.12:.95,shortAnchor[0]>dx,4.4);
  }
  // Two independently varying signals, attached by a square socket to each CRV readout.
  function trace(c,f,baseX,baseY,scale,lower) {
    const positions=lower ? [[110,36],[120,38],[132,53],[137,21],[145,41],[151,44],[157,54],[168,32],[179,17],[192,38],[202,53],[205,55],[207,39],[211,50],[221,33]]
      : [[110,4],[114,21],[121,41],[126,35],[128,31],[135,9],[139,14],[145,7],[151,19],[156,10],[162,38],[172,11],[179,23],[188,26],[194,10],[203,35],[207,65],[210,29],[215,8],[221,10]];
    const amp=key(f,positions);
    const start=lower?-42:-135,end=lower?132:132;
    const period=lower?132:135;
    const yAt=x=>(lower?1:-1)*amp*(.5+.5*Math.cos(Math.PI*(x-(lower?38:0))/period))**2 + (lower?.033:.082)*x;
    c.save();c.translate(baseX,baseY);c.scale(scale,1);
    for(let x=start;x<=end;x+=4.6) {
      const y=yAt(x), a=clamp(.32+.45*Math.sin((x-start)/(end-start)*Math.PI),0,1);
      c.fillStyle=lower?'rgba(188,148,73,'+a+')':'rgba(62,180,163,'+a+')';
      c.fillRect(x,y,1.9,1.85);
      c.fillStyle='rgba(15,143,153,'+(a*.6)+')';c.fillRect(x-1.1,y+3,1.85,1.8);
      if(lower&&f>=128&&x%9.2<4.6) {
        const offset=9+15*Math.cos((x-40)/48)+4*Math.sin(f*.26);
        c.fillStyle="rgba(47,132,117,.63)";c.fillRect(x+2,y+offset,1.65,1.8);
      }
      if(amp>24){c.fillStyle=lower?"#574936":"#2d5860";c.fillRect(x,y+5,1,1.2);}
    }
    const x=lower?34:0, y=yAt(x);line(c,x,y,x-.8,0,"#28747a",.95);
    if(!lower) {line(c,x,0,x+26,-29,"#1d9397",1.1); line(c,x,0,x+13,-27,"#227278",1);line(c,x+15,-29,x+23,-29,"#2ac0b5",1.5);}
    else {line(c,x,0,x+30,23,"#286e75",1.1);line(c,x+15,21,x+25,21,"#209ca1",1.6);}
    hollow(c,x,y,3.6,"#8fada9");c.restore();
  }
  function badge(c,x,y,rot,scale,label,value,f,lower) {
    c.save();c.translate(x,y);c.transform(scale,rot,lower?-.06:-.045,1,0,0);
    c.shadowColor="rgba(22,160,159,.43)";c.shadowBlur=5;
    const plate=c.createLinearGradient(0,0,100,0);plate.addColorStop(0,"rgba(13,90,98,.91)");plate.addColorStop(.63,"rgba(42,115,118,.70)");plate.addColorStop(1,"rgba(23,64,68,.18)");
    c.fillStyle=plate;c.fillRect(0,0,82,32);line(c,0,0,81,0,"#2b6873",.8);line(c,0,0,0,32,"#317683",.9);
    const band=c.createLinearGradient(11,0,142,0);band.addColorStop(0,"#198187");band.addColorStop(.68,"#2a91a7");band.addColorStop(.85,"#298c99");band.addColorStop(1,"rgba(10,108,73,0)");
    c.fillStyle=band;c.fillRect(1,22,137,10);
    c.shadowColor="rgba(112,213,214,.75)";c.shadowBlur=3;
    const textY=lower?19.6:18;
    type(c,label,lower?6.0:5.0,textY+.32,71,'bold 10.8px Arial,sans-serif',lower?"#9b895c":"#477b79");
    type(c,label,lower?2.65:3.5,textY-.23,71,'bold 10.8px Arial,sans-serif',"#3b8d9e");
    const ink=c.createLinearGradient(3,0,76,0);
    ink.addColorStop(0,"#cad7cf");ink.addColorStop(1,lower?"#87aeb1":"#b7d0c8");
    type(c,label,4,textY,71,'bold 10.8px Arial,sans-serif',ink);
    type(c,"DEVIATION",3,28,42,'bold 7.4px Arial,sans-serif',"#48b5b4");
    type(c,"- VAR ["+value+"]",46,28,72,'bold 7.2px Arial,sans-serif',"#9bd2d0");
    c.restore();
  }
  const leftLines=["SYS :: [ code:AZ ] • DATA_CHK : SYS_LINK :: SENTINEL / VERIFY", "COM :: OPEN PORT / TX-V :: FRAME_SYNC", "KEY_AUTH :: VTX_01 :: COORD TRANSFORM ALL REF",
    "SYS :: [MEDA] • MISSION :: LIVE", "DATA :: COORDINATES + READ_LINK"];
  const protocol=["PROTOCOL : [code:AZ] • ACCESS / UNIT → SAFE_TRANSMIT :: CTS", "• READY / VECTOR :: V18.29 • [NO_GHOST]", "RDC / SORT_ID :: AUTH / TRUE | INTEGRITY :: MAINFRAME R.5"];
  function technical(c,lines,x,y,width,tilt,bright=false) {
    c.save();c.translate(x,y);c.transform(1,tilt,-.02,1,0,0);
    lines.forEach((s,i)=>type(c,s,i%2*1.5,i*10,width*[.92,.73,1,.53,.5][i],
       'bold 4.85px Arial,sans-serif',i===0&&bright?"#457478":"#204b51"));c.restore();
  }
  const azWord=new Path2D("M13 -16H6Q1 -16 1 -12V-4Q1 0 6 0H14 "+
    "M21 -16H30Q33 -16 33 -12V-4Q33 0 29 0H21Q18 0 18 -4V-12Q18 -16 21 -16Z "+
    "M51 -26V0H41Q37 0 37 -4V-12Q37 -16 42 -16H50 "+
    "M72 -1H61Q57 -1 57 -5V-12Q57 -16 61 -16H68Q72 -16 72 -12V-8H58 "+
    "M79 -15V-12 M79 -4V-1 M85 0L93 -22H98L105 0 M88 -7H102 "+
    "M108 -21H123L108 0H123");
  function codeWord(c,x,y,width,slant) {
    c.save();c.translate(x,y);c.transform(width/123,slant,0,1,0,0);
    c.lineJoin="round";c.lineCap="square";c.lineWidth=2.6;c.strokeStyle="#20554e";
    c.shadowColor="rgba(27,130,111,.36)";c.shadowBlur=2.3;c.stroke(azWord);
    c.translate(-1.2,-.15);c.strokeStyle="rgba(21,88,98,.43)";c.lineWidth=1.45;c.stroke(azWord);c.restore();
  }
  function dial(c,f) {
    const x=key(f,centerTrack), t=clamp((x-661)/362), y=blend(261,275.5,t);
    const satX=blend(585,916.5,t),satY=blend(389.2,405.8,t);
    // Original horizontal sweep remains attached to the instrument during its translation.
    const baseX=blend(538.7,869,t),baseY=blend(331.1,338,t);
    const ex=blend(1071,1410,t),ey=blend(360.5,421,t);
    const controlX=blend(793,1150,t),controlY=blend(320,365,t);
    const lineGrad=c.createLinearGradient(baseX,baseY,ex,ey);lineGrad.addColorStop(0,"#247c7a");lineGrad.addColorStop(.47,"#419b9a");lineGrad.addColorStop(1,"#357b76");
    const blade='M'+baseX+' '+baseY+' Q'+controlX+' '+(controlY-1)+' '+ex+' '+(ey-1.3)+' L'+ex+' '+(ey+2.2+3*t)+' Q'+controlX+' '+(controlY+2.2+4*t)+' '+baseX+' '+baseY+'Z';
    c.save();c.shadowColor="rgba(35,152,144,.56)";c.shadowBlur=3;c.fillStyle=lineGrad;c.fill(new Path2D(blade));c.restore();pin(c,ex,ey,1,true);
    if(f<123) {
      c.save();c.globalAlpha=f<=110?.35:f<=114?.08:f===115?.46:.12;
      c.beginPath();c.ellipse(738,283,184.8,184.5,.02,0,TAU);c.strokeStyle="#277482";c.lineWidth=1.1;c.stroke();c.restore();
    }
    const rx=blend(48.4,59.3,t),ry=blend(49.6,57.0,t);
    ellipse(c,x-4*t,y,rx+1.6,ry+.5,"rgba(32,79,76,.19)","#263737",1.1);
    ellipse(c,x-4*t,y,rx,ry,"rgba(19,69,65,.81)","#3c5550",1.1);
    line(c,satX,satY,x,y,"#446d77",1.8);line(c,satX,satY,x,y,"#a2a99f",.85);
    ellipse(c,satX,satY,blend(16.6,19,t),blend(16.5,17.8,t),"rgba(32,113,109,.80)","#497c77",1.25);
    ellipse(c,satX,satY,4.8,4.9,null,"#8ccac4",1);
    spin(c,f,x,y,t);
    ellipse(c,x,y,blend(4.6,6,t),blend(4.5,5.6,t),"#252d33","#b9a28e",1.1);
    ellipse(c,x-1,y,blend(4.6,6,t),blend(4.5,5.6,t),null,"rgba(71,164,169,.64)",.8);
    trace(c,f,blend(581,912.7,t),blend(330,341.5,t),blend(.68,1,t),false);
    trace(c,f,blend(616,942,t),blend(331,340.6,t),blend(.70,1,t),true);
    const value=(12.409+Math.round((f-110)/4)*1.731).toFixed(3);
    badge(c,blend(614,953,t),blend(276,288,t),blend(.035,.087,t),blend(.74,1,t),"CRV :: ID / -02",value,f,false);
    badge(c,blend(674,1019,t),blend(332,357,t),blend(.05,.128,t),blend(.78,1.09,t),"CRV :: ID / -11",value,f,true);
    const codeX=f<131?x+58*(1-t)+67*t:866.5,codeY=f<131?blend(313.8,346,t):273.4;
    codeWord(c,codeX,codeY,f<131?blend(108,121,t):121.5,f<131?blend(.045,.09,t):.048);
    if(f<131) technical(c,protocol,codeX+118,codeY-13,274,.082);
    else if(f>=133)technical(c,protocol,700.5,251.5,161,.02,true);
    if(f<146){c.save();c.globalAlpha*= f===135?.14:f===133?.57:1; technical(c,f<119?leftLines.slice(0,3):leftLines,blend(337,591,t),blend(356,342,t),blend(125,203,t),blend(-.095,.005,t),f>119);c.restore();}
  }
  const light=(f)=>[.9,.46,.3,.62,1,.95,.23,.4,.26,1,1,.39][(f-110)%12];
  // Acquisition-grid cells share a canted lattice. Each list is one reading.
  const lamps = [
    [[0,0],[1,0],[0,1],[1,1],[-1,2],[-2,2],[-1,3],[-2,3],[-3,4]],
    [[-1,0],[-2,0],[-1,1],[2,2]],
    [[-1,-1],[0,0],[1,0],[-1,0],[-2,0],[0,1],[-1,1],[-2,1],[2,2],[-2,2],[0,3],[-1,3]],
    [[-1,0],[-2,0],[-1,1],[-2,1],[0,2],[-2,2],[-3,2],[-4,2],[0,3],[-3,3],[1,4]],
    [[-1,0],[-2,0],[-1,1],[-2,1],[2,2],[-1,2],[-2,2],[1,3],[-1,3]],
    [[1,0],[1,2],[1,3],[-1,4],[-2,4]]
  ];
  function lampGrid(c,f) {
    const ix = f<=112?0:f===113||f===120?-1:f===114?1:f<=116?2:f<=118?3:f===119?4:5;
    if(f===110||f===113||f===114) {
      glow(c,335,143,9,"rgba(12,191,175,.27)");
      c.fillStyle="#239c91";c.fillRect(332.7,141.3,4.3,3.7);
    }
    if(ix<0)return;
    const x0=key(f,[[110,279.4],[124,279.4],[125,284],[126,352],[127,513]]);
    const y0=key(f,[[110,271],[124,271],[125,270.5],[126,266.5],[127,259]]);
    const step=key(f,[[110,19.4],[125,19.4],[126,18.5],[127,15.8]]);
    const drop=key(f,[[110,18.2],[125,18.2],[126,17.6],[127,16.3]]);
    for(const [u,v] of lamps[ix]){
      const x=x0+u*step+v*1.4,y=y0-u*1.55+v*drop;
      glow(c,x-2,y,15,"rgba(0,233,191,.29)");
      ellipse(c,x-4.6,y,3.7,3.5,"rgba(16,137,115,.49)");
      c.save();c.shadowColor="#13a894";c.shadowBlur=5.1;
      ellipse(c,x,y,3.53,3.28,"#1dc4b2");ellipse(c,x+.5,y,1.82,1.95,"#22dedd");c.restore();
    }
  }
  function datum(c,f) {
    if(f<128)lampGrid(c,f);
    if(f>=127&&f<=128){
      c.save();c.shadowColor="#10a69a";c.shadowBlur=5;
      line(c,f===127?364:464,f===127?269:201,f===127?425:522,f===127?266:200,"#16bdae",3.4);
      line(c,490, f===127?353:409,564,f===127?348:405,"#23b2ab",3.6);c.restore();
    }
    if(f<122)return;
    const cx=key(f,[[122,363],[124,364],[125,369],[126,419],[127,571],[128,595],[129,598],[130,600],[132,601.3]]);
    const cy=key(f,[[122,341],[125,344],[126,339],[127,332],[128,329],[132,329]]);
    const tipX=key(f,[[122,648],[124,648],[125,652],[126,700],[127,864],[128,879],[129,883],[130,885],[132,887.4]]);
    const tipY=key(f,[[122,146],[125,146],[126,139],[127,148],[128,168],[132,170.1]]);
    const footX=key(f,[[122,648],[125,651],[126,695],[127,837],[128,862],[132,870.6]]);
    const footY=key(f,[[122,498],[125,497],[126,491],[127,492],[128,494],[132,494.8]]);
    c.save();c.setLineDash([5.7,3.35]);
    const factor=f===122?.01:f===123?.36:f===124?.72:1;
    c.globalAlpha*=factor;
    beam(c,'M'+cx+' '+cy+' Q'+(cx+(tipX-cx)*.65)+' '+(cy-7)+' '+tipX+' '+tipY,"#287d76",1.05);
    beam(c,'M'+cx+' '+cy+' Q'+(cx+(footX-cx)*.65)+' '+(cy+6)+' '+footX+' '+footY,"#28776f",1.03);c.restore();
    const l=light(f);pin(c,tipX,tipY,l,false,3.4);pin(c,footX,footY,l,false,3.5);
    if(f>=127) {
      const vx=key(f,[[127,570],[128,595],[129,598],[132,600.3]]),bottom=key(f,[[127,473],[128,499],[129,495],[132,492.4]]);
      const top=key(f,[[127,454],[128,344],[129,232],[130,228],[131,236],[132,237.5]]);
      line(c,vx,top,vx+2.7,bottom,"#1b555b",2.2);
      line(c,vx,top,vx+2.7,bottom,"#51a39c",.75);
      if(f>=129)pin(c,vx,top,.75+.22*l,false,3.7);
      pin(c,vx+2.7,bottom,.77+.22*l,false,3.7);
    }
    if(f>=129&&f!==130) {
      const p=new Path2D('M118.5 376.7 Q380 331.4 601.3 328.4 L600.8 330 Q365 336.1 118.5 382.1Z');
      const g=c.createLinearGradient(118,380,604,330);g.addColorStop(0,"#276e6a");g.addColorStop(.62,"#3a938a");g.addColorStop(1,"#2b948d");
      c.fillStyle=g;c.globalAlpha*=f===132?.57:1;c.fill(p);
      beam(c,'M119 379.9 Q380 333.5 601 329.1',"rgba(40,156,153,.6)",.9);
    }
  }
  let lens;
  function projectedDial(c,f) {
    if(!lens) {
      lens=document.createElement("canvas");
      lens.width=1304;lens.height=600;
    }
    const q=lens.getContext("2d");
    q.clearRect(0,0,lens.width,lens.height);
    dial(q,f);
    c.save();c.globalAlpha=.86;c.drawImage(lens,0,0);
    c.globalCompositeOperation="lighter";c.globalAlpha=.20;
    c.drawImage(lens,1.05,0);c.globalAlpha=.12;c.drawImage(lens,-.9,.28);
    c.restore();
  }
  function indexAt(seconds) {
    const index=window.CopyTiming?.meda;
    if(!index)return clamp(Math.round(seconds*90000/3706.55),110,221);
    let a=0,b=index.frames.length;
    while(a+1<b){const m=(a+b)>>1;if(index.frames[m]<=seconds+.000002)a=m;else b=m;}
    return a+index.first;
  }
  scene.meda=function(c,sourceSeconds,layers={}) {
    const f=indexAt(sourceSeconds);
    c.save();c.fillStyle="#000";c.fillRect(0,0,2608,1200);
    c.beginPath();c.rect(237,0,2134,1200);c.clip();
    c.save();c.scale(2,2);ground(c);c.restore();
    if(scene.medaIntro)scene.medaIntro(c,sourceSeconds,layers);
    if(layers.datum!==false){c.save();c.scale(2,2);datum(c,f);c.restore();}
    if(scene.medaMap)scene.medaMap(c,sourceSeconds,layers);
    if(layers.dial!==false){c.save();c.scale(2,2);projectedDial(c,f);c.restore();}
    c.restore();
  };
})();
