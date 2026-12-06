/* MEDA – ROLLBACK, from the f129 wordmark to the f195 dot exposure.
   The Grayridge handoff continues on the same clock. Coordinates below
   use the half-resolution recording including its side margins. */
(() => {
  "use strict";
  const contact=610, lead=760, frameMs=41.184;
  const at=n=>lead+(n-129)*frameMs;
  const pulseAt=lead-23;
  const duration=at(218);
  const tileW = 960, tileH = 980;
  const tau = Math.PI*2;
  const clamp = value => Math.max(0, Math.min(1, value));
  function ease(value) { const t = clamp(value); return t*t*(3-2*t); }

  // The three lines have different tangents. Only the upper and lower branches
  // end in a light. The long line from the left narrows as it reaches the map.
  const upper = new Path2D("M606 329.7 C654 329 702 317 740 298 C799 271 851 229 887 170");
  const lower = new Path2D("M606 330.3 C654 330 694 339 735 359 C792 386 841 438 871 495");
  const branches=[upper,lower];
  const approach = new Path2D("M90 382.3 C259 353.1 432 331 601 329 L601 330.2 C432 333 259 355.6 90 387.4 Z");
  const rail = new Path2D("M869 338 C975 345 1103 361 1206 380 L1206 386 C1091 363 973 346 869 339 Z");
  const numbers = [[381,202,133],[306,273,129],[350,289,135],[465,353,129],[408,418,132]];
  const word = [.54,0,.55,.58,.63,.55,.72,.65,.90,1,0,.95,.98,.93,.84,.63,.28];
  const dotSize = [1.05,0,1.12,1.18,1.28,1.27,1.33,1.5,2.35,3.15,0,3.08,3.12,3.02,2.97,2.85,2.7];
  // The f174 outline also isolates the roads that stay lit as the blue recedes.
  const district=new Path2D("M540 62 L560 62 582 67 596 71 624 84 635 84 665 73 678 85 667 101 660 127 642 133 620 163 612 193 594 219 592 249 584 260 582 285 586 297 594 292 602 279 601 264 608 248 618 244 637 215 642 223 634 233 640 247 652 260 668 250 676 257 676 272 662 290 646 296 627 304 606 323 604 341 593 344 576 359 556 359 545 352 528 352 516 364 484 361 467 374 473 353 477 337 484 328 481 322 468 315 472 295 489 289 509 273 519 274 522 268 546 264 554 270 562 257 552 238 552 225 560 218 562 197 574 174 588 152 582 142 568 132 552 122 542 111 526 107 528 87 534 79 530 64 Z");
  // The f149 terrain matte, including the inlet on the upper right. Its
  // central road fork is the registration point for the push into Grayridge.
  const extent=new Path2D("M670 75 L656 75 636 82 625 84 570 64 534 58 474 64 445 72 427 80 377 67 306 138 301 146 301 150 316 188 317 196 304 239 300 294 307 349 334 410 326 448 332 462 328 477 322 487 324 500 336 508 352 513 357 520 364 521 372 519 378 512 385 511 394 504 406 507 440 492 448 491 486 498 526 500 594 490 627 476 666 484 730 424 728 406 723 396 723 387 729 372 735 367 734 360 738 352 736 344 745 294 744 281 747 270 743 260 744 252 739 227 726 192 730 176 714 170 699 149 684 148 673 152 660 166 646 190 642 202 634 210 631 222 618 238 610 242 602 263 598 266 590 260 593 251 594 222 611 200 612 189 620 180 618 170 640 137 646 132 658 126 660 116 677 90 676 82 Z");
  const junction={x:577,y:301};
  const mix=(a,b,t)=>a+(b-a)*t;
  const ramp=(v,a,b)=>ease((v-a)/(b-a));

  function stroke(ctx, path, color, width=1) {
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke(path);
  }
  function line(ctx, x1,y1, x2,y2, color, width=1) {
    ctx.strokeStyle=color; ctx.lineWidth=width;
    ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  }
  function circle(ctx,x,y,r,fill,edge,width=1) {
    ctx.beginPath(); ctx.arc(x,y,r,0,tau);
    if (fill) {ctx.fillStyle=fill;ctx.fill();}
    if (edge) {ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();}
  }
  function gradient(ctx,x1,y1,x2,y2,stops) {
    const paint=ctx.createLinearGradient(x1,y1,x2,y2);
    for (const [at,color] of stops) paint.addColorStop(at,color);
    return paint;
  }
  function lightSprite(gold) {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d"), glow=ctx.createRadialGradient(32,32,0,32,32,32);
    const colors=gold ? ["#ffdc82","#ffc34b","rgba(255,161,34,.94)","rgba(255,115,16,.20)","rgba(246,89,16,.045)"]
                      : ["#fffdf4","#e5fff8","rgba(194,255,246,.86)","rgba(107,237,225,.23)","rgba(95,209,216,.06)"];
    for (const [i,at] of [0,.105,.17,.27,.55].entries()) glow.addColorStop(at,colors[i]);
    glow.addColorStop(1,"transparent");ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
    return canvas;
  }
  const gold=lightSprite(true), white=lightSprite(false);
  function point(ctx,x,y,strength=1) {
    ctx.save();ctx.globalAlpha*=strength;
    ctx.drawImage(white,x-10,y-12,20,24);
    line(ctx,x-.45,y-2.2,x+.35,y+2.1,"rgba(239,255,247,.85)",1.1);
    ctx.restore();
  }
  function tile(ctx,atlas,index,opacity=1) {
    ctx.save();ctx.globalAlpha*=opacity;
    ctx.drawImage(atlas,index%3*tileW,Math.floor(index/3)*tileH,tileW,tileH,280,46,480,490);
    ctx.restore();
  }
  function geography(ctx,atlas,n) {
    if (n===133 || n===135) {tile(ctx,atlas,0,n===133 ? .44 : .98);return;}
    if (n<136) return;
    if (n<=142) {tile(ctx,atlas,1);return;}
    if (n===143) {tile(ctx,atlas,2,.88);return;}
    if (n<=145) {
      tile(ctx,atlas,3);
      if (n===145) tile(ctx,atlas,5,.14);
      return;
    }
    tile(ctx,atlas,4,[.72,.81,.9,1][Math.min(3,n-146)]);
    ctx.save();ctx.globalCompositeOperation="screen";
    tile(ctx,atlas,5,[.68,.80,.91,1][Math.min(3,n-146)]);ctx.restore();
  }
  function drawDistrict(ctx,atlas,frame) {
    const n=Math.floor(frame);
    if (n<173) {geography(ctx,atlas,n);return;}
    if (n>=178) return; // The same atlas is now drawn through the moving map aperture.
    const blue=n===174 || n===176 || n===177;
    tile(ctx,atlas,4,blue?.56:.86);
    tile(ctx,atlas,5,blue?.78:1);
    if (blue) {
      ctx.save();ctx.clip(district);
      ctx.fillStyle="rgba(0,151,207,.85)";ctx.fill(district);
      tile(ctx,atlas,5,.58);
      ctx.restore();stroke(ctx,district,"rgba(76,207,245,.72)",1);
    }
  }

  function createFocusCard(grid) {
    // The rim, lettering and coordinate strip have different light spreads.
    // Bake the light at fourfold resolution, then composite each exposure
    // independently; the road visible through the glass is still live.
    const ratio=4, margin=16;
    function layer(w,paint) {
      const image=document.createElement("canvas");
      image.width=(w+40+2*margin)*ratio;image.height=(42+2*margin)*ratio;
      const g=image.getContext("2d");
      g.setTransform(ratio,0,0,ratio,margin*ratio,margin*ratio);paint(g);
      return image;
    }
    function glow(g,color,blur) {g.shadowColor=color;g.shadowBlur=blur*ratio;}
    function label(w,text) {
      return layer(w,g=>{
        g.font="500 10.6px Arial, sans-serif";g.fillStyle="rgba(236,255,251,.97)";
        glow(g,"rgba(160,255,241,.78)",2);g.fillText(text,5,20,w-10);
      });
    }
    function face(w,title,coords) {
      const glass=layer(w,g=>{
        g.fillStyle=gradient(g,0,38,w,0,[[0,"rgba(13,69,77,.43)"],[.44,"rgba(47,129,134,.45)"],[1,"rgba(60,150,157,.33)"]]);
        g.fillRect(0,0,w,40);
        g.fillStyle=gradient(g,0,0,0,40,[[0,"rgba(109,220,225,.14)"],[.50,"rgba(170,249,233,.055)"],[1,"rgba(12,70,88,.12)"]]);
        g.fillRect(0,0,w,40);
        g.fillStyle="rgba(166,237,226,.026)";
        for (let col=2;col<w;col+=2.65) g.fillRect(col,1,.43,38);
        g.strokeStyle="rgba(94,216,224,.50)";g.lineWidth=.63;
        glow(g,"rgba(67,224,233,.64)",2.3);g.strokeRect(.35,.35,w-.7,39.3);
      });
      const strip=layer(w,g=>{
        const left=w-30, size=68;
        g.textAlign="right";g.font="500 6.8px Arial, sans-serif";g.fillStyle="rgba(224,248,244,.94)";
        glow(g,"rgba(162,237,229,.59)",1.4);g.fillText("VIEW_COORDS ›",left-3.2,32.2);
        g.fillStyle=gradient(g,left,23,left+size,34,[[0,"rgba(220,245,241,.92)"],[.66,"rgba(249,253,244,.98)"],[1,"rgba(255,253,247,.95)"]]);
        glow(g,"rgba(241,255,249,.84)",8);g.fillRect(left,23.9,size,10);
        glow(g,"rgba(237,255,249,.64)",1.8);g.fillRect(left,24,size,9.7);
        glow(g,"transparent",0);g.textAlign="left";g.font="500 7.15px Arial, sans-serif";
        g.fillStyle="rgba(39,65,70,.91)";g.fillText(coords,left+3.4,31.7);
      });
      return {w,glass,strip,heading:label(w,title)};
    }
    const overview=face(164,"[200] FOCUS · [DISTRICT]","(R-02)");
    const pass=face(136,"[R-02] FOCUS · [GRAYRIDGE]","("+grid+")");
    const first=["FOCUS","FO","[200] FOCUS"].map(text=>label(overview.w,text));
    function expose(ctx,image,level=1) {
      if (!level) return;
      ctx.save();ctx.globalAlpha*=level;
      ctx.drawImage(image,-margin,-margin,image.width/ratio,image.height/ratio);ctx.restore();
    }
    return function drawCard(ctx,frame,view) {
      const n=Math.floor(frame);
      if (n<151 || n>=214) return;
      const face=n>=178 ? pass : overview;
      const size=view.compact ? Math.min(1.6,Math.max(1,1/view.k)) : 1;
      const room=(view.w-view.x)/view.k;
      // Keep the top left corner fixed when the district title changes to the
      // shorter site title, including when the wider card has to fit a phone.
      const x=Math.min(615,room-(overview.w+45)*size),y=x<604 ? 365 : 338;
      ctx.save();ctx.globalAlpha*=1-ramp(frame,205,214);
      const leadX=Math.max(x+5,Math.min(603,x+face.w*size-5));
      line(ctx,603,333,leadX,y+4,"rgba(98,221,214,.49)",.65);
      ctx.translate(x,y);ctx.scale(size,size);ctx.transform(1,.024,.008,1,0,0);
      expose(ctx,face.glass,[0,0,.98,0,.41,.94,.12,.96,.57,.91][n-151] ?? 1);
      expose(ctx,first[n-151] || face.heading,n===157?.24:1);
      if (n>=156) expose(ctx,face.strip,n===157 || n===178 || n===180?.09:n===159?.47:1);
      ctx.restore();
    };
  }
  function wordmark(ctx,n) {
    const i=n-129, brightness=word[i];
    if (!brightness) return;
    const drift=n<133 ? (133-n)*1.4 : 0;
    ctx.save();ctx.globalCompositeOperation="lighter";
    for (const dot of window.MedaDots) {
      const fragment=n>=142 ? dot[n-142+2] : 1;
      if (!fragment) continue;
      const size=10.7*dotSize[i], x=dot[0]-drift, y=dot[1];
      ctx.globalAlpha=brightness*fragment;
      ctx.drawImage(gold,x-size/2,y-size/2,size,size);
    }
    ctx.restore();
  }
  function mapGuides(ctx,n) {
    ctx.save();
    const edge=gradient(ctx,90,0,603,0,[[0,"transparent"],[.11,"rgba(30,194,197,.45)"],
      [.56,"rgba(30,226,222,.87)"],[1,"rgba(64,222,214,.91)"]]);
    ctx.fillStyle=edge;ctx.fill(approach);
    const filament=gradient(ctx,602,0,877,0,[[0,"rgba(36,168,164,.18)"],[.37,"rgba(33,174,170,.56)"],[1,"rgba(54,190,178,.79)"]]);
    for (const path of branches) {
      stroke(ctx,path,filament,1.05);
      ctx.setLineDash([4.2,4.4]);ctx.lineDashOffset=-(n-129)*.25;
      stroke(ctx,path,"rgba(112,233,208,.55)",.75);ctx.setLineDash([]);
    }
    point(ctx,887,170,n===130 ? .35 : 1);point(ctx,871,495,n%4===0 ? .55 : .95);
    const reg=gradient(ctx,598,237,604,493,[[0,"rgba(111,230,223,.93)"],
      [.35,"rgba(46,204,207,.79)"],[.75,"rgba(44,206,211,.8)"],[1,"rgba(135,247,237,.95)"]]);
    line(ctx,600,238,601,319,reg,1.1);line(ctx,601,340,603,492,reg,1.15);
    point(ctx,600,238);point(ctx,603,492);
    for (const [x,y,first] of numbers) {
      if (n<first) continue;
      ctx.save();ctx.translate(x,y);ctx.transform(1,-.065,.015,1,0,0);
      let tail=gradient(ctx,-23,0,-4,0,[[0,"transparent"],[.72,"rgba(0,204,181,.47)"],[1,"rgba(71,255,226,.91)"]]);
      ctx.fillStyle=tail;ctx.fillRect(-22,-1,16,4.1);
      ctx.fillStyle="rgba(223,254,247,.95)";ctx.font="600 8.5px Arial, sans-serif";ctx.fillText("200-",-6,3);
      ctx.restore();
    }
    if (n>=135) {
      line(ctx,709,104,725,87,"rgba(42,183,211,.67)",1);
      line(ctx,702,106,708,112,"rgba(39,158,194,.62)",1);
    }
    ctx.restore();
  }
  function consoleText(ctx,n) {
    const lines=["IMPORT : [code:AZ]  •  DATA_LINE / REG_SET   STATE: BEGIN_QUERY",
      "STG_MAP  ///  STG : PRMV / REALTIME : TRUE", "USER_AUTH : VTB_0  ::  SESSION / READ_LINK",
      "IO :: [MEDA]  •  SESSION > LIVE", "DATA_VA :: GRANTED > READ_LINK"];
    ctx.save();ctx.font="500 4.9px 'Segoe UI', sans-serif";
    if (n<146) {
      ctx.globalAlpha*=n===145 ? .41 : .9;
      lines.forEach((text,i)=>{
        ctx.fillStyle=i===2?"rgba(39,215,207,.84)":"rgba(48,158,192,.65)";
        ctx.fillText(text,593,342+i*9.35);
      });
    }
    ctx.restore();
  }
  // The long outer pointer changes sector in one or two frames, then springs
  // back by a few degrees. A separate, shorter hand marks the previous sector.
  const sectors=[
    [39,70],[-136,3],[-40,-111],[-153,-64],[-84,-20],[-24,62],[39,121],[-136,171],
  ];
  const handStart=133, handPeriod=1000, dockBeat=3;
  const handTime=frame=>(frame-handStart)*frameMs;
  // Milliseconds on either side of the existing hand change, on the film clock.
  const dockStart=-210, dockEnd=490;
  function hands(frame) {
    if (frame<handStart) return {long:-155,short:69,light:Math.floor(frame)!==130};
    const ms=handTime(frame), beat=Math.floor(ms/handPeriod);
    const elapsed=ms-beat*handPeriod, age=elapsed/frameMs, light=age<19.5 || age>=23.8;
    const [outer,inner]=sectors[beat%sectors.length];
    if (beat===dockBeat) {
      const [fromOuter,fromInner]=sectors[dockBeat-1];
      const sweep=ramp(elapsed,0,82), recoil=sweep-ramp(elapsed,82,232);
      return {long:mix(fromOuter,outer,sweep)-4*recoil,short:mix(fromInner,inner,sweep)+1.6*recoil,light};
    }
    const kick=beat===0? -16 : beat%2 ? 12 : -11;
    const settle=age<1 ? mix(1,.15,age) : -Math.sin(Math.min(1,(age-1)/8)*Math.PI)*.45;
    return {long:outer+kick*settle,short:inner-kick*.36*settle,light};
  }
  // Approximate the excursions of the two square probes in the recording,
  // sampled three source frames apart. The lower trace lags the upper
  // crest around f182 and stays open while the upper trace returns.
  const upperTrace=[11,26,10,3,14,16,12,12,32,9,24,12,10,6,9,11];
  const lowerTrace=[7,2,4,6,7,8,6,10,25,44,45,41,29,6,1,2];
  function excursion(samples,frame) {
    const count=samples.length, t=((frame-158)/3%count+count)%count;
    const i=Math.floor(t), f=t-i;
    const a=samples[(i+count-1)%count], b=samples[i], c=samples[(i+1)%count], d=samples[(i+2)%count];
    return Math.max(0,b+.5*f*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*b-3*c+d-a))));
  }
  const railHeight=x=>341.8+.108*(x-912)+.00018*(x-912)**2;
  // At each probe the moving square lies on the same dotted curve.
  // The fork, its two labels and the crossing of the rail stay fixed.
  function trace(ctx,frame,lower) {
    const samples=lower?lowerTrace:upperTrace, sign=lower?1:-1;
    const start=lower?869:793, width=lower?216:238, x=start+width/2;
    const travel=excursion(samples,frame), echo=excursion(samples,frame-1.1);
    for (let i=0;i<=74;i++) {
      const u=i/74, px=start+width*u, base=railHeight(px);
      const bow=Math.sin(Math.PI*u)**1.65;
      ctx.fillStyle=i%5===0?"rgba(137,239,207,.82)":"rgba(60,186,172,.57)";
      ctx.fillRect(px-.52,base+sign*bow*travel,1.04,1.27);
      ctx.fillStyle="rgba(202,155,94,.60)";
      ctx.fillRect(px+.56,base+sign*bow*(echo*.82+1),.85,1);
    }
    const base=railHeight(x), py=base+sign*travel;
    line(ctx,x,base,x,py,"rgba(100,220,205,.67)",.95);
    for (const [dx,dy] of [[16,40],[32,32]]) {
      const tip=base+sign*dy;
      line(ctx,x,base,x+dx,tip,"rgba(65,202,193,.69)",.85);
      line(ctx,x+dx-2,tip,x+dx+5,tip+.2,"rgba(118,232,209,.85)",1.8);
    }
    ctx.strokeStyle="rgba(196,229,207,.9)";ctx.lineWidth=1;
    ctx.strokeRect(x-3.4,py-3.4,6.8,6.8);
  }
  function instrumentCode(ctx,frame,retract) {
    const n=Math.floor(frame);
    const t=Math.max(0,n-129);
    const codeAlpha=[1,.66,0,.96,0,0,1,.35,.66][t] ?? 1;
    ctx.save();ctx.globalAlpha*=codeAlpha;
    if (n<132) ctx.translate(210,n===130 ? 29 : 66);
    ctx.transform(1,.025,0,1,0,0);
    ctx.fillStyle="rgba(61,200,182,.45)";ctx.font="300 31px 'Segoe UI', sans-serif";
    ctx.fillText(n>=178?"code:R2":"code:AZ",867,251);
    ctx.restore();
    if (n>=134) {
      ctx.save();ctx.transform(1,.025,0,1,0,0);
      ctx.font="500 4.1px 'Segoe UI',sans-serif";ctx.textAlign="right";
      // Keep the left end of the small print clear of the shelter name as the map arrives.
      ctx.fillStyle=gradient(ctx,mix(690,826,retract),0,mix(729,853,retract),0,
        [[0,"rgba(57,181,196,0)"],[1,"rgba(57,181,196,.68)"]]);
      ctx.fillText("IMPORT :: [code:AZ]  •  ACTIVE / STG_MODULE / QUERY",861,235);
      ctx.fillText("MEMORY_MODULE  ::  READ_SESSION",861,242);
      ctx.fillText("MAP / QUERY_RESULT    INDEX / GN_MESH    INPUT :: SURFACE / LIVE",861,249);
      ctx.restore();
    }
  }
  function instrumentRail(ctx) {
    const trail=gradient(ctx,870,339,1205,382,[[0,"rgba(58,231,218,.71)"],
      [.62,"rgba(55,228,214,.78)"],[.87,"rgba(45,211,210,.44)"],[1,"transparent"]]);
    ctx.fillStyle=trail;ctx.fill(rail);
  }
  function instrumentDial(ctx,frame,dock,dial,satellite) {
    const n=Math.floor(frame), ratio=satellite.unit/dial.unit;
    // Use the satellite's current centre for both the small circle and the end of the rod.
    const smallX=1023+(satellite.x-dial.x-107*satellite.unit)/dial.unit;
    const smallY=276+(satellite.y-dial.y+129*satellite.unit)/dial.unit;
    circle(ctx,1019,276,58.8,"rgba(4,41,43,.70)","rgba(131,180,155,.54)",1.1);
    circle(ctx,1019,276,57.5,"rgba(27,142,126,.27)","rgba(56,156,153,.30)",.8);
    circle(ctx,smallX,smallY,18.4*ratio,"rgba(20,121,111,.76)","rgba(148,221,195,.74)",.95*ratio);
    circle(ctx,smallX,smallY,5.2*ratio,null,"rgba(172,246,226,.90)",ratio);
    line(ctx,smallX,smallY,1023,276,"rgba(210,220,190,.77)",.92);
    line(ctx,smallX+2*ratio,smallY-ratio,1024,277,"rgba(52,179,189,.56)",.66);
    const hand=hands(frame), a=hand.long*Math.PI/180, b=hand.short*Math.PI/180;
    const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    const jx=1023+75*ca, jy=276+75*sa;
    const sx=1023+78*cb, sy=276+74*sb;
    ctx.strokeStyle="rgba(43,147,186,.79)";ctx.lineWidth=1.3;ctx.beginPath();
    ctx.ellipse(1023,276,78,74,0,a,b,((b-a+tau)%tau)>Math.PI);ctx.stroke();
    line(ctx,1023,276,sx,sy,"rgba(93,207,186,.85)",1.35);
    const shortEnd=106-11*dock;
    line(ctx,sx,sy,1023+shortEnd*cb,276+shortEnd*sb,"rgba(153,192,182,.72)",.9);
    point(ctx,1023+shortEnd*cb,276+shortEnd*sb,.76);
    line(ctx,1023+53*ca,276+53*sa,jx,jy,"rgba(35,163,153,.76)",1.1);
    const reach=mix(n<133?153:190,38,dock);
    const tipX=jx+reach*ca, tipY=jy+reach*sa;
    const beam=gradient(ctx,jx,jy,tipX,tipY,[[0,"rgba(143,241,166,.9)"],[.22,"rgba(45,224,206,.84)"],
      [.62,"rgba(40,194,224,.58)"],[1,"transparent"]]);
    if (hand.light) {
      line(ctx,jx-.6,jy-.5,tipX-.6,tipY-.5,beam,n<133?1.55:2.7);
      line(ctx,jx,jy+1.5,tipX,tipY+2.4,"rgba(48,149,226,.22)",1.65);
    }
    if (hand.light) point(ctx,tipX,tipY,.76);
    ctx.strokeStyle="rgba(198,232,204,.85)";ctx.lineWidth=1;ctx.strokeRect(sx-3,sy-3,6,6);
    ctx.fillStyle="rgba(28,78,76,.92)";ctx.fillRect(jx-3.4,jy-3.3,6.8,6.6);
    ctx.strokeStyle="rgba(222,233,157,.9)";ctx.lineWidth=1.05;ctx.strokeRect(jx-3.4,jy-3.3,6.8,6.6);
    circle(ctx,1023.65,276,5.9,"rgba(15,47,51,.90)","rgba(108,159,216,.72)",1.2);
    circle(ctx,1022.65,276,5.4,null,"rgba(221,214,162,.83)",1.1);
  }

  // The central 72% faces the player. Only the tips of the outer guides
  // recede in the wings. Sample adjoining strips at shared pixel boundaries.
  function present(sheet,destination) {
    const w=sheet.width,h=sheet.height;
    destination.clearRect(0,0,w,h);
    function depth(x) {const edge=Math.max(0,(Math.abs(2*x/w-1)-.72)/.28);return 1/(1+.029*edge*edge);}
    function strip(a,b) {
      const x=Math.round(w/2+(a-w/2)*depth(a)), end=Math.round(w/2+(b-w/2)*depth(b));
      const height=h*depth((a+b)/2);
      if (end>x) destination.drawImage(sheet,a,0,b-a,h,x,(h-height)/2,end-x,height);
    }
    const wing=Math.round(w*.14);
    strip(wing,w-wing);
    for (let i=0;i<12;i++) {
      const a=Math.round(wing*i/12),b=Math.round(wing*(i+1)/12);
      strip(a,b);strip(w-b,w-a);
    }
  }
  function layout() {
    const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;
    const compact=w/h<.96;
    const k=compact ? Math.min(w*.85/452,h*.55/470) : Math.min(w*.95/1066,h*.96/600);
    const x=compact ? w*.48-523*k : w*.5-652*k;
    const y=compact ? h*.43-282*k : h*.48-282*k;
    return {w,h,k,x,y,compact};
  }
  function clockSpace({w,h,k,x,y,compact},dp) {
    const unit=compact?Math.min(w*.89/393,h*.245/210,k*1.06):k;
    const start={x:compact?w*.60+21*unit:x+1023*k,
      y:compact?y+518*k+Math.min(h*.115,75)+57*unit:y+276*k,unit};
    const end={x:w*.849,y:h*.267,unit:Math.min(.91,h/1050,w/1690)};
    function bounds(a,b) {
      const scale=Math.max(a.unit,b.unit);
      return {left:Math.min(a.x,b.x)-258*scale,top:Math.min(a.y,b.y)-306*scale,
        width:Math.abs(a.x-b.x)+477*scale,height:Math.abs(a.y-b.y)+506*scale};
    }
    // One backing store for the entire movement, including the extended hand and the trailing satellite.
    return {w,h,dp,start,end,initial:bounds(start,start),moving:bounds(start,end),parked:bounds(end,end)};
  }
  function clockPoses(t,{start,end}) {
    function pose(travel,shrink) {
      const across=travel+.38*travel*(1-travel);
      return {x:mix(start.x,end.x,across),y:mix(start.y,end.y,travel),unit:mix(start.unit,end.unit,shrink)};
    }
    // The first 155 ms give the player a direction. Most of the change in diameter takes 120 ms.
    const shrink=.06*ramp(t,dockStart,-55)+.94*ramp(t,-55,65);
    function advance(from,to) {
      const p=ramp(t,from,to);
      return p+.56*p*(1-p);
    }
    const travel=advance(dockStart,232);
    const dial=pose(travel,shrink);
    const satellite=pose(advance(-156,275),.06*ramp(t,-156,-30)+.94*ramp(t,-30,90));
    function reading(delay,slope) {
      const follow=ramp(t,-145+delay,224+delay), settle=ramp(t,116+delay,410+delay);
      const p=pose(.72*follow+.28*settle,ramp(t,-80+.35*delay,122+.35*delay));
      // Lift clear of the incoming station header. The last movement follows the slope of each branch.
      const lift=travel*ramp(t,-145+.35*delay,-14+.35*delay);
      const alongBranch=16*(follow-settle)*p.unit;
      p.x-=alongBranch;p.y=mix(start.y,end.y,lift)+slope*alongBranch;
      p.tail=settle;
      return p;
    }
    const sync=reading(0,.18), relay=reading(80,-.18);
    // On a short desktop viewport the lettering reaches its minimum size before the dial does.
    const extraGap=Math.max(0,46-70*end.unit)*shrink;
    sync.y-=extraGap*.6;relay.y+=extraGap*.4*relay.tail;
    return {dial,satellite,sync,relay,shrink};
  }
  function createClock() {
    const mount=document.getElementById("relay-clock"), canvas=document.getElementById("clock-motion");
    const period=document.getElementById("clock-period"), sector=document.getElementById("clock-sector");
    const ctx=canvas.getContext("2d");
    let space,box,parts,poseTime=NaN,lastFrame=-1,lastOpacity=-1;
    function hide() {mount.hidden=true;lastFrame=lastOpacity=-1;poseTime=NaN;}
    function placeReading(element,p,dx,dy,tailLength) {
      element.style.left=p.x+dx*p.unit-box.left+"px";
      element.style.top=p.y+dy*p.unit-box.top+"px";
      element.style.setProperty("--clock-unit",p.unit+"px");
      const span=Math.max(mix(90,72,p.tail),mix(140,tailLength,p.tail)*p.unit);
      element.style.setProperty("--reading-span",span+"px");
    }
    function draw(frame,v,opacity,parked=false) {
      const small=v.compact || v.w<930 || v.h<540;
      if (small) opacity*=parked?0:1-ramp(frame,198,217);
      if (opacity<.008) {hide();return false;}
      const dp=Math.min(devicePixelRatio || 1,2.75);
      if (!space || space.w!==v.w || space.h!==v.h || space.dp!==dp) {
        space=clockSpace(v,dp);poseTime=NaN;
      }
      const t=parked?dockEnd:Math.max(dockStart,Math.min(dockEnd,handTime(frame)-dockBeat*handPeriod));
      const bounds=t===dockStart?space.initial:t===dockEnd?space.parked:space.moving;
      if (bounds!==box) {
        box=bounds;
        mount.style.left=box.left+"px";mount.style.top=box.top+"px";
        mount.style.width=box.width+"px";mount.style.height=box.height+"px";
        const pw=Math.round(box.width*dp),ph=Math.round(box.height*dp);
        if (pw!==canvas.width || ph!==canvas.height) {canvas.width=pw;canvas.height=ph;}
      }
      if (t!==poseTime) {
        parts=clockPoses(t,space);poseTime=t;lastFrame=-1;
        placeReading(period,parts.sync,-70,11,103);
        placeReading(sector,parts.relay,-5,81,110);
        const {dial,sync,relay}=parts;
        const left=Math.min(dial.x-258*dial.unit,sync.x-258*sync.unit,relay.x-258*relay.unit);
        const right=Math.max(dial.x+219*dial.unit,sync.x+219*sync.unit,relay.x+219*relay.unit);
        canvas.style.maskSize=(right-left)+"px 100%";canvas.style.maskPosition=(left-box.left)+"px 0";
      }
      if (lastOpacity!==opacity) {mount.hidden=false;mount.style.opacity=String(opacity);lastOpacity=opacity;}
      if (frame===lastFrame) return true;
      ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);
      const drift=Math.min(0,Math.floor(frame)-132)*2.4;
      function project(p) {
        const s=dp*p.unit;
        ctx.setTransform(s,0,0,s,dp*(p.x-box.left)-(1023-drift)*s,dp*(p.y-box.top)-276*s);
      }
      project(parts.sync);instrumentCode(ctx,frame,parts.sync.tail);trace(ctx,frame,false);
      project(parts.relay);trace(ctx,frame,true);instrumentRail(ctx);
      project(parts.dial);instrumentDial(ctx,frame,parts.shrink,parts.dial,parts.satellite);
      lastFrame=frame;
      return true;
    }
    return {draw,hide};
  }
  function create(canvas,gridPoint) {
    const destination=canvas.getContext("2d"), sheet=document.createElement("canvas");
    const ctx=sheet.getContext("2d"), clock=createClock();
    const grid=gridPoint.map(value=>value.toFixed(3)).join(", ");
    const focusCard=createFocusCard(grid);
    let material=null,survey=null,streets=null,last="",time=-1,parkedView=null;
    async function bitmap(src,aspect) {
      const image=new Image();await window.RidgeAssets.decode(image,src,aspect);
      if (window.createImageBitmap) {
        try {return await createImageBitmap(image);} catch { /* Use the decoded image. */ }
      }
      return image;
    }
    async function load() {
      const land=window.RidgeLand;
      [material,survey,streets]=await Promise.all([
        bitmap("land/meda-opening.webp"),bitmap("land/grayridge-focus.webp",land.width/(3*land.height)),
        bitmap("land/meda-focus-roads.webp"),
      ]);
    }
    const ready=load();
    function draw(ms) {
      time=ms;parkedView=null;
      const v=layout(), {w,h,k,x,y,compact}=v;
      if (ms<contact || !w || !h || !material) return;
      const dp=Math.min(devicePixelRatio || 1,2.75,4400/w,3000/h);
      const pw=Math.round(w*dp),ph=Math.round(h*dp);
      const frame=(ms-lead)/frameMs+129, n=Math.floor(frame+.00001);
      const level=ramp(ms,contact,lead);
      clock.draw(Math.max(129,frame),v,level);
      const key=[pw,ph,frame>=176?Math.floor(frame*2):n,Math.round(level*100)].join("/");
      if (key===last) return;
      last=key;
      if (canvas.width!==pw || canvas.height!==ph) {
        canvas.width=sheet.width=pw;canvas.height=sheet.height=ph;
      }
      ctx.resetTransform();ctx.clearRect(0,0,pw,ph);
      ctx.setTransform(dp*k,0,0,dp*k,dp*x,dp*y);
      if (n>=129) drawDistrict(ctx,material,frame+.00001);
      ctx.save();ctx.globalAlpha=level*(1-ramp(frame,199,213));
      if (compact) {
        ctx.save();ctx.beginPath();ctx.rect(-200,0,805,600);ctx.clip();mapGuides(ctx,n);ctx.restore();
        const wing=Math.min(1,Math.max(.22,((w*.968-x)/k-605)/284));
        ctx.save();ctx.translate(605,0);ctx.scale(wing,1);ctx.translate(-605,0);
        ctx.beginPath();ctx.rect(605,0,550,600);ctx.clip();mapGuides(ctx,n);ctx.restore();
      } else mapGuides(ctx,n);
      ctx.restore();
      if (n>=129) {consoleText(ctx,n);wordmark(ctx,n);}
      focusCard(ctx,frame,v);
      present(sheet,destination);
    }
    function park(ms) {
      time=ms;parkedView??=layout();
      return clock.draw((ms-lead)/frameMs+129,parkedView,1,true);
    }
    function clear() {
      time=-1;last="";parkedView=null;clock.hide();
      destination.resetTransform();destination.clearRect(0,0,canvas.width,canvas.height);
    }
    function focusSource(box) {
      const {x,y,k}=layout();
      return {x:x-box.left,y:y-box.top,k,junction,extent,survey,
        terrain:(g,level)=>tile(g,material,4,level), roads:(g,level)=>tile(g,material,5,level),
        selected(g,level) {
          g.save();g.clip(district);
          g.fillStyle="rgba(10,148,187,"+(.17*level)+")";g.fill(district);
          tile(g,material,5,.63*level);g.restore();
        },
        streets(g,level) {
          g.globalAlpha=level;g.drawImage(streets,414,176,324,244);
        }};
    }
    return {ready,load,draw,park,clear,focusSource,
      resize(){if (time>=0) {if (parkedView) {parkedView=layout();park(time);} else draw(time);}}};
  }
  window.MedaOpening={create,at,contact,pulseAt,frameMs,duration};
})();
