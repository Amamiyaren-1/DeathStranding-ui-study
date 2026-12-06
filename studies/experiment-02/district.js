/* Fictional harbour chart. Coast, transit alignment, wards and the station share a
   metre datum. The flat contact exposures are baked once; the approach to the
   station is redrawn in world space as the large sheet leaves the field. */
(() => {
  "use strict";
  const mix=(a,b,t)=>a+(b-a)*t;
  const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const pair=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  const tau=2*Math.PI;
  let key=417039;
  const rand=()=>{key=(Math.imul(key,1664525)+1013904223)>>>0;return key/4294967296;};

  // Two halves of the old harbour are separated by a tidal cut. The straight
  // indentations along the south island are dock basins, not map decoration.
  const stationShore=[[-103,47],[-86,41],[-71,40],[-59,31],[-48,28],[-35,19],
    [-27,21],[-19,19],[-13,23],[-6,22],[1,21],[5,20],[12.7,18.5],[19,23],[25,21],[30.9,17.6],
    [44,17],[65,22],[81,37],[106,39],[133,53],[160,51],[185,34],[208,33],[218,24],
    [229,27],[229,53],[241,54],[244,24],[259,25],[261,65],[274,67],[279,23],
    [309,19],[322,8],[348,17],[372,25],[385,19],[398,25],[417,18],[430,28],[457,22],
    [480,35],[517,31],[545,12],[554,1]];
  const innerCanal=[[-322,-282],[-306,-235],[-289,-212],[-281,-185],[-261,-166],
    [-247,-139],[-247,-109],[-228,-88],[-211,-79],[-205,-61],[-179,-39],[-163,-20],
    [-160,6],[-142,31],[-129,49],[-110,57]];
  const western=[[-500,-26],[-487,-51],[-499,-69],[-480,-93],[-482,-123],[-450,-149],
    [-432,-183],[-406,-196],[-397,-223],[-364,-231],[-346,-264],[-326,-277],
    ...innerCanal.slice(1).map(([x,z],i)=>[x-12-i*.45,z+3]),[-144,85],[-174,96],
    [-209,95],[-229,108],[-251,104],[-255,81],[-280,81],[-283,101],[-310,105],
    [-338,96],[-339,81],[-378,82],[-388,62],[-432,60],[-446,44],[-472,37],[-487,13]];
  const mainland=[...innerCanal, ...stationShore, [554,-19],[531,-38],[524,-62],[509,-71],
    [534,-101],[509,-136],[485,-149],[468,-185],[446,-179],[418,-206],[386,-209],
    [364,-247],[351,-256],[332,-247],[306,-261],[270,-250],[245,-264],[209,-250],
    [190,-282],[148,-292],[125,-314],[88,-319],[60,-307],[19,-331],[-31,-315],
    [-76,-326],[-101,-306],[-133,-313],[-155,-296],[-196,-311],[-211,-297],
    [-241,-306],[-266,-292],[-300,-294]];
  const dock=[[10,197],[33,174],[58,168],[88,151],[106,153],[131,131],[143,115],
    [163,107],[178,111],[182,146],[200,139],[199,103],[218,94],[222,141],[238,136],
    [237,86],[260,76],[267,118],[282,117],[276,76],[296,73],[319,78],[342,68],
    [369,79],[384,95],[374,119],[349,131],[338,153],[302,164],[276,181],[241,188],
    [214,211],[188,206],[145,226],[103,231],[82,245],[52,231],[26,232]];
  const shoal=[[-280,204],[-247,187],[-210,181],[-183,155],[-152,147],[-145,152],
    [-167,171],[-185,186],[-193,207],[-222,217],[-248,212]];
  const path=(ps,close=false)=>{const p=new Path2D();p.moveTo(...ps[0]);for(let i=1;i<ps.length;i++)p.lineTo(...ps[i]);if(close)p.closePath();return p;};
  const lands=[western,mainland,dock,shoal],land=new Path2D();
  for(const a of lands)land.addPath(path(a,true));
  const rect={l:-544,t:-359,w:1138,h:630},res=1.44;
  function plate(){
    const c=document.createElement("canvas");c.width=Math.ceil(rect.w*res);c.height=Math.ceil(rect.h*res);
    const g=c.getContext("2d");g.setTransform(res,0,0,res,-rect.l*res,-rect.t*res);
    g.lineJoin="round";g.lineCap="round";return g;
  }
  function line(g,ps,c,w){g.strokeStyle=c;g.lineWidth=w;g.stroke(path(ps));}
  function fill(g,ps,c){g.fillStyle=c;g.fill(path(ps,true));}
  function outline(g,ps,c,w){g.strokeStyle=c;g.lineWidth=w;g.stroke(path(ps,true));}
  function glow(g,x,y,r,stops){
    const a=g.createRadialGradient(x,y,0,x,y,r);
    for(const [k,col] of stops)a.addColorStop(k,col);
    g.fillStyle=a;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function round(ps){
    const out=[ps[0]];
    for(let i=0;i<ps.length-1;i++){out.push(pair(ps[i],ps[i+1],.19),pair(ps[i],ps[i+1],.81));}
    out.push(ps[ps.length-1]);return out;
  }
  function yAt(ps,x){
    for(let i=1;i<ps.length;i++)if(x<=ps[i][0])return mix(ps[i-1][1],ps[i][1],
      Math.max(0,(x-ps[i-1][0])/(ps[i][0]-ps[i-1][0])));
    return ps[ps.length-1][1];
  }
  // Three inhabited ribbons track the shore, climb the ridge and turn into the
  // freight yards. Their crossings and building footprints inhabit the same blocks.
  const avenues=[
    [[-505,57],[-429,42],[-340,66],[-245,64],[-168,59],[-100,30],[-60,21],[-35,13],
      [0,9],[31,14],[86,19],[141,35],[199,16],[275,10],[350,-1],[422,7],[553,-1]],
    [[-505,-15],[-448,-31],[-388,-30],[-336,-7],[-279,-18],[-207,-42],[-153,-68],
      [-98,-47],[-43,-29],[11,-32],[48,-39],[110,-57],[158,-66],[215,-42],[273,-44],
      [314,-66],[381,-53],[432,-80],[544,-80]],
    [[-514,-124],[-430,-115],[-363,-103],[-322,-77],[-255,-82],[-194,-119],[-131,-145],
      [-53,-132],[18,-102],[93,-131],[143,-144],[229,-128],[292,-119],[345,-142],[424,-131],[531,-155]],
    [[-500,-202],[-416,-188],[-326,-174],[-279,-181],[-197,-196],[-118,-246],[-45,-229],
      [40,-236],[106,-206],[178,-209],[256,-198],[313,-217],[402,-194],[500,-211]]
  ].map(round);
  const route=round([[-480,32],[-441,9],[-403,6],[-369,-18],[-335,-38],[-291,-40],
    [-256,-23],[-216,-29],[-173,-18],[-149,-2],[-123,6],[-94,10],[-70,13],[-51,9],[-39,0],
    [-11,0],[37,0],[48,-4],[67,-17],[105,-23],[143,-44],[196,-51],[237,-42],[277,-55],
    [314,-77],[367,-87],[399,-108],[446,-106],[479,-127],[520,-142]]);
  const spur=round([[237,-42],[269,-42],[301,-28],[333,-7],[375,9],[412,6],[445,18],[472,20]]);
  const westernRail=route.filter(([x])=>x< -94).concat([[-94,10]]);
  const easternRail=[[105,-23]].concat(route.filter(([x])=>x>105));
  const routeStops=[{p:[-295,yAt(route,-295)],name:"栈桥"}, {p:[300,yAt(route,300)],name:"东闸"}];
  // At neighbourhood scale the 4 line resolves into a platform rather than a
  // widening painted stroke. Arms join the exact endpoints of the existing local plan.
  const nearRails=[[-94,10,0],[-70,13,0],[-58,11,.24],[-47.8,4.7,1],[-45.4,3.5,1],[-42.9,1.7,1],
    [-38,0,1],[-35,0,1],[-31,0,1],[-25,0,1],[0,0,1],[28,0,1],[32,0,1],[35,0,1],[39,0,1],
    [41.4,-.5,1],[44,-1.8,1],[47.6,-4.2,1],[57,-10,.31],[67,-17,0],[105,-23,0]];
  const northStreet=[[-150,-42],[-109,-35],[-86,-31],[-67,-20],[-56,-16],[-42,-11.9],[-34,-9.4],
    [-28.8,-8.6],[-20.9,-9.3],[-15.2,-9.2],[-10.6,-10],[-6.8,-8.9],[-2.2,-8],[4.7,-9.9],
    [9.7,-10.2],[15.8,-9.9],[21.1,-10.2],[25,-11.6],[28.3,-14.1],[34.7,-15.9],[53,-19],[79,-36],[104,-47]];
  const quayStreet=[[-117,29],[-88,20],[-54,17],[-34.8,15.6],[-30.3,13.1],[-26.9,10.6],[-20,9.2],
    [-12.1,9.4],[-4.1,9.1],[.5,9.5],[7.5,8.4],[14,9.2],[16,8.9],[22.7,9.7],[28.4,13.6],[31.2,15.2],
    [34.4,15.4],[48,12.8],[65,15],[86,19],[141,35]];
  const flankStreets=[
    [[-104,25],[-94,17],[-89,9],[-83,1],[-81,-13],[-72,-24]],
    [[-64,32],[-61,25],[-58,18],[-57,12],[-56,3],[-59,-6],[-57,-15],[-51,-24],[-48,-40]],
    [[45,-48],[41,-35],[45,-28],[49,-25],[53,-19],[51,-11],[53,-4],[54,4],[59,14]],
    [[-103,-64],[-75,-53],[-59,-47],[-47,-40],[-24,-35],[5,-38],[24,-33],[41,-35],[69,-41],[96,-59]]
  ];
  const soundingLines=[],minorStreets=[];
  // The ridge gate, bridgehead and two docks have different street orientations.
  // Market streets turn with the river. The broader oblique roads join these wards.
  const trunkRoads=[
    [[-316,98],[-311,76],[-301,60],[-278,52],[-261,43],[-245,29],[-224,14],[-204,5],[-192,-8],[-179,-39],[-169,-61],[-157,-88],[-138,-108],[-134,-141],[-117,-161],[-112,-183],[-118,-211],[-100,-237]],
    [[-456,-105],[-420,-82],[-389,-58],[-354,-52],[-334,-39],[-316,-12],[-287,1],[-263,17],[-238,24],[-216,21],[-193,11],[-171,12],[-144,24],[-119,24],[-97,17],[-83,15],[-53,9]],
    [[57,20],[69,7],[78,-5],[86,-25],[103,-44],[123,-62],[140,-87],[148,-118],[164,-134],[179,-145],[186,-169],[208,-197],[220,-214]],
    [[-89,-262],[-75,-239],[-52,-221],[-37,-199],[-8,-179],[19,-175],[41,-157],[69,-150],[98,-126],[128,-102],[140,-87],[163,-76],[206,-63],[236,-44],[252,-28],[276,-16],[296,1],[306,17]],
    [[350,15],[344,-7],[351,-23],[350,-38],[336,-51],[328,-67],[330,-83],[343,-111],[346,-139],[330,-157],[326,-181],[334,-209]],
  ];
  const quarters=[[-309,-65,97,67,.93],[-204,4,76,46,.86],[-78,-40,80,43,1.12],
    [110,-104,92,46,1.05],[236,-44,57,41,.89],[344,-101,70,34,.80],[-82,-175,81,51,.65],
    [-388,-135,59,51,.70],[201,147,102,26,.80]];
  function activity(x,z){
    let level=0;
    for(const [cx,cz,w,h,k] of quarters){
      const dx=(x-cx)/w,dy=(z-cz)/h;
      level=Math.max(level,k*Math.exp(-dx*dx-dy*dy));
    }
    return level;
  }
  const washes=plate(),skeleton=plate(),streets=plate(),detail=plate();
  function bake(){
    for(let i=0;i<lands.length;i++){
      const a=lands[i];
      fill(washes,a,["rgba(26,92,97,.10)","rgba(22,96,95,.09)","rgba(28,103,105,.13)","rgba(24,83,88,.08)"][i]);
      outline(skeleton,a,i===3?"#2a5153":"#487b79",1.15);
      fill(streets,a,"rgba(19,66,69,.18)");
    }
    const active=[[-286,-28,105],[-72,-39,100],[112,-102,90],[218,-60,68],[252,128,59],[-154,-210,65]];
    washes.save();washes.clip(land);
    for(const [x,y,r] of active)glow(washes,x,y,r,[[0,"rgba(85,207,181,.14)"],[.33,"rgba(47,197,182,.09)"],[1,"rgba(34,151,148,0)"]]);
    for(const [ps,ink] of [[stationShore.slice(3,13),"61,199,173"],[dock.slice(6,17),"57,175,167"],
      [innerCanal.slice(4,13),"43,173,168"],[western.slice(-10,-5),"109,185,164"]]){
      line(washes,ps,`rgba(${ink},.08)`,8);
      line(washes,ps,`rgba(${ink},.32)`,2.4);
      line(washes,ps,`rgba(${ink},.64)`,.92);
    }
    washes.restore();
    // Bathymetric bands terminate at the mouths of the dredged berths and separate
    // the dry harbour island from its reflection of narrow soundings.
    const shelf=round([[-443,68],[-397,69],[-356,97],[-316,118],[-280,118],[-253,119],[-219,122],
      [-178,111],[-132,97],[-106,76],[-65,52],[-34,30],[0,30],[40,24],[81,43],[121,55],
      [151,61],[174,58],[212,65],[254,78],[295,62],[328,49],[374,33],[414,36],[467,44],[515,43]]);
    for(let i=0;i<19;i++){
      const ps=shelf.map(([x,z])=>[x+i*.75*Math.sin(x*.01),z+i*(2.02+.96*Math.cos(x*.016))+.035*i*i*Math.sin(x*.045)]);
      const lo=i===0?0:Math.floor(i*.64),hi=ps.length-(i<5?0:Math.floor(i*.45));
      const cropped=ps.slice(lo,hi);
      if(i<6 || i%3===0)soundingLines.push(cropped);
      line(streets,cropped,i%5===0?"rgba(93,153,151,.50)":"rgba(50,112,116,.48)",i%5===0?.85:.53);
    }
    const islands=[[-248,195],[-219,189],[-200,173],[-177,155],[-153,147]];
    for(let i=0;i<6;i++)line(streets,islands.map(([x,z])=>[x+i*3,z-i*2.7]),"rgba(74,131,132,.45)",.7);
    for(const g of [washes,streets,detail]){g.save();g.clip(land);}
    // Contact exposure is concentrated around the surveyed rail yards. The marks
    // share an oblique grain with their blocks and break into grains at the edges.
    for(const [cx,cz,w,h,power] of quarters){
      const phi=.16+.55*Math.sin(cx*.017),co=Math.cos(phi),si=Math.sin(phi);
      const count=Math.round(w*h*.55*power);
      for(let n=0;n<count;n++){
        const u=rand()*2-1,v=rand()*2-1,r=u*u+v*v;
        if(r>=1)continue;
        const x=cx+u*w*co-v*h*si,z=cz+u*w*si+v*h*co;
        const breakup=.50+.25*Math.sin(.12*x+2*Math.sin(z*.13))+.25*Math.sin(.17*z+.063*x);
        const intensity=(1-r)*(1-r)*breakup*power, pick=rand();
        if(pick>intensity+.09)continue;
        const warm=(cx===-78 || cx===110) && Math.sin(u*13+v*24)>.36 && pick>.31;
        const peak=warm?"237,190,105":pick>.36?"151,232,209":"54,209,187";
        const radius=.37+rand()*.98,alpha=.12+.69*intensity;
        detail.fillStyle=`rgba(${peak},${alpha})`;
        detail.fillRect(x,z,radius*(1.1+rand()),radius);
        washes.fillStyle=`rgba(${peak},${.28+.57*intensity})`;
        washes.fillRect(x,z,radius*1.7,radius*1.25);
      }
      glow(detail,cx,cz,Math.min(w,h)*.85,[[0,"rgba(44,196,168,.15)"],[.36,"rgba(36,162,145,.10)"],[1,"rgba(20,134,125,0)"]]);
    }
    for(const a of avenues){line(streets,a,"#183438",3.1);line(streets,a,"#57908b",.89);}
    function ribbon(band,x,v){
      const lean=Math.sin(x*.013+band)*24+8*Math.sin(x*.033+.6);
      return [x+v*lean,mix(yAt(avenues[band],x),yAt(avenues[band+1],x),v)+Math.sin(Math.PI*v)*6.7*Math.sin(.021*x+band)];
    }
    for(let b=0;b<3;b++){
      const xs=[-545];
      while(xs.at(-1)<560){
        const x=xs.at(-1), rural=(b===2?.63:.27)+.65*Math.max(0,Math.sin(x*.011+1.4));
        xs.push(x+8+rural*12+rand()*19);
      }
      const rows=b===2?3:b+3;
      for(let k=1;k<rows;k++){
        const v=k/rows;
        const pts=xs.map(x=>ribbon(b,x,v));
        for(let n=0;n<pts.length-1;n++){
          const d=activity(...pts[n]);
          if(d>.19 || (k%2===0 && n%8!==2))line(streets,pts.slice(n,n+2),`rgba(84,149,143,${.19+d*.51})`,k%2?.65:.8);
        }
      }
      for(let a=0;a<xs.length-1;a++){
        const left=xs[a],right=xs[a+1];
        const avenue=a%7===1 || a%11===4;
        const cross=Array.from({length:rows+1},(_,j)=>ribbon(b,left,j/rows));
        const streetInk=activity(...cross[1]);
        if(avenue || streetInk>.27){
          line(streets,cross,avenue?"#528982":`rgba(78,141,138,${.30+streetInk*.37})`,avenue?.86:.59);
          if(Math.abs(left)>83 || b>0)minorStreets.push(cross);
        }
        for(let j=0;j<rows;j++){
          const v0=j/rows,v1=(j+1)/rows;
          const outer=[ribbon(b,left+1.4,v0+.019),ribbon(b,right-1.7,v0+.019),
            ribbon(b,right-1.7,v1-.021),ribbon(b,left+1.4,v1-.021)];
          const tone=rand(),density=activity(...ribbon(b,(left+right)*.5,(v0+v1)*.5));
          fill(washes,outer,`rgba(84,196,182,${.014+tone*density*.39})`);
          if(density>.41 && tone>.47){
            outline(washes,outer,`rgba(88,210,185,${tone*density*.62})`,.86);
            line(washes,[outer[0],outer[1]],`rgba(129,231,201,${tone*density*.72})`,1.33);
          }
          if(tone>.22)fill(detail,outer,`rgba(36,110,104,${.035+tone*density*.16})`);
          if(tone>.11+density)continue;
          const streetsAcross=right-left>17?2+Math.floor(rand()*2):2;
          const streetsDeep=2+Math.floor(rand()*2);
          for(let k=1;k<streetsDeep;k++){
            const v=mix(v0,v1,k/streetsDeep);
            line(detail,[ribbon(b,left+1,v),ribbon(b,right-1.7,v)],`rgba(85,158,147,${.21+density*.43})`,.51);
          }
          for(let k=1;k<streetsAcross;k++){
            const x=mix(left,right,k/streetsAcross);
            line(detail,[ribbon(b,x,v0+.009),ribbon(b,x+2*Math.sin(.04*left),v1-.012)],
              `rgba(85,158,147,${.14+density*.41})`,.46);
          }
          const spans=Math.max(2,Math.floor((right-left)/(2.15+rand()*2.6)));
          for(let m=0;m<spans;m++){
            for(let n=0;n<streetsDeep;n++){
              if(rand()>.26+.74*density)continue;
              const x1=mix(left+1.1,right-1.2,m/spans),x2=mix(left+1.1,right-1.2,(m+.61+rand()*.26)/spans);
              const vA=mix(v0,v1,(n+.12)/streetsDeep),vB=mix(v0,v1,(n+.37+rand()*.47)/streetsDeep);
              const pts=[ribbon(b,x1,vA),ribbon(b,x2,vA),ribbon(b,x2,vB),ribbon(b,x1+.23,vB)];
              const tint=rand();
              fill(detail,pts,tint>.94?"rgba(191,163,112,.49)":`rgba(100,186,170,${.12+.35*tint*density})`);
              if(tint>.29)outline(detail,pts,`rgba(148,201,179,${.23+tint*density*.35})`,.39);
            }
          }
        }
      }
    }
    // Contour terraces in the unbuilt north. They are individually clipped to the
    // headland so coastal roads remain the continuous, higher contrast image.
    for(const [cx,cz,rx,rz] of [[-40,-281,125,48],[252,-252,146,66],[-422,-185,69,65]]){
      for(let j=0;j<17;j++){
        const f=.18+j*.071,ps=[];
        for(let i=0;i<=74;i++){const a=i*tau/74;const r=f*(1+.11*Math.sin(3*a+.1*j)+.064*Math.cos(6*a-.2));
          ps.push([cx+Math.cos(a)*rx*r+rz*r*.21*Math.sin(a),cz+rz*r*Math.sin(a)]);}
        line(streets,ps,j%5===0?"rgba(113,165,155,.57)":"rgba(60,118,121,.60)",j%5===0?.87:.65);
      }
    }
    // Quarry transfer sheds, rails and slips on the dock's own oblique grid.
    const spine=round([[28,215],[97,200],[152,182],[203,163],[278,142],[339,111],[362,89]]);
    line(streets,spine,"#8db4a7",1.42);
    for(let j=0;j<4;j++)line(streets,spine.map(([x,z])=>[x+1.8*j,z+4+2.25*j]),j%2?"#386a6d":"#518080",.75);
    for(let i=0;i<38;i++){
      const x=39+i*8.7,z=yAt(spine,x),offset=i%7===0?8:0;
      const a=[x,z-4-offset],b=[x+3.4+rand()*2,z-6-offset],e=7+rand()*31;
      const ps=[a,b,[b[0]-e*.32,b[1]-e],[a[0]-e*.32,a[1]-e]];
      fill(detail,ps,i%6===0?"#577c77":"#294b50");outline(detail,ps,"#5c8e89",.69);
      if(i%3===0)line(detail,[ps[1],ps[2]],"#b9b598",.78);
    }
    for(let i=0;i<trunkRoads.length;i++){
      const rd=trunkRoads[i];
      const exposed=rd.slice(i===0?7:4,i===0?13:10);
      line(washes,exposed,"rgba(42,168,149,.12)",4);
      line(washes,exposed,"rgba(109,222,193,.68)",1.18);
      line(detail,rd,"#142f31",2.7);
      line(detail,rd,i===0||i===2?"#70cabc":"#568d89",1.17);
      const bridge=rd.slice(i===0?8:3,i===0?12:6);
      line(detail,bridge,"rgba(58,218,193,.20)",3);
      line(detail,bridge,"rgba(165,228,202,.86)",.90);
    }
    for(const g of [washes,streets,detail])g.restore();
    line(skeleton,innerCanal,"#609c98",1.05);
    line(skeleton,stationShore,"#75a59c",1.25);
    skeleton.save();skeleton.clip(land);
    line(skeleton,avenues[1],"#659b90",.82);
    for(const road of trunkRoads)line(skeleton,road,"#438780",.72);
    skeleton.restore();
    for(const [x,z,r] of active){
      detail.save();detail.clip(land);glow(detail,x,z,r*.65,[[0,"rgba(66,197,173,.17)"],[1,"rgba(36,146,143,0)"]]);detail.restore();
    }
    // Mask the early exposure too: blocks and sheds obey the same coast at every scale.
    washes.globalCompositeOperation="destination-in";washes.fillStyle="#fff";washes.fill(land);washes.globalCompositeOperation="source-over";
  }
  // Develop once, before the first animation frame, so the amber exposure is uninterrupted.
  bake();
  function projectedLine(c,ps,project,colour,width,k=1){
    if(k<=0)return;
    const until=Math.min(1,k)*(ps.length-1),last=Math.floor(until);
    c.beginPath();
    for(let i=0;i<=last;i++){
      const a=ps[i],p=project([a[0],0,a[1]]);if(i)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);
    }
    if(until>last){
      const [x,z]=pair(ps[last],ps[last+1],until-last),p=project([x,0,z]);
      c.lineTo(p[0],p[1]);
    }
    c.lineWidth=width;c.strokeStyle=colour;c.stroke();
  }
  function expose(c,p,project,a){
    if(a<.002)return;
    const origin=project([rect.l,0,rect.t]),ex=project([rect.l+1,0,rect.t]),ez=project([rect.l,0,rect.t+1]);
    c.save();c.transform((ex[0]-origin[0])/res,(ex[1]-origin[1])/res,
      (ez[0]-origin[0])/res,(ez[1]-origin[1])/res,origin[0],origin[1]);
    c.globalAlpha*=a;c.drawImage(p.canvas,0,0);c.restore();
  }
  // First contact is a round survey field with the harbour cut out of its
  // eastern edge. The notch follows the same quay as the finished chart.
  // These are map metres, so the rim and the streets behind it register.
  const northLip=stationShore.filter(([x])=>x>=-6&&x<=297);
  const surveyField=[];
  for(let i=0;i<=128;i++){
    const a=mix(.49,2*Math.PI+.212,i/128);
    surveyField.push([-3+307*Math.cos(a),-35+253*Math.sin(a)]);
  }
  surveyField.push(...northLip.slice().reverse(),[7,28],[43,36],[78,48],
    [109,62],[140,80],[162,88],[196,93],[226,91],[253,84]);
  function developHarbour(c,s,project){
    const t=s.time;
    // Two exposures, separated by a blank display frame. A time window
    // (rather than counting callbacks) also plays correctly at 60/120 Hz.
    const beat=Math.floor((t+1e-7)*24);
    if(beat<54||t>=3.56)return;
    const shape=path(surveyField.map(([x,z])=>project([x,0,z])),true);
    if(beat===54||beat===56){
      const top=project([-100,0,-230]),low=project([180,0,175]);
      const colour=c.createLinearGradient(top[0],top[1],low[0],low[1]);
      const bright=beat===56;
      colour.addColorStop(0,bright?"#159dbd":"#145064");
      colour.addColorStop(1,bright?"#1485a2":"#133e50");
      c.save();c.shadowColor=bright?"rgba(13,153,185,.32)":"rgba(13,112,137,.19)";
      c.shadowBlur=bright?7:3;c.fillStyle=colour;c.fill(shape);c.restore();
    }
    if(beat===55)return;
    const rim=ease(2.25,2.36,t)*(1-ease(2.89,3.37,t));
    if(rim>0){
      c.strokeStyle=`rgba(73,168,176,${.57*rim})`;c.lineWidth=1.02;c.stroke(shape);
    }
    if(beat<64)return;
    const first=beat===64,negative=beat===65||beat===66;
    const clear=1-ease(3.15,3.56,t);
    c.save();c.clip(shape);c.globalAlpha*=clear;
    // An exposed block of harbour, a dry coast, then a return of the streets.
    // The water stays unlit in all three states. The centre line and the
    // north bank are recognisable even in the two sparse exposures.
    if(!negative){
      const body=first?.92:1-.70*ease(2.99,3.18,t);
      expose(c,washes,project,body);
      expose(c,streets,project,first?.46:.70);
      expose(c,detail,project,first?.44:.91);
      c.save();c.globalCompositeOperation="screen";
      expose(c,washes,project,body*.72);c.restore();
    }
    expose(c,skeleton,project,beat===65?.68:.94);
    projectedLine(c,stationShore,project,negative?"#588480":"#8ebdb0",1.15);
    projectedLine(c,route,project,beat===65?"#588b83":"#b3d6c1",1.36);
    if(beat!==65){
      for(const i of [0,2,3])projectedLine(c,trunkRoads[i],project,
        beat===66?"#657f7c":"#6ea99e",.96);
    }
    c.restore();
    if(beat>=67){
      // The rail leaves the rim before the outlying wards arrive. Continue
      // this same line while the two geographic exposures exchange places.
      const travel=ease(2.79,3.35,t);
      const west=mix(-271,route[0][0],travel),east=mix(278,route.at(-1)[0],travel);
      const rail=[[west,yAt(route,west)],...route.filter(([x])=>x>west&&x<east),[east,yAt(route,east)]];
      c.save();c.globalAlpha*=ease(2.77,2.90,t)*(1-ease(3.39,3.56,t));
      projectedLine(c,rail,project,"#94c4b7",1.27);c.restore();
    }
  }
  window.drawDistrict=function drawDistrict(c,s,project){
    const op=s.cityInk,zoom=s.zoom;
    if(s.cityEntry<.001 || op<.001)return;
    // The inner survey appears at its final scale first. Its surroundings
    // resolve afterwards; the established district hold and zoom use their
    // original plates, projection and exposure.
    const entry=s.time<3.83?ease(3.03,3.83,s.time):s.cityEntry;
    c.save();c.lineJoin="round";c.lineCap="round";c.globalAlpha*=op;
    if(s.time<3.56)developHarbour(c,s,project);
    if(entry===0){c.restore();return;}
    const initial=ease(.035,.18,entry)*(1-ease(.27,.44,entry));
    const rebound=ease(.45,.50,entry)*(1-ease(.52,.64,entry));
    expose(c,washes,project,.72*initial+.19*rebound+.056*ease(.6,.88,entry)*(1-ease(.15,.48,zoom)));
    const toVector=ease(.18,.53,zoom);
    expose(c,skeleton,project,ease(.06,.28,entry)*.73*(1-toVector));
    const full=ease(.28,.71,entry);
    expose(c,streets,project,full*(1-toVector));
    expose(c,detail,project,ease(.49,.85,entry)*(1-ease(.15,.56,zoom)));
    projectedLine(c,spur,project,"rgba(96,153,146,.67)",1.03,ease(.41,.75,entry));
    if(toVector>.001){
      c.save();c.globalAlpha*=toVector;
      // Replace the district exposures with strokes of fixed screen width. The
      // rail depot has its own streets and sounding points at this survey scale.
      for(const ps of lands)projectedLine(c,[...ps,ps[0]],project,"rgba(73,132,130,.54)",.78);
      for(const ps of soundingLines)projectedLine(c,ps,project,"rgba(71,128,129,.40)",.63);
      for(const ps of minorStreets)projectedLine(c,ps,project,"rgba(65,116,116,.43)",.67);
      for(const ps of trunkRoads)projectedLine(c,ps,project,"rgba(100,169,155,.75)",.97);
      for(const ps of flankStreets)projectedLine(c,ps,project,"rgba(91,151,146,.67)",.75);
      projectedLine(c,northStreet,project,"rgba(116,188,173,.74)",.94);
      projectedLine(c,quayStreet,project,"rgba(112,178,162,.71)",1.02);
      projectedLine(c,stationShore,project,"rgba(151,201,181,.89)",1.10);
      c.restore();
    }
    const paint=ease(.32,.77,entry);
    if(paint>.001){
      const first=1-ease(.26,.62,zoom);
      c.save();c.globalAlpha*=first;
      projectedLine(c,route,project,"rgba(24,155,146,.28)",4.4,paint);
      projectedLine(c,route,project,"#aedacc",1.25,paint);
      c.restore();
      if(zoom>.18){
        c.save();c.globalAlpha*=ease(.18,.42,zoom);
        projectedLine(c,westernRail,project,"#8fc2b6",1.10);
        projectedLine(c,easternRail,project,"#8fc2b6",1.10);
        const split=ease(.25,.59,zoom);
        for(const side of [-1,1]){
          const rails=nearRails.map(([x,z,extent])=>{
            const bend=.006*Math.max(0,Math.min(39,Math.abs(x))-29)**2;
            return [x,z+side*(5.8+bend)*extent*split];
          });
          projectedLine(c,rails,project,side<0?"#a9ccc0":"#78aea6",1.02);
        }
        c.restore();
      }
    }
    const textInk=ease(.63,.88,entry)*(1-ease(.10,.45,zoom));
    if(textInk>.001){
      c.globalAlpha*=textInk;
      for(const stop of routeStops){
        const [x,y]=project([stop.p[0],0,stop.p[1]]);
        c.beginPath();c.arc(x,y,3.0,0,tau);c.strokeStyle="#bbcfc2";c.lineWidth=1.04;c.stroke();
        c.font='10px "Microsoft YaHei UI",sans-serif';c.fillStyle="#bdcfc5";c.fillText(stop.name,x+5,y-6);
      }
      const [x,y]=project([253,0,175]);
      c.font='9px "Microsoft YaHei UI",sans-serif';c.fillStyle="#9fbbb0";c.fillText("南船坞",x+4,y+9);
    }
    c.restore();
  };
})();
