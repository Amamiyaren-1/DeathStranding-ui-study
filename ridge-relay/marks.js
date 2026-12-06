/* Small, transparent field drawings for the relay terminal. */
(() => {
  "use strict";

  const metal = {
    shadow: "rgba(14,31,42,.63)",
    wall: "rgba(39,62,73,.63)",
    roof: "rgba(95,126,137,.60)",
    line: "rgba(155,195,205,.74)",
    edge: "rgba(214,235,237,.89)",
    blue: "rgba(162,225,238,.87)",
  };

  function drawing(canvas, width, height) {
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    // Measure the layout box even while the inventory is folding into its top edge.
    const cssWidth = canvas.clientWidth || width;
    const cssHeight = canvas.clientHeight || height;
    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
    const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / width, canvas.height / height);
    ctx.setTransform(scale, 0, 0, scale,
      (canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    return ctx;
  }

  function path(ctx, points, fill, stroke, weight = 0.8, close = true) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
    if (close) ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = weight;
      ctx.stroke();
    }
  }

  function line(ctx, points, color, weight = 0.8) {
    path(ctx, points, null, color, weight, false);
  }

  function dot(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawStation(canvas, level = .74) {
    const ctx = drawing(canvas, 144, 110);
    if (!ctx) return;
    const {sheds} = window.RidgeMap.stationCompound;
    const intake = sheds[2];
    const dockTop = 9;
    const fraction = Math.max(0, Math.min(1, level > 1 ? level / 100 : level));
    const mix = (a,b,t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];
    // Use the east gable of the receiving bay as the horizontal datum of the figure.
    const intakeX = (intake.p[1].x+intake.p[2].x)/2;
    const intakeY = (intake.p[1].y+intake.p[2].y)/2;
    function project(point) {
      return [114+(point.x-intakeX)*1.88, 59.4+dockTop/2+(point.y-intakeY)*1.88];
    }
    // Each roof and eave uses the very same four projected corners as its map counterpart.
    function position(shed,u,v,h) {
      const [a,b,c,d] = shed.p.map(project);
      const [x,y] = mix(mix(a,b,u),mix(d,c,u),v);
      return [x,y-h];
    }
    function shedDrawing(shed,height,pitch,bays,door = false) {
      const p = (u,v,h) => position(shed,u,v,h);
      const left = p(0,.47,height+pitch), right = p(1,.47,height+pitch);
      path(ctx,[p(0,1,0),p(1,1,0),p(1,1,height),p(0,1,height)],metal.wall,metal.line);
      path(ctx,[p(1,0,0),p(1,1,0),p(1,1,height),right,p(1,0,height)],
        metal.shadow,metal.line);
      path(ctx,[p(0,0,height),p(1,0,height),right,left],
        "rgba(113,145,153,.49)",metal.line,.58);
      path(ctx,[left,right,p(1,1,height),p(0,1,height)],metal.roof,metal.edge,.8);
      for (let i=1;i<bays;i++) {
        line(ctx,[p(i/bays,.49,height+pitch),p(i/bays,1,height)],metal.line,.55);
        line(ctx,[p(i/bays,1,height-.8),p(i/bays,1,1.2)],metal.line,.48);
      }
      if (bays >= 3) {
        path(ctx,[p(.08,1,height*.54),p(.84,1,height*.54),
          p(.84,1,height*.72),p(.08,1,height*.72)],"rgba(181,213,215,.71)",null);
        line(ctx,[p(.08,1,.8),p(.91,1,.8)],metal.line,.62);
      }
      if (door) {
        path(ctx,[p(1,.13,.6),p(1,.87,.6),p(1,.87,height-.65),p(1,.13,height-.65)],
          "rgba(7,23,31,.67)",metal.edge,.72);
        for (let i=1;i<=3;i++) {
          const y=1.1+i*(height-3)/4;
          line(ctx,[p(1,.17,y),p(1,.81,y)],"rgba(142,185,194,.62)",.5);
        }
      }
    }

    // The narrow loading apron links the east bay, freight shed and cable stores.
    const apron = [[11,78],[37,63],[70,53],[94,48],[116,50],[129,60],[131,71],
      [125,80],[111,89],[83,99],[36,109],[25,109],[12,94]];
    path(ctx,apron,"rgba(68,91,97,.24)",null);
    line(ctx,[[11,78],[37,63],[70,53],[84,50]],"rgba(157,182,180,.38)",.55);
    line(ctx,[[129,60],[131,71],[125,80],[111,89],[83,99],[36,109],[25,109]],
      "rgba(161,192,194,.62)",.72);
    line(ctx,[[123,81],[111,90.5],[87,99.5]],"rgba(105,144,154,.52)",.6);
    line(ctx,[[30,106],[62,96],[79,91],[102,79],[116,72],[120,66]],
      "rgba(181,203,199,.53)",.72);
    line(ctx,[[63,94],[78,89],[101,77],[114,71]],"rgba(139,167,165,.48)",.56);
    for (let i=0;i<3;i++) {
      line(ctx,[[70+i*3.7,96-i*1.7],[72.5+i*3.7,98.5-i*1.7]],metal.line,.62);
    }

    // Rear equipment skids and the braced antenna stand behind the long freight shed.
    shedDrawing(sheds[4],3.1,.5,1);
    shedDrawing(sheds[5],3.1,.5,1);
    const [mx,my] = position(sheds[5],.52,.55,3.2);
    const mast = (x,h) => [mx+x,my-h];
    line(ctx,[mast(-5,0),mast(0,35),mast(4.5,0)],metal.edge,.82);
    line(ctx,[mast(-10,-1),mast(0,31),mast(11,-1)],"rgba(149,187,193,.46)",.52);
    for (let i=0;i<4;i++) {
      const h=3+i*6.3, a=(34-h)/7.4, b=(28-h)/7.4;
      line(ctx,[mast(-a,h),mast(b,h+6),mast(-b,h+6)],metal.line,.65);
    }
    line(ctx,[mast(0,33),mast(0,40)],metal.edge,.8);
    for (const [h,w] of [[33,6.8],[28.5,4.8]]) {
      line(ctx,[mast(-w,h-.9),mast(w,h+.9)],metal.edge,.95);
      for (const t of [-.75,0,.75]) {
        line(ctx,[mast(w*t-1,h+t-1.4),mast(w*t+1,h+t+1.4)],metal.line,.58);
      }
    }

    shedDrawing(sheds[0],12.3,3.8,5);
    shedDrawing(sheds[1],9.6,2.6,3);
    shedDrawing(intake,dockTop,1.8,2,true);
    shedDrawing(sheds[3],3.2,.4,4);
    const p = (u,v,h) => position(sheds[3],u,v,h);
    line(ctx,[p(.05,.88,3.3),p(.05+.88*fraction,.88,3.3)],metal.blue,1.2);
    const door = position(intake,1,.5,dockTop/2);
    dot(ctx,door[0],door[1],1.2,metal.blue);
    line(ctx,[[door[0]+2.2,door[1]],[139,door[1]]],"rgba(159,213,226,.69)",.8);
    // The leader reaches the physical canvas edge even when its aspect ratio changes.
    const matrix=ctx.getTransform();
    line(ctx,[[139,door[1]],[(canvas.width-matrix.e)/matrix.a,door[1]]],
      "rgba(159,213,226,.46)",.6);
  }

  function drawLandmark(ctx,kind,x,y,size) {
    const r = size*.44;
    const edge = kind==="summit" ? "rgba(247,192,125,.92)" : "rgba(194,232,238,.93)";
    const dark = "rgba(13,32,42,.78)";
    ctx.save();
    ctx.translate(x,y);
    ctx.beginPath();
    if (kind==="summit") {
      ctx.moveTo(0,-r); ctx.lineTo(r,0); ctx.lineTo(0,r); ctx.lineTo(-r,0); ctx.closePath();
    } else if (kind==="relay") {
      ctx.arc(0,0,r,0,Math.PI*2);
    } else {
      ctx.rect(-r,-r,r*2,r*2);
    }
    ctx.fillStyle = kind==="summit" ? "rgba(112,69,33,.71)" : dark;
    ctx.fill();
    ctx.lineWidth = Math.max(.95,size*.12);
    ctx.strokeStyle = edge;
    ctx.stroke();
    if (kind==="relay") line(ctx,[[-r*.52,0],[r*.52,0]],edge,Math.max(.9,size*.13));
      if (kind==="bridge") line(ctx,[[-r*.76,0],[r*.76,0]],edge,Math.max(.8,size*.11));
    if (kind==="summit") dot(ctx,0,0,Math.max(.65,size*.11),edge);
    ctx.restore();
  }

  function drawPack(canvas, kind) {
    const ctx = drawing(canvas, 46, 35);
    if (!ctx) return;
    if (kind === "battery") {
      path(ctx, [[4,14],[27,6],[41,12],[18,21]], "#435861df", metal.edge, 1);
      path(ctx, [[4,14],[18,21],[18,31],[4,24]], "#243a43df", metal.line, 0.9);
      path(ctx, [[18,21],[41,12],[41,22.5],[18,31]], "#2e4954df", metal.edge, 1);
      // The twin recessed banks and raised posts survive the small inventory size.
      path(ctx, [[10,13],[25.5,7.5],[30,9.4],[14.5,15.1]], "#192a34df", "#a0bec6df", 0.65);
      path(ctx, [[16,16],[32,10.2],[36.5,12],[20.5,18.1]], "#192a34df", "#a0bec6df", 0.65);
      [[11,12],[26,7],[31.8,9.8]].forEach(([x,y]) => {
        line(ctx, [[x,y+1],[x,y-1]], metal.edge, 1.5);
      });
      line(ctx, [[8,16.1],[8,22.3],[13,24.8]], metal.line, 0.8);
      line(ctx, [[21.5,22],[27.5,19.7]], metal.blue, 1.15);
      [31, 33.7, 36.4].forEach((x,i) => line(ctx, [[x,18-i],[x,22-i]], metal.line, 0.8));
      return;
    }

    // An alpine piton tapers to a split blade. A separate closed eye carries cable.
    path(ctx, [[4,28.8],[22.6,12.3],[28.2,12.9],[27.2,17.1],[8.5,29.0]],
      "#506772df", metal.edge, 1);
    path(ctx, [[4,28.8],[21.5,19.4],[27.2,17.1],[9.1,29.8]],
      "#24414edf", metal.line, 0.75);
    line(ctx, [[9.8,25.8],[23.2,15]], "#aecad0df", 0.7);
    path(ctx, [[22.5,12.1],[23.5,8.6],[28.7,4.2],[34.4,4.7],[37.0,8.2],
      [36.5,12.2],[30.7,16.8],[26.1,16.9]], "#344c57df", metal.edge, 1);
    path(ctx, [[27.4,10.5],[30.4,7.2],[33.4,7.8],[33.9,10],[30.7,12.8],[28.6,12.8]],
      "#0d1c26df", metal.line, 0.8);
    line(ctx, [[32,10],[37.8,11.8],[40.9,17.2],[40.5,21.8],[38.9,23.0],
      [36.6,21.2],[35.3,15.4],[32,11.7]], "#91bdc5df", 0.83);
  }

  function drawSigil(canvas) {
    const ctx = drawing(canvas, 45, 45);
    if (!ctx) return;
    path(ctx, [[3,31],[17.5,11.1],[21.5,16.6],[31.3,4.8],[42,27.1],[30.7,20.4],
      [31.1,13.9],[22.1,25.0],[17.7,19.3],[9.8,29.9]], "#dcf0f2df", null);
    path(ctx, [[8.7,33.6],[18.6,25.1],[21.6,29.3],[27.8,22.7],[25.5,30.9],
      [18.3,34.1],[22,29.4],[18.8,28.1]], "#77c2d7df", null);
    line(ctx, [[3.3,38.1],[22.3,36.7],[32.6,29.9],[40.5,29.1]], "#74b8cadf", 1.05);
    dot(ctx, 40.5, 29.1, 1.7, "#ccf3f5df");
  }

  function drawCompass(canvas) {
    const ctx = drawing(canvas, 66, 66);
    if (!ctx) return;
    const cx = 33, cy = 36;
    function radial(degrees, r) {
      const angle = degrees * Math.PI / 180;
      return [cx + Math.sin(angle) * r, cy - Math.cos(angle) * r];
    }
    for (let a = -75; a <= 75; a += 15) {
      if (!a) continue;
      const major = Math.abs(a) % 45 === 0;
      line(ctx, [radial(a, major ? 22.1 : 23.5), radial(a,26.2)],
        major ? "#a7c6cedf" : "#658793df", major ? 0.9 : 0.55);
    }
    line(ctx, [[6,36],[24,36]], "#8aabb7df", 0.68);
    line(ctx, [[42,36],[60,36]], "#8aabb7df", 0.68);
    line(ctx, [[12,34.5],[12,37.5]], "#9bb8c0df", 0.8);
    line(ctx, [[54,34.5],[54,37.5]], "#9bb8c0df", 0.8);
    path(ctx, [[33,14.2],[38.6,38.4],[33,35.3]], "#def1f2df", "#b1d1d9df", 0.64);
    path(ctx, [[33,14.2],[33,35.3],[27.4,38.4]], "#436575df", "#badce2df", 0.76);
    path(ctx, [[28.3,40.6],[33,37.8],[37.7,40.6],[33,54.9]], "#243e4cdf", "#7b9eaadf", 0.73);
    line(ctx, [[33,39],[33,52]], "#577380df", 0.55);
    // A letterform drawn on the same pixel grid as the bearing marks.
    line(ctx, [[30.3,9.6],[30.3,3.6],[35.7,9.6],[35.7,3.6]], "#e3f2f3df", 1);
  }

  window.RidgeMarks = {drawStation, drawPack, drawSigil, drawCompass, drawLandmark};
})();
