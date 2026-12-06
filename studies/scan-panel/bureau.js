/* Independent 1440 × 1080 drawing. The visor lettering is authored from the
   pilot's side, then viewed through the back of the display. Times are frame
   offsets from source frame 768. No visual input is sampled at runtime. */
(() => {
  "use strict";
  const scenes = window.CopyScenes ||= {};
  const RED = "#fa203e", RED_FINE = "#cf243e", CYAN = "#5bacb2";
  const IVORY = "#e5e3d9";
  const clamp = x => Math.max(0, Math.min(1, x));

  function stroke(ctx, d, color, width = 1) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(d));
  }
  function fill(ctx, d, color) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  }
  function ellipse(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function halo(ctx, x, y, rx, ry, color, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0, `rgba(${color},${opacity})`);
    g.addColorStop(.42, `rgba(${color},${opacity * .39})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  function layer(ctx, alpha, draw) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, alpha);
    draw();
    ctx.restore();
  }
  // Fit the field to its measured projected width, while keeping editable text.
  function field(c, value, x, y, width, font, color) {
    c.save();
    c.font = font;
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    c.fillStyle = color;
    c.translate(x, y);
    c.scale(width / Math.max(1,c.measureText(value).width), 1);
    c.fillText(value, 0, 0);
    c.restore();
  }
  function localPlate(c, x, y, width, height, name) {
    c.fillStyle = "#668487";
    c.fillRect(x-2,y-1,width,height);
    c.fillStyle = "#a2a9a4";
    c.fillRect(x,y,width,height);
    field(c,name,x+2,y+height-2,width-4,'10px "Arial Narrow", sans-serif',"#424a4e");
  }

  // Centre-line letter outlines for the tall, rounded damage heading.
  const titleAlphabet = {
    D:"M1 22V1H4C9 1 11 4 11 9V14Q11 22 5 22Z",
    A:"M1 22V8Q1 1 7 1H11V22 M1.2 11H11",
    M:"M1 22V1H4L8 17L12 1H15V22",
    G:"M11 1H8Q1 1 1 8V15Q1 22 8 22H11V12H7",
    E:"M11 1H3Q1 1 1 4V22H11 M1 11H9",
    S:"M11 1H7Q0 1 1 7Q1.5 10 6.5 12Q12 15 11 18Q10 22 5 22H1",
    C:"M11 1H8Q1 1 1 8V15Q1 22 9 22H11",
    N:"M1 22V1H5Q11 1 11 8V22"
  };
  // The wide exposure follows the visor's curvature. Each later exposure
  // uncovers a shorter interval on that same surface; its lettering stays put.
  const ribbonEdges = [ // screen x, upper y, lower y
    [180,597,635], [232,587,626], [337,570,608], [442,554,592],
    [547,538,578], [652,526,566], [757,515,553], [862,506,542],
    [967,498,534], [1037,494,528], [1107,492,526], [1142,492,525],
    [1177,494,526], [1212,497,528], [1234,503,532], [1245,511,535]
  ];
  const ribbonExposures = new Map([
    [14,[179.7,185.7,1243.0,1244.8]], [15,[710.1,715.5,1095.5,1098.0]],
    [17,[793.0,797.6,1044.0,1047.7]], [18,[804.0,808.4,1037.2,1040.0]],
    [19,[810.0,813.4,1033.1,1036.0]], [20,[813.0,816.4,1029.8,1032.0]],
    [21,[814.0,817.4,1029.9,1032.0]]
  ]);
  function ribbonY(x, side) {
    let right = 1;
    while (right < ribbonEdges.length-1 && x > ribbonEdges[right][0]) right++;
    const a = ribbonEdges[right-1], b = ribbonEdges[right];
    return a[side] + (x-a[0])*(b[side]-a[side])/(b[0]-a[0]);
  }
  function drawSweep(c, limits) {
    const [leftTop,leftBottom,rightTop,rightBottom] = limits;
    const shape = new Path2D();
    shape.moveTo(leftTop,ribbonY(leftTop,1));
    for (const [x,y] of ribbonEdges) if(x>leftTop && x<rightTop) shape.lineTo(x,y);
    shape.lineTo(rightTop,ribbonY(rightTop,1));
    shape.lineTo(rightBottom,ribbonY(rightBottom,2));
    for(let i=ribbonEdges.length-1;i>=0;i--) {
      const [x,,y]=ribbonEdges[i];
      if(x>leftBottom && x<rightBottom) shape.lineTo(x,y);
    }
    shape.lineTo(leftBottom,ribbonY(leftBottom,2));
    shape.closePath();
    c.save();
    c.translate(1440,0); c.scale(-1,1);
    c.fillStyle=RED;
    c.shadowColor="rgba(193,17,43,.78)"; c.shadowBlur=47;
    c.fill(shape);
    c.shadowColor="#dc263c"; c.shadowBlur=3;
    c.fill(shape);
    c.restore();
  }
  function title(c, f) {
    const alpha = f===12 || f===14 || f===15 || (f>=17 && f<=190) ? 1 : f===191 ? .55 : 0;
    layer(c, alpha, () => {
      halo(c,515,518,222,137,"151,44,58",.41);
      const exposure = ribbonExposures.get(f);
      if(exposure) drawSweep(c,exposure);
      c.translate(411,495);
      c.transform(1,.073,-.085,1,0,0);
      c.fillStyle = "#fa203e";
      c.shadowColor="#e12942"; c.shadowBlur=2.0;
      if(!exposure) c.fillRect(0,0,214,35);
      c.save();
      c.translate(11,4);
      c.scale(1.31,1.13);
      c.lineJoin = "round";
      for (const ch of "DAMAGE SCAN") {
        if (ch === " ") { c.translate(6,0); continue; }
        stroke(c,titleAlphabet[ch],"#fff3e4",2.35);
        c.translate(ch==="M"?17:13.7,0);
      }
      c.restore();
      // A dim repeat at the rear surface is visible through the lit strip.
      layer(c,.24,() => field(c,"DAMAGE SCAN",-1,29,190,'29px "Agency FB","Arial Narrow",sans-serif',"#f4e1c8"));
    });
  }

  function commandBand(c, f) {
    c.save();
    c.transform(1,.085,-.04,1,280,539);
    const fault=(f===194 || f===195 || f===196 || f===200 || f===201);
    halo(c,13,15,61,60,fault?"217,22,55":"26,134,127",.24);
    c.fillStyle = fault ? "#9d243a" : "#216b73";
    c.fillRect(-15,-2,33,31);
    c.fillStyle = fault ? "#e62243" : "#3a9999";
    c.fillRect(-5,0,33,29);
    field(c,fault?"FLT":"CMD",-1,23,23,'bold 22px "Agency FB",sans-serif',"#dfede2");
    localPlate(c,33,-2,29,13,"[msg.]");
    field(c,"Core output: thermal load: nominal.",64,10,128,'12px "Arial Narrow",sans-serif',"#bab9ac");
    localPlate(c,202,-2,74,14,"[Cockpit auth.]");
    field(c,"Pilot linked",279,10,56,'14px "Arial Narrow",sans-serif',"#c4c1b2");
    localPlate(c,147,17,39,13,"[Status.]");
    field(c,"Online :: telemetry sync stable",189,28,145,'13px "Arial Narrow",sans-serif',"#bfbbac");
    field(c,"[SYS] MIGHTY",338,22,139,'27px "Agency FB","Arial Narrow",sans-serif',"#689393");
    field(c,"[SYS] MIGHTY",340,24,138,'27px "Agency FB","Arial Narrow",sans-serif',"#e5e5db");
    c.restore();
  }
  function rail(c, f) {
    commandBand(c,f);
    const redMarks = f < 202;
    if (redMarks) {
      c.save(); c.shadowColor="rgba(254,38,66,.57)";c.shadowBlur=8;
      stroke(c,"M764 604 Q894 619 1024 639",RED_FINE,3.1);
      stroke(c,"M638 625L654 612Q664 604 676 606L732 613 M332 574L365 576Q375 577 380 586L389 599",RED_FINE,2.4);
      c.restore();
    }
    stroke(c,"M679 564L784 577Q788 577 791 574L797 569","#75817c",2.1);
    stroke(c,"M675 564L783 578L791 572","#464846",.8);
    const arc="M385 578C442 666 551 673 645 604";
    const activeArc=f>=19 && f<192 && f%16>1;
    const arcColor=activeArc?RED:(f<12||f>=197?"#57595a":f===196?"#454746":f===195?"#323232":"#1d1c1e");
    c.save();
    c.shadowColor=activeArc?"rgba(239,31,62,.5)":"rgba(143,193,188,.2)";
    c.shadowBlur=activeArc?13:3;
    stroke(c,arc,arcColor,activeArc?6.1:4.8);
    c.restore();
    const blade=f>=17 && f<191 && f!==18 && f%16!==2;
    // The two red end stops have a dark interval every sixteen source frames.
    if (blade) {
      halo(c,887,803,139,159,"152,14,35",.34);
      halo(c,270,712,62,104,"112,19,33",.30);
    }
    c.save();
    c.lineCap="round";
    const longStop="M841 749L939 864";
    const smallStop="M278 675Q265 710 255 754";
    if (f<191 || (f>=195 && f<202)) {
      for(const [path,w] of [[longStop,22],[smallStop,12]]) {
        if (blade) {
          c.shadowColor="rgba(242,34,63,.65)";c.shadowBlur=8;
          stroke(c,path,RED,w);
        }
        else {
          stroke(c,path,f<17 || f>=193?"#8a9391":"#631723",w);
          stroke(c,path,"#313234",w-3);
        }
      }
    }
    c.restore();
    stroke(c,"M789 646L928 811","#89908c",2);
    stroke(c,"M784 644L924 811","#394e50",1);
    if(redMarks) stroke(c,"M1016 703L1042 737",RED,5.4);
    halo(c,968,735,128,101,"35,132,136",.16);
    fill(c,"M968 668L977 670L1023 728L967 774L943 772L917 790L907 785L939 764L959 766L1007 726Z","#286e77");
    fill(c,"M973 670L980 673L1016 726L963 770L939 770L914 787L909 784L939 766L959 765L1009 726Z","#4a9a92");
    stroke(c,"M966 668L1007 725L958 762L935 762L908 781","#33545a",2);
    stroke(c,"M976 669L1019 726L965 772L941 770L914 788","#44a8b0",1.4);
    ellipse(c,907,760,11.6,11.4,"#407071");
    ellipse(c,912.5,761,10.5,10.5,"#dddcd0");
    ellipse(c,912.5,761,7.2,7.3,f%12<7?"#4b5257":"#c7d1c9");
    const ears="M223 591L212 629L228 671L238 674L245 693 M232 592L222 631L237 669L243 667L252 690";
    stroke(c,ears,"#336369",2.2);
    stroke(c,"M224 592L214 631L232 672 M232 594L223 632L241 677","#719e91",.9);
    stroke(c,"M299 596L273 645L249 710","#8c8882",1.1);
    ellipse(c,252.8,673,4.1,8.1,"#dcdfd0");
    ellipse(c,252.6,673,2.4,5.8,"#6a746d");
    const cutoff=clamp((196-f)/5);
    layer(c, f>=14?cutoff:0, () => {
      stroke(c,"M203 460Q194 541 211 593 M202 765Q188 707 208 608","#747c72",.8);
      stroke(c,"M193 467Q185 531 201 595 M194 735Q189 696 202 625","#28636d",.9);
      stroke(c,"M211 597L213 608 M220 613L217 636",RED,2.3);
    });
    if (f>=2) {
      const light=[1,.19,.19,1,.19,1,1,.19][f%8];
      layer(c,light,() => {
        halo(c,519,420,40,39,"154,164,148",.20);
        ellipse(c,511,416.6,3.7,4.3,"#39776f");
        ellipse(c,520,420.8,3.4,3.9,"#eeefdf");
      });
    }
  }

  const candidates = [
    {base:[937,242], small:[915,258,89], last:[848,264,158], spec:"Lens array misalignment det.", sub:"[ virtual lens ]",
     marks:["M887 263L975 206","M919 254L970 221"], letters:17},
    {base:[1043,379],small:[1036,397,71],last:[988,407,121],spec:"Pixel matrix :: Gr-488",sub:"[ raster grid ]",
     marks:["M1096 397L1189 327","M1059 409L1134 354","M1054 444L1116 397"],letters:20},
    {base:[1108,493],small:[1105,513,68],last:[1017,516,160],spec:"Signal integrity compromised",sub:"[ routing err. ]",
     marks:["M1104 497L1166 448","M1047 526L1121 469","M1084 529L1133 490"],letters:19},
    {base:[940,532],small:[936,551,73],last:[837,555,174],spec:"Thermal bleed > above normal",sub:"[ sensor core ]",
     marks:["M929 524L994 474","M908 557L988 495"],letters:17}
  ];
  // Stroke indices by candidate for the short entrance. The very wide title
  // is alone on f782; two isolated second strokes flash on f783.
  const entranceMarks = [
    ["","","",""],       // f782
    ["1","","","1"],     // f783
    ["","2","0","1"],    // f784
    ["0","","0","1"],    // f785
    ["01","12","01","1"], // f786
    ["01","012","01","1"],
    ["01","12","012","1"],
    ["01","12","012","01"]
  ];
  function slantedField(c, text, x, y, width, font, color) {
    c.save();
    c.translate(x,y);
    c.shadowColor=color; c.shadowBlur=1.3;
    c.transform(1,.12,-.08,1,0,0);
    field(c,text,0,0,width,font,color);
    c.restore();
  }
  function candidate(c,group,f,id) {
    const fade=[.87,.56,.26,.09][f-191] ?? (f<191?1:0);
    const visible = f<14 ? "" : entranceMarks[f-14]?.[id];
    layer(c,visible==="" ? 0 : fade,() => {
      const [x,y]=group.base;
      halo(c,x+11,y-12,118,93,"151,17,36",.21);
      c.lineCap="round";
      c.shadowColor="rgba(255,34,59,.65)";c.shadowBlur=4;
      group.marks.forEach((d,j) => {
        if (visible!==undefined && !visible.includes(String(j))) return;
        if(f===15) {
          const ray=id===0 ? "M918.3 254.7L970.1 221.7" : "M907.6 557.5L986.7 495.5";
          stroke(c,ray,"#952939",id===0?4.6:5.5);
          stroke(c,ray,RED,id===0?3.45:4.05);
        } else {
          stroke(c,d,"#952939",6.1);
          stroke(c,d,RED,4.3);
        }
      });
    });
    let vis=f<group.letters?0:f===group.letters+1?.32:1;
    if(f>=191) vis=f===191?.2:0;
    layer(c,vis,() => {
      const [x,y]=group.base, [sx,sy,sw]=group.small, [bx,by,bw]=group.last;
      const head='bold 13px Arial,sans-serif', sub='bold 11px Arial,sans-serif';
      slantedField(c,"DMG. DET",x-5,y-3,53,head,"#3e7b7e");
      slantedField(c,"DMG. DET",x,y,53,head,"#ede9d9");
      slantedField(c,group.sub,sx-5,sy-3,sw,sub,"#285c69");
      slantedField(c,group.sub,sx,sy,sw,sub,"#347674");
      slantedField(c,group.spec,bx-5,by-4,bw,sub,"#34747a");
      slantedField(c,group.spec,bx,by,bw,sub,"#e4e1d6");
    });
  }

  // Each node has a typed record. Sensor and bus records change slots before
  // the lock settles, so their field widths and bearings follow the new bead.
  const records = {
    signal:["SENS - Rx. 18","[rx.]","Signal noise exceeded","",113],
    power:["FRMR - Au. 10","[str.]","Fissure det."," :: integrity loss",62],
    cool:["SYS - Cl. 01","[warn.]","Coolant pressure lw."," :: circ. error",102],
    nav:["NAV - Gy. 12","[crit.]","Axis drift."," :: mobility accuracy red.",59],
    core:["CORE - Cn. 03","[reg.]","Voltage fluctuation","",111],
    limb5:["LIMB - Rv. 05","[bus.]","Joint shaft det."," :: recover servo pos.",92],
    limb4:["LIMB - Rv. 04","[lim.]","Torque deviation","",94],
    limb2:["LIMB - Rv. 02","[rpt.]","Incorrect load bal."," :: actuator drift",106],
    limb11:["LIMB - Rv. 11","[ext.]","Twist stress residual","",107]
  };
  // Cubic centreline in projected screen coordinates. Glyphs are positioned
  // by arc length and rotate with the tangent of their own local text row.
  function makeStrip(x,y, endX,endY, bend) {
    const dx=endX-x, dy=endY-y, length=Math.hypot(dx,dy);
    const nx=-dy/length, ny=dx/length;
    return (p,off) => {
      const a=clamp(p/length), bow=4*a*(1-a)*bend, slope=4*(1-2*a)*bend/length;
      const tx=dx/length+nx*slope, ty=dy/length+ny*slope;
      const n=Math.hypot(tx,ty);
      return [x+a*dx+nx*bow-ty/n*off,y+a*dy+ny*bow+tx/n*off,Math.atan2(ty,tx)];
    };
  }
  function stripRule(c,strip,distance,off,color,width) {
    c.beginPath();
    for(let s=13;s<distance+5;s+=5) {
      const [x,y]=strip(Math.min(distance,s),off);
      if(s===13)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function run(c,strip,s,off,text,width,font,color) {
    if (!text || !width) return;
    c.font=font; c.fillStyle=color; c.textAlign="left"; c.textBaseline="alphabetic";
    const scale=width / Math.max(1,c.measureText(text).width);
    for (const ch of text) {
      const [x,y,ang]=strip(s,off);
      c.save(); c.translate(x,y); c.rotate(ang); c.transform(scale,0,-.12,1,0,0);
      c.fillText(ch,0,0); c.restore();
      s+=c.measureText(ch).width*scale;
    }
  }
  const labelCache=new Map();
  function stripLabel(c, id, endX,endY, bend, emph, widthScale=1, parallax=8) {
    const key=[id,endX,endY,bend,emph,widthScale,parallax].join(",");
    let tile=labelCache.get(key);
    if (!tile) {
      const pad=32, xmin=Math.floor(Math.min(0,endX))-pad, ymin=Math.floor(Math.min(0,endY))-pad;
      const cv=document.createElement("canvas");
      cv.width=Math.ceil(Math.abs(endX))+2*pad; cv.height=Math.ceil(Math.abs(endY))+2*pad;
      const q=cv.getContext("2d");
      q.translate(-xmin,-ymin);
      const strip=makeStrip(0,0,endX,endY,bend);
      const dist=Math.hypot(endX,endY);
      stripRule(q,strip,dist-2,1,"#3a888e",1.2);
      stripRule(q,strip,dist,8,"#286876",1);
      const [label,pre,desc,tail,width]=records[id];
      const size=id.startsWith("limb")?14:13;
      const head=`bold ${size}px "Arial Narrow",Arial,sans-serif`;
      const fine=`600 ${size-1}px "Arial Narrow",Arial,sans-serif`;
      const captionWidth = (({limb11:62,signal:65,power:65,cool:71,nav:77,core:91})[id] || Math.min(82,dist*.53)) * widthScale;
      const preW=pre.length*4.9*widthScale;
      const detailW=Math.min(width*widthScale,dist-19-preW);
      if(id==="signal"||id==="power") {
        // The far-side sockets face back towards the bead.
        const back=(p,n)=>{
          const [x,y,a]=strip(dist-p,-n);
          return [x,y,a-Math.PI];
        };
        const bodyWidth=Math.min(width,dist*.61);
        run(q,back,dist-captionWidth-6,-7,label,captionWidth,head,emph?"#df2440":"#e8e3d6");
        if(!emph) run(q,back,dist-captionWidth-9,-15,label,captionWidth,head,"#386d74");
        run(q,back,12,17,pre,17,fine,"#305860");
        run(q,back,30,17,desc,bodyWidth,fine,"#325c62");
        run(q,back,12,12,pre,17,fine,"#347682");
        run(q,back,30,12,desc,bodyWidth,fine,"#ddd9ce");
      } else {
        if(!emph) run(q,strip,14,-8,label,captionWidth,head,"#275c66");
        run(q,strip,17,-10,label,captionWidth,head,emph?"#e12740":"#efede3");
        const near=id.startsWith("limb");
        const lower=near?14:15, rearOffset=near?2:parallax;
        const extension=Math.max(0,dist-(preW+detailW+39));
        run(q,strip,10,lower+rearOffset,pre,preW,fine,"#386771");
        run(q,strip,10+preW,lower+rearOffset,desc,detailW,fine,"#345e69");
        run(q,strip,11+preW+detailW,lower+rearOffset,tail,extension,fine,"#2c5661");
        run(q,strip,14,lower,pre,preW,fine,"#377780");
        run(q,strip,18+preW,lower,desc,detailW,fine,"#e5e0d4");
        run(q,strip,19+preW+detailW,lower,tail,extension,fine,near?"#41868c":"#397d83");
      }
      // The rear cyan projection separates most on the near (limb) plane.
      // Cache its optical footprint together with this drawing, per record.
      const near=id.startsWith("limb");
      const rear=document.createElement("canvas"); rear.width=cv.width;rear.height=cv.height;
      const r=rear.getContext("2d");
      r.drawImage(cv,0,0);r.globalCompositeOperation="source-in";r.fillStyle="#3a9198";r.fillRect(0,0,rear.width,rear.height);
      const resolved=document.createElement("canvas"); resolved.width=cv.width;resolved.height=cv.height;
      const optical=resolved.getContext("2d");
      optical.globalAlpha=near?.35:.14; optical.filter=near?"blur(1px)":"blur(.65px)";
      optical.drawImage(rear,near?-3:-1-(parallax-8)*.65,near?-1:0);
      optical.globalAlpha=.56;optical.filter=near?"blur(1.5px)":"blur(.8px)";optical.drawImage(cv,0,0);
      optical.globalAlpha=1;optical.filter=near?"blur(.9px)":"blur(.18px)";optical.drawImage(cv,0,0);
      tile={cv:resolved,xmin,ymin};
      if (labelCache.size >= 80) labelCache.delete(labelCache.keys().next().value);
      labelCache.set(key,tile);
    }
    c.drawImage(tile.cv,tile.xmin,tile.ymin);
  }
  function bead(c, selected, large, aspect, flash) {
    c.save();
    c.scale(aspect,1);
    const r=selected?8.5:4.5;
    if(selected) {
      ellipse(c,-5,-2,r+1,r-1,"#35686c");
      ellipse(c,0,0,r+2,r+2,"#90253b");
      ellipse(c,0,0,r,r,"#ed2644");
      ellipse(c,-.3,-.5,r*.64,r*.64,"#ffd8c8");
      ellipse(c,-.7,-.5,r*.47,r*.47,"#fff9ee");
    } else {
      ellipse(c,0,0,r+1,r+1,"#7f2331");
      ellipse(c,0,0,r,r,"#ed2540");
    }
    if(flash) ellipse(c,0,0,large?10:7,large?10:7,"#faf2e7");
    c.restore();
  }
  function node(c, f, x,y,endX,endY, id, bright, start, end, bend=0, aspect=1, ignition=true) {
    if(f<start||f>end)return;
    const age=ignition?f-start:10;
    const flash=age===3;
    const v=age===1?0:1;
    const retreat=f<191?1:[.83,.59,.61,.36,.19,.10,.04][f-191]||0;
    layer(c,v*retreat,() => {
      c.translate(x,y);
      if(age===0 || age===3 || age===4) {
        const path=makeStrip(0,0,endX,endY,bend);
        stripRule(c,path,Math.hypot(endX,endY),4,"#37717b",2.0);
      }
      if (age===2 || age>=5) stripLabel(c,id,endX,endY,bend,bright);
      bead(c,bright,true,aspect,flash);
      if(age===0) { ellipse(c,0,0,19,14,"#e92545"); ellipse(c,0,0,4,4,"#faece5"); }
    });
  }
  // Both the projected lettering and the hit surface use this exact curve.
  scenes.bureauHitPath = function(n) {
    const strip=makeStrip(n.x,n.y,n.x+n.dx,n.y+n.dy,n.bend);
    return [0,12,24,36,48,60].map(p=>{
      const [x,y]=strip(p,0);
      return {x:1440-x,y};
    });
  };

  function liveColumn(c, n, pose) {
    const {id,x,y,dx,dy,bend,aspect}=n;
    c.save();
    c.translate(x,y);
    const strip=makeStrip(0,0,dx,dy,bend);
    layer(c,1-n.yielding*.35,()=>stripLabel(c,id,dx,dy,bend,true,n.width,n.parallax));
    bead(c,true,true,aspect,false);
    const focus = pose.focus === id;
    const selected = pose.selected === id;
    if (focus || selected) {
      c.save();
      c.scale(aspect,1);
      c.strokeStyle=focus?"#f4e8d7":"#cd9c95";
      c.lineWidth=focus?1.9:1.2;
      c.beginPath(); c.arc(0,0,13,-2.74,-.35); c.stroke();
      c.restore();
      stripRule(c,strip,focus?47:29,1,focus?"#a4d5cb":"#719f9e",1.45);
    }
    if (n.travel>0 && n.travel<1) {
      // A reflection follows the original rule down to this record's own tail.
      const end=14+Math.hypot(dx,dy)*.91*n.travel;
      const start=Math.max(13,end-42);
      const a=strip(start,1), b=strip((start+end)/2,1), d=strip(end,1);
      c.beginPath(); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); c.lineTo(d[0],d[1]);
      c.strokeStyle="rgba(203,231,218,"+Math.sin(Math.PI*n.travel)*.84+")";
      c.lineWidth=2; c.stroke();
    }
    const flash=Math.max(n.pulse,n.settle*.5);
    if(flash>0) layer(c,flash,()=>{
      halo(c,0,0,31,28,"242,34,58",.64);
      ellipse(c,0,0,9*aspect,9,IVORY);
    });
    c.restore();
  }

  function exchangeIgnition(c,f) {
    c.save(); c.translate(673,625);
    const strip=makeStrip(0,0,181,219,-4), length=Math.hypot(181,219);
    if(f===90) {
      stripRule(c,strip,length,1,"#337580",1.7);
      stripRule(c,strip,length,8,"#285e69",1.5);
      halo(c,0,0,32,34,"238,31,55",.7);
      ellipse(c,0,0,24,25,"rgba(241,31,60,.83)");
      ellipse(c,0,0,4.5,4.5,IVORY);
    } else {
      // f861: the red heading leaves a short vertical echo on the old
      // socket. The white Axis drift. row is visible below the flash.
      c.save(); c.globalAlpha=.36; c.translate(0,3);
      stripLabel(c,"nav",181,219,-4,true); c.restore();
      stripLabel(c,"nav",181,219,-4,true);
      bead(c,true,true,1,true);
    }
    c.restore();
  }
  function openingWires(c,id,x,y,dx,dy,bend,aspect) {
    c.save(); c.translate(x,y);
    const strip=makeStrip(0,0,dx,dy,bend);
    const length=Math.hypot(dx,dy);
    stripRule(c,strip,length,1,"#367a82",1.6);
    stripRule(c,strip,length,8,"#2c646d",1.3);
    bead(c,id==="nav",true,aspect,false);
    c.restore();
  }
  function columns(c, f, pose) {
    const spineAlpha=f<16?0:f>=191 ? clamp((195-f)/4) : f===18?.09:1;
    layer(c,spineAlpha,() => {
      stroke(c,"M1035 714L1274 512","#356a6c",6);
      stroke(c,"M1036 715L1273 513","#dedfd5",3.4);
      ellipse(c,1273.5,512.3,3.2,3.6,"#d6d9ce");
    });
    // Socket order on the long diagonal rail.
    const exchanged=f>=87;
    if(f<24) node(c,f,1060,696,166,245,"limb2",true,19,23,-2);
    node(c,f,1060,696,166,245,"limb5",true,26,196,-2);
    const secondX=f===24?1106:1116, secondY=f===24?656:649;
    node(c,f,secondX,secondY,exchanged?100:146,exchanged?149:227,exchanged?"limb4":"limb2",!exchanged,24,195,exchanged?-2:-5,1,false);
    node(c,f,1170,603,137,232,"limb2",true,87,194,-5);
    node(c,f,1274,513,177,46,"limb11",true,105,193,0,.8);
    // Socket order around the central arc. The sensor first occupies the
    // inner socket and shifts outward when the fissure alarm is introduced.
    if(f<107) node(c,f,365.5,593,-84,127,"signal",false,19,106,4,.65);
    else {
      node(c,f,400.5,636,-63,156,"signal",false,107,196,8,.64);
      node(c,f,365.5,593,-87,150,"power",true,111,196,7,.63);
    }
    if(f<90) node(c,f,673,625,187,221,"cool",true,65,89,-3);
    if(f===90 || f===93) exchangeIgnition(c,f);
    if(f>=90 && f<93) {
      const bx=f===90?623:619;
      node(c,f,bx,f===90?657:660,132,f===90?250:251,"cool",true,90,92,4,.88,false);
    }
    const coolantX=f===93?568:f===94?561:559.5;
    // The last alarm column finishes its five-frame ignition at 111+5.
    if(pose && f>=116) {
      // Keep the departing strip behind the one being read at the crossing.
      for(const n of pose.nodes.filter(n=>n.id!==pose.selected)) {
        layer(c,exitAlpha(f,n.id),()=>liveColumn(c,n,pose));
      }
      const active=pose.nodes.find(n=>n.id===pose.selected);
      if(active) layer(c,exitAlpha(f,active.id),()=>liveColumn(c,active,pose));
    } else {
      const coolantDY=f===93?254.5:f===94?258.5:261;
      node(c,f,coolantX,680.5,76,coolantDY,"cool",true,93,195,3,.86,false);
      if(f===94) {
        openingWires(c,"nav",623,657,130,247,5,.9);
        openingWires(c,"core",673,625,130,157,-1,.93);
      } else node(c,f,618.5,661,130,247,"nav",true,95,196,5,.9,false);
    }
    if(f===97 || f>=98) {
      const establishedAt=f===97?95:94;
      node(c,f,673,625,130,157,"core",false,establishedAt,197,-1,.93);
    }
  }

  function exitAlpha(f,id) {
    if(f<191)return 1;
    if(f>(id==="cool"?195:196))return 0;
    return [.83,.59,.61,.36,.19,.10][f-191] || 0;
  }

  let texture;
  function phosphor() {
    if(texture)return texture;
    const cv=document.createElement("canvas");
    cv.width=1320; cv.height=990;
    const q=cv.getContext("2d"), im=q.createImageData(cv.width,cv.height);
    let rand=1931;
    for(let y=0;y<cv.height;y++) {
      for(let x=0;x<cv.width;x++) {
        rand=(Math.imul(1664525,rand)+1013904223)>>>0;
        const phase=y + (x-660)*(.028+(x-660)*.00015);
        const band=Math.sin(phase*1.85)*.6+Math.cos(phase*1.79)*.3;
        const noise=(rand/4294967296-.5)*1.1;
        const a=(band+noise)*.078;
        const i=(y*cv.width+x)*4;
        im.data[i]=a<0?0:200;
        im.data[i+1]=a<0?0:175;
        im.data[i+2]=a<0?0:193;
        im.data[i+3]=Math.abs(a)*(a<0?435:68);
      }
    }
    q.putImageData(im,0,0); texture=cv;return cv;
  }
  scenes.bureau=function bureau(c,sourceSeconds,layers={}) {
    const f=Math.max(0,Math.min(204,Math.floor((sourceSeconds-32)*24+.0001)));
    c.save();
    c.fillStyle="#131313"; c.fillRect(0,0,1440,1080);
    if(f<2) { c.restore(); return; }
    c.beginPath(); c.rect(60,0,1320,990); c.clip();
    c.fillStyle="#151516"; c.fillRect(60,0,1320,990);
    c.save(); c.translate(1440,0); c.scale(-1,1);
    if(layers.rail!==false) {
      rail(c,f);
      title(c,f);
    }
    if(layers.candidates!==false) candidates.forEach((g,i)=>candidate(c,g,f,i));
    if(layers.columns!==false) columns(c,f,layers.exchange);
    c.restore();
    if(scenes.bureauBody && (layers.body!==false || layers.tag!==false)) scenes.bureauBody(c,sourceSeconds,layers);
    c.drawImage(phosphor(),60,0);
    c.restore();
  };
})();
