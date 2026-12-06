/* Projected warning dial. All input points are already in the 1440 x 1080
   observer's view; the underlying visor has already been mirrored. */
(() => {
  "use strict";

  const tau = Math.PI * 2;
  const rad = degrees => degrees * Math.PI / 180;
  const clamp = n => Math.max(0, Math.min(1, n));
  function smooth(n) {
    const t = clamp(n);
    return t * t * (3 - 2 * t);
  }
  function line(c, ax, ay, bx, by, ink, width) {
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by);
    c.strokeStyle = ink; c.lineWidth = width; c.stroke();
  }
  function circle(c, x, y, r, ink) {
    c.beginPath(); c.arc(x, y, r, 0, tau); c.fillStyle = ink; c.fill();
  }
  function band(c, inner, outer, start, end, ink) {
    c.beginPath();
    c.arc(0, 0, outer, start, end);
    c.arc(0, 0, inner, end, start, true);
    c.closePath(); c.fillStyle = ink; c.fill();
  }
  function rim(c, radius, start, end, color, width) {
    c.beginPath(); c.arc(0, 0, radius, start, end);
    c.lineWidth = width; c.strokeStyle = color; c.stroke();
  }
  function pathFill(c, path, color) {
    c.fillStyle = color; c.fill(path);
  }
  function screenClip(path) {
    const cut = new Path2D();
    cut.rect(60, 0, 1320, 990); cut.addPath(new Path2D(path));
    return cut;
  }

  // The tether lies behind the existing title strip, command band, central
  // arc and the body callout. Keep their optical edges, including antialiasing.
  const foregroundMasks = [
    screenClip("M1036 488L812 504 811 553 1036 536Z"),
    screenClip("M1166 532L672 574 672 608 1166 572Z"),
    screenClip("M1055 574C998 662 889 669 795 600L795 609C889 678 998 671 1055 583Z"),
    screenClip("M930 289L1018 290 1025 316 1035 321 1038 335 916 335 914 318 935 317Z")
  ];

  // The bright lip in the 19.500 s frame fits an 88 by 83 px pair of
  // semiaxes at 45 degrees (screen y down). This is one equivalent pose;
  // roll preserves the measured -10.4 degree baseline of the inset legend.
  function dialPlane(v) {
    const turn = smooth((v.open - .12) / .88);
    const edge = 1 - turn;
    const yaw = rad(59*edge + 14.04*turn), pitch = rad(27*edge + 13.63*turn);
    const roll = rad(-13*edge - 5.69*turn);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    // Preserve the old projected area at every opening angle (the
    // determinant of its former basis); only redistribute width and height.
    const footprint = .3864 + turn*(.6764 + .1146*turn);
    const scale = Math.sqrt(footprint / (cy*cp));
    const a = scale * (cy * cr + sy * sp * sr), b = scale * cp * sr;
    const c = scale * (-cy * sr + sy * sp * cr), d = scale * cp * cr;
    // The source shows 7–8 px of cyan beyond the white lip on the left.
    // The larger back rim supplies part of that reveal at the panel scale.
    const zX = -15 + 6.4*turn, zY = -4 + 3*turn;
    const det = a*d - b*c;
    return {
      x: 1060 - 34*turn, y: 118 - 22*turn,
      a, b, c, d, zX, zY,
      etchX: .43 * (d*zX - c*zY) / det,
      etchY: .43 * (a*zY - b*zX) / det
    };
  }
  function project(p, x, y) {
    return { x: p.x + p.a*x + p.c*y, y: p.y + p.b*x + p.d*y };
  }

  function rimContact(p, source) {
    // Pull the hub-to-bead ray back onto the tilted face and intersect its
    // circle. The collar and the shaft then meet on the same line as the hub.
    const dx = source.x - p.x, dy = source.y - p.y;
    const angle = Math.atan2(p.a*dy - p.b*dx, p.d*dx - p.c*dy);
    return {angle, point:project(p,128*Math.cos(angle),128*Math.sin(angle))};
  }
  function mast(c, v, dock) {
    const q = v.source;
    const reach = Math.hypot(dock.x - q.x, dock.y - q.y);
    const tilt = Math.atan2(dock.y - q.y, dock.x - q.x);
    const run = smooth(v.open / .42) * reach;
    c.save();
    for (const mask of foregroundMasks) c.clip(mask, "evenodd");
    c.translate(q.x, q.y); c.rotate(tilt);
    line(c, 2, -3.6, run, -3.6, "rgba(66,140,146,.75)", 1.9);
    line(c, 2, 0, run, 0, "#d5d7cb", 1.6);
    line(c, 8, 2.8, run, 2.8, "rgba(74,101,101,.62)", .8);
    if (run > reach*.56) {
      // A tapered shadow and a cut silver edge locate the diagonal in the
      // same narrow optical planes as the original caution mast.
      const shoulder = Math.min(run-3, reach*.83);
      const saddle = reach*.36;
      c.beginPath(); c.moveTo(saddle, -7); c.lineTo(saddle+28, -15);
      c.lineTo(shoulder, -8.7); c.lineTo(saddle+30, -9.3); c.closePath();
      c.fillStyle = "#3b5a60"; c.fill();
      line(c, saddle+29, -14.4, shoulder, -8.7, "#7fa0a0", 1.25);
      line(c, saddle+31, -10.5, shoulder-9, -8.8, "#25777d", 1.2);
      for (let i = 0; i < 9; i++) {
        const x = saddle+36+i*9.1;
        if (x<shoulder-10) line(c,x,-11.6,x+1.1,-8,"#4c959a",1);
      }
      circle(c, saddle-7, 0, 5.1, "#7a2838");
      circle(c, saddle-7, 0, 2.5, "#f3dcd0");
    }
    if (run >= reach-1) {
      line(c, reach-16, -3.5, reach-3, -3.5, "#8aced0", 2);
      circle(c, reach, 0, 3.8, "#b1bdb3");
    }
    c.restore();
  }

  const socket = new Path2D("M116 -9L126 -6 129 0 124 6 116 7 121 0Z");
  function registration(c, p, angle, size) {
    const x = Math.cos(angle)*121, y = Math.sin(angle)*121;
    c.save(); c.translate(p.x,p.y); c.transform(p.a,p.b,p.c,p.d,0,0);
    c.translate(x,y);
    circle(c,-2.5,1,size+1.1,"rgba(121,112,53,.48)");
    circle(c,0,0,size,"#e1c449");
    rim(c,size-.8,rad(190),rad(295),"rgba(255,237,154,.73)",.9);
    c.restore();
  }

  function rearDial(c, p) {
    c.save(); c.translate(p.x+p.zX,p.y+p.zY);
    c.transform(p.a,p.b,p.c,p.d,0,0);
    const glass = c.createRadialGradient(-14,-8,57,-2,3,130);
    glass.addColorStop(0,"rgba(27,50,52,.10)");
    glass.addColorStop(.45,"rgba(95,137,139,.13)");
    glass.addColorStop(.83,"rgba(146,178,177,.29)");
    glass.addColorStop(1,"rgba(207,208,187,.37)");
    circle(c,0,0,126,glass);
    rim(c,127,rad(157),rad(449),"#4a8b8c",2.3);
    rim(c,124,0,tau,"#779591",.95);
    rim(c,99,rad(212),rad(329),"rgba(89,128,128,.55)",.9);
    c.restore();
  }

  const zeroAngle = rad(123), gridAngle = rad(21);
  let grain;
  function scanGrain(c) {
    if (!grain) {
      const tile = document.createElement("canvas");
      tile.width=128; tile.height=128;
      const tc=tile.getContext("2d"), pixels=tc.createImageData(128,128);
      let seed=948;
      for (let y=0; y<128; y++) {
        for (let x=0; x<128; x++) {
          seed=(Math.imul(1664525,seed)+1013904223)>>>0;
          const k=(x+y*128)*4;
          const stripe=Math.sin(tau*(y*53+x*3)/128);
          const n=seed/4294967296;
          pixels.data[k]=n>.51?191:36;
          pixels.data[k+1]=n>.51?213:59;
          pixels.data[k+2]=n>.51?201:64;
          pixels.data[k+3]=10+20*Math.abs(stripe*.55+n-.5);
        }
      }
      tc.putImageData(pixels,0,0);
      grain=c.createPattern(tile,"repeat");
    }
    c.fillStyle=grain;
    c.beginPath(); c.arc(0,0,125,0,tau); c.arc(0,0,88,0,tau,true);
    c.fill("evenodd");
  }
  function measuringFace(c, v, p, socketAngle) {
    const glass = c.createLinearGradient(-98,-105,91,119);
    glass.addColorStop(0,"rgba(216,220,203,.55)");
    glass.addColorStop(.28,"rgba(146,170,164,.47)");
    glass.addColorStop(.59,"rgba(65,97,100,.19)");
    glass.addColorStop(1,"rgba(176,192,181,.47)");
    band(c,96,125,0,tau,glass);
    const well = c.createRadialGradient(-6,-1,43,0,0,104);
    well.addColorStop(0,"rgba(24,32,34,.03)");
    well.addColorStop(.69,"rgba(50,68,68,.15)");
    well.addColorStop(1,"rgba(157,178,170,.31)");
    circle(c,0,0,100,well);
    scanGrain(c);
    rim(c,124.2,rad(136),rad(492),"#bdc9be",1.3);
    rim(c,123,rad(222),rad(342),"#487c86",1.2);
    rim(c,126.2,rad(168),rad(236),"rgba(80,181,183,.75)",1.65);
    rim(c,125.8,rad(306),rad(379),"rgba(165,135,155,.7)",.95);

    // Etched inside the glass. The scale sits farther back while the dial is
    // edge-on; the needles share a pivot on the face in front of it.
    c.save();
    c.translate(p.etchX,p.etchY);
    for (let i=-10; i<=18; i++) {
      const angle = zeroAngle - i*gridAngle/5, major = i%5===0;
      const r = major ? 97 : 104;
      const x=Math.cos(angle), y=Math.sin(angle);
      line(c,r*x,r*y,113*x,113*y,major?"#b1d2c9":"#73979a",major?1.8:.9);
    }
    rim(c,96,rad(45),rad(159),"rgba(96,172,175,.88)",1);
    for (let i=0; i<=2; i++) {
      const angle=zeroAngle-i*gridAngle;
      c.save(); c.translate(88*Math.cos(angle),88*Math.sin(angle));
      c.rotate(angle-Math.PI/2);
      c.scale(-1,1); c.fillStyle="#a1b1a8";
      c.font="600 7.2px Consolas, monospace"; c.textAlign="center";
      c.fillText(String(i),0,2); c.restore();
    }
    c.save(); c.translate(-15,-59); c.rotate(-.08); c.scale(-1,1);
    c.textAlign="center"; c.font="600 9px Consolas, monospace";
    c.fillStyle="#547e82"; c.fillText("NAV - Gy. 12",1.8,2);
    c.fillStyle="#c4cbbd"; c.fillText("NAV - Gy. 12",0,0);
    c.restore();
    c.restore();

    const reading = zeroAngle - v.deviation * gridAngle;
    if (v.deviation > .002) {
      const red = c.createRadialGradient(0,0,6,0,0,101);
      red.addColorStop(0,"#772537");
      red.addColorStop(.27,"#be223e");
      red.addColorStop(1,"#f32848");
      c.beginPath(); c.moveTo(0,0); c.arc(0,0,99,reading,zeroAngle);
      c.closePath(); c.fillStyle=red; c.fill();
      rim(c,99,reading,zeroAngle,"#ff5869",1.4);
      rim(c,89,reading,zeroAngle,"rgba(130,29,51,.63)",.9);
    }
    c.save(); c.rotate(zeroAngle);
    line(c,-15,1.4,122,1.4,"#4a9a9e",4.1);
    line(c,3,0,124,0,"#95c4bd",2.3);
    c.restore();

    c.save(); c.rotate(reading);
    // Seen edge-on at zero, the red bevel is the first hint of the sector.
    // Its inner edge follows the pointer exactly when the two bearings part.
    c.beginPath(); c.moveTo(-10,.5); c.lineTo(22,5); c.lineTo(95,1.5);
    c.lineTo(117,.3); c.lineTo(18,-.8); c.closePath();
    c.fillStyle="#d82a45"; c.fill();
    c.beginPath(); c.moveTo(-17,0); c.lineTo(-7,-3.8);
    c.lineTo(86,-1.9); c.lineTo(125.8,0); c.lineTo(15,2.3);
    c.closePath(); c.fillStyle="#eee7d4"; c.fill();
    line(c,19,-1,82,-1,"#ffe7cb",.7); c.restore();
    circle(c,0,0,6.1,"#41666a"); circle(c,0,0,3.6,"#d6d8cb");
    circle(c,-.45,-.2,1.65,"#36555a");

    // The near flange occludes the outer tips at zero. The notch at the
    // second major graduation uncovers the tip as the reading approaches peak.
    const lip = c.createLinearGradient(0,68,-27,125);
    lip.addColorStop(0,"#3c565b"); lip.addColorStop(.67,"#839c9a");
    lip.addColorStop(1,"#adbaac");
    for (const [a,b] of [[25,72],[90,165]]) {
      band(c,116,125,rad(a),rad(b),lip);
      rim(c,116,rad(a),rad(b),"#638b8c",1.3);
      rim(c,124.5,rad(a),rad(b),"#cbd2c3",1.55);
    }
    c.save(); c.rotate(socketAngle);
    pathFill(c,socket,"#537f83");
    line(c,125,-4,128,0,"#b5c8bb",1.45);
    c.restore();
  }

  function track(c, v) {
    const active = v.progress > 0;
    const extent = active ? 1 : (v.focus ? .24 : .16);
    function trace(start,end,color,width) {
      c.beginPath();
      for (let i=0;i<=28;i++) {
        const a=v.anchorAt(start+(end-start)*i/28);
        if (i===0) c.moveTo(a.x,a.y); else c.lineTo(a.x,a.y);
      }
      c.strokeStyle=color; c.lineWidth=width; c.stroke();
    }
    trace(0,extent,active?"rgba(91,125,123,.59)":"#72a4a1",1.65);
    if(active) trace(0,v.progress,"#9bc2bb",1.85);
    for (const t of (active ? [.25,.5,.75,1] : [.07,.128])) {
      const a=v.anchorAt(t), b=v.anchorAt(Math.max(0,t-.009));
      const ang=Math.atan2(a.y-b.y,a.x-b.x);
      c.save(); c.translate(a.x,a.y); c.rotate(ang);
      if (active) line(c,0,2,0,t===.25?8:5,"#7f9b96",1.4);
      else {
        c.beginPath();c.moveTo(-3,-3);c.lineTo(.6,0);c.lineTo(-3,3);
        c.strokeStyle="#c6d4c8"; c.lineWidth=1.65; c.stroke();
      }
      c.restore();
    }
    if (active || v.held) {
      const g=v.grip, next=v.anchorAt(Math.max(0,v.progress-.008));
      c.save(); c.translate(g.x,g.y); c.rotate(Math.atan2(g.y-next.y,g.x-next.x));
      c.fillStyle="#325e64"; c.fillRect(-10,-2.5,17,6.5);
      c.beginPath(); c.moveTo(-8,-3);c.lineTo(-3,-6);c.lineTo(5,-5);
      c.lineTo(10,0);c.lineTo(3,5);c.lineTo(-7,4);c.closePath();
      c.fillStyle="#c9d6ca";c.fill();
      line(c,-2,-3,-1,3,"#658184",1.45);
      c.restore();
    }
  }

  function draw(c, v, {trackOpacity = 1} = {}) {
    if (!v || !v.selected || !v.eligible) return;
    c.save();
    c.beginPath(); c.rect(60,0,1320,990); c.clip();
    c.lineCap="butt"; c.lineJoin="round";
    if (v.open>.01) {
      const p=dialPlane(v), beat=Math.floor(v.entryAge*24/1000+1e-7);
      const contact = rimContact(p,v.source);
      mast(c,v,contact.point);
      const pulse = beat===1;
      if (v.progress>=BureauNavScrub.rimEntry && (pulse || beat>=3)) {
        rearDial(c,p);
        if (!pulse && v.open>.34) {
          c.save(); c.translate(p.x,p.y); c.transform(p.a,p.b,p.c,p.d,0,0);
          measuringFace(c,v,p,contact.angle); c.restore();
        }
      }
      if (v.open>.085) {
        registration(c,p,rad(158),7);
        registration(c,p,rad(333),10.5);
      }
    }
    if (trackOpacity > 0) {
      c.globalAlpha *= trackOpacity;
      track(c,v);
    }
    c.restore();
  }

  window.BureauNavArt = {draw};
})();
