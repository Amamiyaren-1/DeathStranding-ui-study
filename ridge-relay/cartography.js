// Ground coordinates run east and south. The relief, routes and profile use the same height field.
(() => {
  "use strict";

  const outpost = [.22, .69];
  const station = [.68, .35];
  const pass = [.49, .52];
  const quarry = [.409,.715], transfer = [.635,1.243];
  const bridgeNorth = [.49,1.064], bridge = [.49,1.085], bridgeSouth = [.49,1.107];
  const sites = {
    station: {name: "灰脊中继站", code: "R-02", symbol:"relay"},
    route: {name: "山口路段", code: "P-02", symbol:"summit", elevationLabel:"垭口海拔",
      profileLabel:"谷底前哨经垭口至中继站的海拔纵剖面"},
    transfer: {name:"南谷转运站", code:"T-03", symbol:"outpost", elevationLabel:"站点海拔",
      profileLabel:"冰碛料场经南谷桥至转运站的海拔纵剖面"},
  };

  // Bench traverses alternate with short turns on the approach to the saddle.
  const itinerary = [
    outpost, [.242,.687], [.259,.673], [.279,.674], [.303,.656],
    [.311,.636], [.332,.632], [.359,.608], [.376,.606], [.391,.587],
    [.418,.583], [.438,.568], [.420,.562], [.413,.552], [.452,.548],
    [.464,.536], pass, [.507,.514], [.514,.495], [.537,.485],
    [.558,.462], [.566,.449], [.596,.439], [.615,.422],
    [.626,.394], [.647,.386], [.665,.361], station,
  ];
  const westApproach = [
    [.005,.867], [.055,.846], [.092,.816], [.101,.790],
    [.139,.781], [.157,.750], [.184,.735], [.196,.709], outpost,
  ];
  const northRoad = [
    station, [.696,.336], [.714,.324], [.724,.291], [.743,.281],
    [.763,.258], [.794,.259], [.813,.249], [.839,.219], [.858,.204],
    [.893,.192], [.933,.167], [.972,.165], [.999,.151],
  ];
  const serviceRoad = [
    [.139,.781], [.162,.798], [.202,.793], [.233,.773], [.258,.767],
    [.297,.751], [.326,.753], [.354,.738], [.380,.720], quarry,
  ];
  // Quarry traffic retraces the yard road to its lower gate, traverses the
  // west slope, then crosses the single-channel reach between gravel bars.
  const southRoad = [
    ...serviceRoad.slice(5).reverse(), [.286,.768], [.278,.777], [.274,.794],
    [.283,.804], [.294,.837], [.305,.840], [.315,.848], [.311,.866],
    [.304,.892], [.304,.908], [.312,.932], [.319,.962], [.335,.969],
    [.330,.973], [.341,.978], [.352,.976], [.371,.993], [.392,1.001],
    [.420,1.000], [.444,1.016], [.463,1.029], [.482,1.050],
    bridgeNorth, bridge, bridgeSouth, [.493,1.140], [.490,1.150],
    [.505,1.168], [.497,1.183], [.508,1.194], [.506,1.209],
    [.517,1.234], [.529,1.264], [.547,1.276], [.585,1.276],
    [.598,1.264], [.623,1.260], transfer,
  ];
  const bankTrack = [
    bridgeSouth,[.479,1.119],[.448,1.124],[.425,1.127],[.401,1.127],
    [.378,1.132],[.349,1.135],[.327,1.147],[.307,1.151],[.292,1.164],
  ];
  const cirqueTrack = [
    outpost, [.208,.669], [.188,.647], [.170,.645], [.156,.629],
    [.151,.604], [.132,.603], [.119,.584], [.140,.569], [.134,.551],
    [.150,.538], [.152,.515], [.170,.488], [.165,.464], [.151,.453],
    [.148,.435], [.129,.427], [.124,.406],
  ];
  const cableway = [
    [.304,.458], [.372,.421], [.445,.386], [.530,.355], [.619,.338], station,
  ];
  // A narrow release crown drains through the east snow gully and widens into a runout fan.
  // Each row is a ground position and the surveyed half-width in metres.
  const snowChute = [
    [.600,.580,84], [.599,.591,76], [.601,.602,59], [.603,.613,46],
    [.607,.623,36], [.612,.632,28], [.618,.641,30], [.623,.649,41],
    [.628,.658,58], [.632,.668,71], [.636,.677,96], [.639,.688,91],
    [.643,.698,75], [.649,.706,52], [.654,.715,29], [.659,.723,12],
  ];
  // Low gravel between the two channels floods before the southern service track.
  const floodplain = [
    [.291,1.113,19],[.304,1.100,63],[.317,1.089,128],[.329,1.079,153],
    [.344,1.071,161],[.359,1.067,151],[.380,1.062,124],[.401,1.061,82],[.416,1.065,17],
  ];
  const stations = [
    {ground: outpost, type: "depot", name: "谷底前哨", code: "P-01", side: -1, major: true},
    {ground: quarry, type: "depot", name: "冰碛料场", side: 1},
    {ground: [.304,.908], type: "beacon"},
    {ground: [.420,1.000], type: "shelter", name:"北岸养路站", side:-1},
    {ground: bridge, type:"bridge", name:"南谷桥", side:1},
    {ground: bankTrack.at(-1), type:"gauge", name:"河道水文站", side:-1},
    {ground: [.547,1.276], type:"beacon"},
    {ground: [.124,.406], type: "gauge", name: "冰斗水文站", side: -1},
    {ground: [.151,.604], type: "shelter"},
    {ground: [.176,.739], type: "beacon"},
    {ground: [.236,.700], type: "shelter"},
    {ground: [.303,.656], type: "beacon"},
    {ground: [.372,.421], type: "lift", name: "旧索道", side: -1},
    {ground: [.304,.458], type: "lift"},
    {ground: [.445,.386], type: "lift"},
    {ground: [.530,.355], type: "lift"},
    {ground: [.619,.338], type: "lift"},
    {ground: [.635,.392], type: "shelter"},
    {ground: [.743,.281], type: "beacon"},
    {ground: [.794,.259], type: "shelter", name: "东脊避难所", side: 1},
    {ground: [.893,.192], type: "beacon"},
  ];
  const placeNames = [
    {ground: [.168,.353], text: "西 圈 谷", angle: -.15},
    {ground: [.504,.282], text: "灰 脊 山 系", angle: -.24},
    {ground: [.222,1.222], text: "南 谷 河 滩", angle: -.19},
  ];
  const mono = 'Consolas, "Courier New", monospace';
  const sans = '"Microsoft YaHei UI", "Microsoft YaHei", sans-serif';
  const tau = Math.PI * 2;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Sample the spline in ground space before applying any perspective or visibility test.
  function sample(land, controls, smooth = true, nodeIndices) {
    const points = [];
    let distance = 0;
    function append(x, z) {
      const previous = points.at(-1);
      const elevation = land.heightAt(x, z);
      if (previous) {
        distance += Math.hypot((x-previous.wx)*land.metersX,
                               (z-previous.wz)*land.metersZ, elevation-previous.elevation);
      }
      points.push({...land.project(x,z), wx: x, wz: z, elevation, distance,
                   visible: land.visible(x,z)});
    }
    for (let i=0; i<controls.length-1; i++) {
      if (nodeIndices) nodeIndices.push(points.length);
      const a = controls[Math.max(0, i-1)];
      const b = controls[i], c = controls[i+1];
      const d = controls[Math.min(controls.length-1, i+2)];
      const count = Math.max(2, Math.ceil(Math.hypot((c[0]-b[0])*1600,(c[1]-b[1])*1000)/1.6));
      for (let j=0; j<count; j++) {
        const t=j/count, t2=t*t, t3=t2*t;
        function coordinate(k) {
          if (!smooth) return b[k]+(c[k]-b[k])*t;
          return b[k]*(2*t3-3*t2+1) + c[k]*(3*t2-2*t3)
            + .38*(c[k]-a[k])*(t3-2*t2+t) + .38*(d[k]-b[k])*(t3-t2);
        }
        append(coordinate(0), coordinate(1));
      }
    }
    if (nodeIndices) nodeIndices.push(points.length);
    append(...controls.at(-1));
    return points;
  }

  function visiblePath(points) {
    const path = new Path2D();
    let down = false;
    for (const point of points) {
      if (point.visible) {
        if (down) path.lineTo(point.x,point.y);
        else path.moveTo(point.x,point.y);
      }
      down=point.visible;
    }
    return path;
  }

  function hazardGeometry(land,sections) {
    const left=[],right=[];
    for (let i=0;i<sections.length;i++) {
      const [x,z,halfWidth]=sections[i];
      const from=sections[Math.max(0,i-1)], to=sections[Math.min(i+1,sections.length-1)];
      const dx=(to[0]-from[0])*land.metersX, dz=(to[1]-from[1])*land.metersZ;
      const scale=halfWidth/Math.hypot(dx,dz);
      const nx=-dz*scale/land.metersX, nz=dx*scale/land.metersZ;
      left.push([x+nx,z+nz]); right.push([x-nx,z-nz]);
    }
    const edge=coords=>visiblePath(sample(land,coords));
    const fills=[];
    for (let i=1;i<left.length;i++) {
      const cell=[left[i-1],left[i],right[i],right[i-1]];
      if (cell.every(([x,z])=>land.visible(x,z))) {
        fills.push(cell.map(([x,z])=>land.project(x,z)));
      }
    }
    return {left:edge(left),right:edge(right),crown:edge([left[0],right[0]]),fills,
            note:land.project(sections[5][0],sections[5][1])};
  }

  // Freight sheds and their yards belong to the ground plan. Their roof and wall shapes
  // remain in the same place when the free-standing selection graphics change focus.
  function compound(land, origin, bearing, units) {
    const c=Math.cos(bearing), s=Math.sin(bearing);
    const reach=origin===station?1.62:1.75;
    function locate(east,south) {
      return [origin[0]+reach*(east*c-south*s)/land.metersX,
              origin[1]+reach*(east*s+south*c)/land.metersZ];
    }
    const point=(east,south) => land.project(...locate(east,south));
    const sheds=[];
    for (const [east,south,w,d,rise] of units) {
      if (!land.visible(...locate(east,south))) continue;
      const corners=[[east,south],[east+w,south],[east+w,south+d],[east,south+d]];
      const p=corners.map(v=>point(...v));
      const roof=p.map(v=>({x:v.x,y:v.y-rise}));
      sheds.push({p,roof});
    }
    const extent=origin===station?1:.72;
    const apron=[[-185,-86],[36,-86],[78,-48],[69,66],[38,94],[-156,94],[-185,54]].map(
      v=>point(v[0]*extent,v[1]*extent));
    const lanes=[-138,-115,-92].map(east=>[point(east*extent,24*extent),point(east*extent,69*extent)]);
    const serviceLoops=origin===station ? [
      [[1,0],[-43,14],[-125,14],[-167,29],[-168,62],[-93,84],[16,82],[51,54],[52,10],[10,-6]],
      [[-126,14],[-154,-6],[-174,-63],[-170,-103],[-111,-117],[-61,-111],[-32,-80]],
    ] : [
      [[0,0],[-38,5],[-80,13],[-108,44],[-74,60],[-21,53],[15,29],[3,6]],
    ];
    const drives=serviceLoops.map(loop=>visiblePath(sample(land,loop.map(v=>locate(...v)))));
    return {sheds,apron,lanes,drives,visible:land.visible(...origin)};
  }

  let cached;
  function geometry() {
    const land = window.RidgeLand;
    if (cached && cached.land===land) return cached;
    const profile=routeProfile(land,itinerary), south=routeProfile(land,southRoad);
    const points=profile.points;
    const marker = ground => ({
      ...land.project(...ground), visible: land.visible(...ground),
      elevation: land.heightAt(...ground),
    });
    cached = {
      land,profile,south,
      station: points.at(-1), route: points[profile.peakIndex], outpost:points[0],
      transfer:south.points.at(-1), bridgeEnds:[marker(bridgeNorth),marker(bridgeSouth)],
      chute:hazardGeometry(land,snowChute), flood:hazardGeometry(land,floodplain),
      paths: {
        itinerary: profile.path,
        west: visiblePath(sample(land,westApproach)),
        north: visiblePath(sample(land,northRoad)),
        service: visiblePath(sample(land,serviceRoad)),
        cirque: visiblePath(sample(land,cirqueTrack)),
        bank: visiblePath(sample(land,bankTrack)),
        south: south.path,
        wire: visiblePath(sample(land,cableway,false)),
      },
      stations: stations.map(s => ({...s,...marker(s.ground)})),
      compounds: [
        compound(land,station,-.54,[[-162,-62,86,41,3.4],[-55,-62,54,32,2.4],
                                   [17,-44,22,23,3.6],[-37,24,48,19,1.7],
                                   [-140,-101,29,9,1.4],[-100,-102,24,9,1.2]]),
        compound(land,outpost,.33,[[-104,-39,56,25,2.1],[-31,-39,29,26,1.8],
                                  [12,-18,24,15,1.1]]),
        compound(land,quarry,-.48,[[-89,-32,58,15,1.4],[-89,-6,42,12,1.2],[2,-20,25,18,2]]),
        compound(land,transfer,-.31,[[-116,-41,82,29,2.6],[-117,1,69,15,1.6],
                                    [-27,-43,34,26,2.1],[20,-19,19,18,2.8]]),
      ],
      names: placeNames.map(s => ({...s,...land.project(...s.ground)})),
    };
    return cached;
  }

  function anchor(id, view) {
    const p=geometry()[id];
    return {x:p.x*view.scale+view.ox, y:p.y*view.scale+view.oy};
  }

  function stroke(ctx,path,color,width,dash=[]) {
    ctx.lineWidth=width;
    ctx.strokeStyle=color;
    ctx.setLineDash(dash);
    ctx.stroke(path);
    ctx.setLineDash([]);
  }

  function segment(ctx,vertices,color,width=1) {
    ctx.beginPath();
    vertices.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.lineWidth=width;
    ctx.strokeStyle=color;
    ctx.stroke();
  }

  function dot(ctx,x,y,r,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    ctx.fill();
  }

  // A narrow dark keyline keeps the symbols legible on both snow and shaded rock.
  function type(ctx,text,x,y,size,color,options={}) {
    ctx.save();
    ctx.font=`${options.weight || 500} ${size}px ${options.mono ? mono : sans}`;
    ctx.textAlign=options.right?"right":"left";
    ctx.lineWidth=options.halo || 2.4;
    ctx.strokeStyle="rgba(7,15,22,.79)";
    ctx.strokeText(text,x,y);
    ctx.fillStyle=color;
    ctx.fillText(text,x,y);
    ctx.restore();
  }

  // Facility symbols have different outer profiles at their working size.
  const glyphPaths = {
    depot: new Path2D("M-7 0 L0 -4 7 -1 7 5 0 8 -7 4 Z M0 2 L7 -1 M0 2 L-7 0 M0 2 V8 M-4 -2 L3 1 V4"),
    shelter: new Path2D("M-7 4 L-1 -5 6 2 6 5 -5 5 M-2 4 L0 0 2 4 M-2 -3 L3 3"),
    beacon: new Path2D("M0 -6 V5 M-4 6 H4 M-3 4 L0 -1 3 4 M-3 -5 L0 -7 3 -5"),
    lift: new Path2D("M-4 -4 L2 -5 5 -2 M1 -4 L1 5 M-2 5 H4"),
    gauge: new Path2D("M-1 -6 L4 -3 -1 0 -5 -3 Z M-1 0 V5 M-6 6 L-3 5 0 6 3 5 6 6"),
    bridge: new Path2D("M-7 2 H7 M-5 5 V-3 L0 0 5 -3 V5"),
  };

  function groundPolygon(ctx,points,fill,edge,width) {
    ctx.beginPath();
    points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
    ctx.closePath();
    ctx.fillStyle=fill;
    ctx.fill();
    ctx.strokeStyle=edge;
    ctx.lineWidth=width;
    ctx.stroke();
  }

  function yards(ctx,map) {
    for (const yard of map.compounds) {
      if (!yard.visible) continue;
      groundPolygon(ctx,yard.apron,"rgba(37,49,53,.73)","rgba(158,186,182,.83)",.85);
      for (const drive of yard.drives) {
        stroke(ctx,drive,"rgba(34,41,42,.82)",2.3);
        stroke(ctx,drive,"rgba(172,184,172,.80)",.80);
      }
      for (const [a,b] of yard.lanes) segment(ctx,[[a.x,a.y],[b.x,b.y]],"#9ea69ae6",.7);
      for (const {p,roof} of yard.sheds) {
        groundPolygon(ctx,[roof[2],roof[3],p[3],p[2]],"#34444ae6","#27353ce6",.6);
        groundPolygon(ctx,[roof[1],roof[2],p[2],p[1]],"#506467e6","#303e40e6",.6);
        groundPolygon(ctx,roof,"#8eaaa9e6","#c3d5cde6",.8);
        const a=roof[0], b=roof[1], c=roof[2], d=roof[3];
        segment(ctx,[[(a.x+d.x)/2,(a.y+d.y)/2],[(b.x+c.x)/2,(b.y+c.y)/2]],"#546e72e6",.75);
      }
    }
  }

  function symbol(ctx,kind,color,scale=1) {
    ctx.save();
    ctx.scale(scale,scale);
    const path=glyphPaths[kind];
    ctx.fillStyle="rgba(9,22,31,.82)";
    ctx.fill(path);
    stroke(ctx,path,"rgba(3,12,20,.84)",3.1);
    stroke(ctx,path,color,1.2);
    ctx.restore();
  }

  function facilities(ctx,map,markScale,mobile) {
    for (const p of map.stations) {
      if (!p.visible) continue;
      const old=p.type==="lift";
      const color=old?"#c8a778e6":p.major?"#d2edf0e6":"#9bbbc2e6";
      ctx.save();
      ctx.translate(p.x,p.y);
      ctx.scale(markScale,markScale);
      dot(ctx,0,0,p.major?2:1.1,color);
      segment(ctx,[[0,-1],[0,-7]],color,.75);
      ctx.translate(0,-12);
      if (p.major) window.RidgeMarks.drawLandmark(ctx,"outpost",0,0,11);
      else symbol(ctx,p.type,color,.83);
      if (p.name && (!mobile || p.major)) {
        const left=p.side<0 && !(mobile && p.major);
        type(ctx,p.name,left?-13:13,1,p.major?12:10.2,color,{right:left,weight:550});
        if (p.code) type(ctx,p.code,left?-13:13,13,9.5,"#aac3cae6",{right:left,mono:true});
      }
      ctx.restore();
    }
  }

  function tracks(ctx,map,selected) {
    const p=map.paths;
    for (const path of [p.west,p.north,p.service]) {
      stroke(ctx,path,"rgba(5,18,27,.71)",2.8);
      stroke(ctx,path,"rgba(134,180,192,.72)",.85);
    }
    stroke(ctx,p.wire,"rgba(20,18,15,.7)",2.4);
    stroke(ctx,p.wire,"rgba(202,161,101,.81)",1.05,[7,3.5,1.5,3.5]);
    stroke(ctx,p.cirque,"rgba(14,24,30,.69)",1.95);
    stroke(ctx,p.cirque,"rgba(186,204,199,.71)",.9,[2.5,3]);
    stroke(ctx,p.bank,"rgba(26,28,26,.72)",2.4);
    stroke(ctx,p.bank,"rgba(197,188,160,.78)",.9,[2.5,3.5]);
    stroke(ctx,p.south,"rgba(9,20,23,.78)",selected==="transfer"?3.9:3.1);
    stroke(ctx,p.south,selected==="transfer"?"#74bbcdde":"#8eacaab8",selected==="transfer"?2.5:1.45);
    stroke(ctx,p.south,selected==="transfer"?"#daf5efde":"#c5d9cbbf",.75);
    const [north,south]=map.bridgeEnds;
    ctx.save();ctx.translate(north.x,north.y);
    ctx.rotate(Math.atan2(south.y-north.y,south.x-north.x));
    const span=Math.hypot(south.x-north.x,south.y-north.y);
    ctx.fillStyle="rgba(42,56,61,.94)";ctx.fillRect(0,-2.4,span,4.8);
    for (const y of [-2.4,2.4]) segment(ctx,[[0,y],[span,y]],"#c4d2c6dc",.9);
    for (const x of [0,span/3,2*span/3,span]) segment(ctx,[[x,-4],[x,4]],"#aabbb8dc",1.25);
    ctx.restore();
    stroke(ctx,p.itinerary,"rgba(4,21,28,.74)",selected==="route"?3.65:2.75);
    stroke(ctx,p.itinerary,selected==="route"?"#61acc0de":"#508b94bf",selected==="route"?2.2:1.65);
    stroke(ctx,p.itinerary,selected==="route"?"#d2f3edde":"#b8dbd5da",selected==="route"?1.03:.83);

    // Direction marks share the local ground tangent. Hidden samples leave a gap in the ink.
    const road=selected==="transfer"?map.south:map.profile;
    const samples=road.points;
    for (let part=1; part<=8; part++) {
      const target=part/9*road.length;
      const i=samples.findIndex(v=>v.distance>=target);
      const p0=samples[i-1], p1=samples[i], p2=samples[i+1];
      if (!p0 || !p2 || !p0.visible || !p1.visible || !p2.visible) continue;
      ctx.save();
      ctx.translate(p1.x,p1.y);
      ctx.rotate(Math.atan2(p2.y-p0.y,p2.x-p0.x));
      segment(ctx,[[-3.3,-2.8],[.5,0],[-3.3,2.8]],"#c7ecede6",1.35);
      ctx.restore();
    }
  }

  function hazard(ctx,area,markScale,mobile,label) {
    const tone="#d9a578e6";
    for (const quad of area.fills) {
      ctx.beginPath();
      quad.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
      ctx.closePath();
      ctx.fillStyle="rgba(199,123,68,.115)";
      ctx.fill();
    }
    stroke(ctx,area.left,"rgba(46,33,28,.65)",2);
    stroke(ctx,area.left,"rgba(222,163,110,.87)",1);
    stroke(ctx,area.right,"rgba(213,154,105,.83)",1,[4.5,2.5]);
    stroke(ctx,area.crown,tone,1.5);
    ctx.save();
    ctx.translate(area.note.x,area.note.y);
    ctx.scale(markScale,markScale);
    segment(ctx,[[-1,0],[-7,-9],[-15,-9]],"rgba(222,181,141,.82)",.8);
    ctx.translate(-20,-11);
    const sign=new Path2D("M-4 3 L0 -5 4 3 Z M0 -2 V0 M0 1 V1.5");
    ctx.fillStyle="rgba(38,31,28,.80)";
    ctx.fill(sign);
    stroke(ctx,sign,tone,1);
    if (!mobile) type(ctx,label,-8,3,10.3,"#e0c4a8e6",{weight:550,right:true});
    ctx.restore();
  }

  function ellipseArc(ctx,rx,ry,a,b,ink,width,rotation=-.18) {
    ctx.beginPath();
    ctx.ellipse(0,0,rx,ry,rotation,a,b);
    ctx.strokeStyle=ink;
    ctx.lineWidth=width;
    ctx.stroke();
  }

  function candidate(ctx,id,p,active,t,markScale,mobile) {
    const site=sites[id];
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.scale(markScale,markScale);
    const foreground=active?"#e2ffffe6":"#b8dee4e6";
    if (active) {
      const bite=Math.max(0,1-Math.abs(t-.20)/.20);
      const settle=Math.min(1,t/.54);
      const radius=36+13*bite;
      // Two rims have different foreshortening and a shared bead at the left lip.
      ctx.save();
      ctx.rotate(-.20);
      ellipseArc(ctx,radius,15,0.1,2.85,"rgba(10,24,37,.88)",3.6,0);
      ellipseArc(ctx,radius,15,0.1,2.85,"#72bdd0e6",1.25,0);
      ellipseArc(ctx,32,10.7,3.11,5.75,"rgba(158,211,221,.85)",.85,0);
      ellipseArc(ctx,29,9,4.1,4.96,"#badde4e6",1.6,0);
      if (bite>0) ellipseArc(ctx,radius+6,18,3.2,5.65,`rgba(123,216,246,${.86*bite})`,2.3,0);
      dot(ctx,-31.9,2,.95,"#d3f7efe6");
      ctx.restore();

      // Near-side altitude tag swings into view. The distant ID stays narrow along its tangent.
      ctx.save();
      ctx.globalAlpha*=.40+.60*settle;
      ctx.translate(-28,12);
      ctx.rotate(-.73);
      ctx.scale(.82+.18*settle,1);
      segment(ctx,[[-21,1],[-3,1]],"#a9dce4e6",.7);
      dot(ctx,0,0,1.65,"#c2f4f3e6");
      type(ctx,`${Math.round(p.elevation)} m`,-5,-2,8.7,"#c8dfe2e6",{mono:true,right:true});
      ctx.restore();
      ctx.save();
      ctx.translate(13,-16);
      ctx.transform(.79,-.12,-.25,.91,0,0);
      type(ctx,site.code,0,0,9,"#d8eef0e6",{mono:true});
      ctx.restore();
    } else {
      ctx.save();
      ctx.rotate(-.16);
      ellipseArc(ctx,15,6,0.15,2.75,"#9bc8d0e6",.9,0);
      ctx.restore();
      if (!mobile) {
        const offset=id==="route"?-15:16;
        type(ctx,site.name,offset,-11,12,foreground,{right:offset<0,weight:550});
      }
    }
    dot(ctx,0,0,active?2.6:1.8,active?"#acf8ffe6":"#c1e4dfe6");
    segment(ctx,[[0,-1],[0,active?-9:-7]],foreground,1);
    window.RidgeMarks.drawLandmark(ctx,site.symbol,0,active?-15:-12,active?14:11);
    ctx.restore();
  }

  function endpointFlash(ctx,point,progress,markScale,delay) {
    const phase=(progress-delay)/.34;
    if (phase<=0 || phase>=1) return;
    ctx.save();
    ctx.translate(point.x,point.y);
    ctx.scale(markScale,markScale);
    ctx.globalAlpha=.87*Math.sin(phase*Math.PI);
    ellipseArc(ctx,11+phase*10,5+phase*3,.2,3.0,"#a1f0f3e6",1.7);
    ellipseArc(ctx,12+phase*9,5+phase*2,3.6,5.7,"#d6ffffe6",1.05);
    dot(ctx,0,0,2.8,"#eaffffe6");
    ctx.restore();
  }

  function paint(ctx,view,selected,transition=1,courseInk=0) {
    const map=geometry();
    const mobile=view.width<700;
    const markScale=mobile?clamp(.90/view.scale,.8,2.6):clamp(1/Math.sqrt(view.scale),.76,1.55);
    ctx.save();
    ctx.translate(view.ox,view.oy);
    ctx.scale(view.scale,view.scale);
    ctx.lineJoin="round";
    ctx.lineCap="round";
    if (!mobile && courseInk<1) {
      for (const place of map.names) {
        ctx.save();
        ctx.translate(place.x,place.y);
        ctx.rotate(place.angle);
        ctx.globalAlpha=.66*(1-courseInk);
        type(ctx,place.text,0,0,13.5*markScale,"#d1d9d5e6",{halo:2});
        ctx.restore();
      }
    }
    ctx.globalAlpha=1-.74*courseInk;
    hazard(ctx,map.chute,markScale,mobile,"东坡雪崩槽");
    hazard(ctx,map.flood,markScale,mobile,"河滩漫水区");
    tracks(ctx,map,selected);
    yards(ctx,map);
    if (courseInk===1) { ctx.restore();return; }
    ctx.globalAlpha=1-courseInk;
    facilities(ctx,map,markScale,mobile);
    for (const id of Object.keys(sites)) {
      if (id!==selected) candidate(ctx,id,map[id],false,1,markScale,mobile);
    }
    if (sites[selected]) candidate(ctx,selected,map[selected],true,clamp(transition,0,1),markScale,mobile);
    if (selected==="route") {
      endpointFlash(ctx,map.outpost,transition,markScale,0);
      endpointFlash(ctx,map.station,transition,markScale,.045);
    }
    ctx.restore();
  }

  function hit(x,y,view) {
    for (const id of Object.keys(sites)) {
      const p=anchor(id,view);
      if (Math.hypot(x-p.x,y-p.y+5)<=23) return id;
      const labelX=(x-p.x)*(id==="route"?-1:1);
      if (view.width>=700 && labelX>10 && labelX<79 && y>p.y-28 && y<p.y+1) return id;
    }
    const px=(x-view.ox)/view.scale, py=(y-view.oy)/view.scale;
    const threshold=10/view.scale;
    const map=geometry();
    for (const [id,profile] of [["route",map.profile],["transfer",map.south]]) {
      if (profile.points.some(p=>p.visible && Math.hypot(p.x-px,p.y-py)<=threshold)) return id;
    }
    return null;
  }

  function routeProfile(land,vertices,smooth=true) {
    const nodeIndices=[];
    const points=sample(land,vertices,smooth,nodeIndices);
    const peakIndex=points.reduce((peak,p,i)=>p.elevation>points[peak].elevation?i:peak,0);
    return {points,length:points.at(-1).distance,peakIndex,nodeIndices,path:visiblePath(points)};
  }

  window.RidgeMap = {
    sites,paint,anchor,hit,
    siteGround(id) {const p=geometry()[id];return [p.wx,p.wz];},
    get southProfile(){return geometry().south;},
    get bridgeIndex(){return geometry().south.nodeIndices[southRoad.indexOf(bridge)];},
    surveyRoads(ctx) {
      const p=geometry().paths;
      ctx.lineCap="round";ctx.lineJoin="round";
      for (const path of [p.cirque,p.service,p.wire,p.bank]) stroke(ctx,path,"rgba(52,185,192,.71)",1.5);
      for (const path of [p.west,p.itinerary,p.north,p.south]) {
        stroke(ctx,path,"rgba(46,198,207,.20)",6);
        stroke(ctx,path,"rgba(111,232,225,.93)",2.2);
      }
    },
    measureRoute(vertices) {
      return routeProfile(window.RidgeLand,vertices,false);
    },
    get profile(){return geometry().profile;},
    get stationCompound(){return geometry().compounds[0];},
  };
})();
