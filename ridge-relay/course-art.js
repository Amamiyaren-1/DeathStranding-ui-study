/* Ship, mooring and cargo marks drawn in the terminal's own coordinate system. */
(() => {
  "use strict";
  const land = window.RidgeLand;
  const berths = [
    {id:"relay", name:"灰脊中继站", ground:[.698,.304], width:.014, depth:.0068, angle:-.37},
    {id:"outpost", name:"谷底前哨", ground:[.249,.695], width:.018, depth:.0084, angle:.16},
    {id:"moraine", name:"冰碛料场", ground:[.383,.673], width:.015, depth:.0064, angle:-.56}
  ];
  const materials = [
    ["开罗尔晶体",68,"M7 21 4 13 6 11 9 15 8 6 10 5 12 13 11 4 13 4 15 12 15 5 17 6 18 13 19 9 21 10 20 16 16 21Z"],
    ["树脂",320,"M4 10 10 5 15 7 18 5 22 9 20 15 14 20 10 18 7 20 3 16Z M7 12 8 16 11 16 13 13 11 10Z M14 9 15 12 18 12 19 9 17 8Z"],
    ["金属",480,"M3 9 9 5 21 6 16 11Z M3 11 15 13 15 20 4 17Z M17 12 22 8 21 16 17 20Z"],
    ["陶瓷",216,"M3 8 10 4 15 7 9 11Z M4 10 9 13 9 17 4 14Z M11 12 16 9 21 12 16 15Z M11 14 15 17 15 21 11 19Z M17 17 22 13 22 17 17 21Z"],
    ["化学品",54,"M8 3 16 3 16 5 15 5 15 10 21 19 20 21 4 21 3 19 9 10 9 5 8 5Z M11 6 11 11 8 15 16 15 13 11 13 6Z"],
    ["特殊合金",112,"M3 12 7 7 18 7 21 10 16 15 5 15Z M5 17 16 17 21 12 21 16 16 21 5 20Z M17 2 19 2 19 4 21 4 21 6 19 6 19 8 17 8 17 6 15 6 15 4 17 4Z"]
  ];
  const shapes = materials.map(item=>new Path2D(item[2]));
  function surface(canvas,w,h) {
    const dpr=Math.min(window.devicePixelRatio || 1,2.5);
    const width=Math.round((canvas.clientWidth || w)*dpr), height=Math.round((canvas.clientHeight || h)*dpr);
    if (canvas.width!==width || canvas.height!==height) { canvas.width=width;canvas.height=height; }
    const ctx=canvas.getContext("2d");
    ctx.resetTransform();ctx.clearRect(0,0,width,height);
    const k=Math.min(width/w,height/h);
    ctx.setTransform(k,0,0,k,(width-w*k)/2,(height-h*k)/2);
    ctx.lineJoin="round";ctx.lineCap="round";
    return ctx;
  }
  function material(canvas,i) {
    const ctx=surface(canvas,26,26);
    ctx.translate(1.5,1);
    ctx.fillStyle="#cdeaf1";ctx.fill(shapes[i],"evenodd");
  }

  // A deckhouse and two masts sit above a tide mark with swept, open flukes.
  // The gaps in this mark let the plate grain and the mountain show through.
  function emblem(canvas) {
    const ctx=surface(canvas,142,64);
    const ink=ctx.createLinearGradient(0,0,0,64);
    ink.addColorStop(0,"#d4eafa");ink.addColorStop(.56,"#94b8d7");ink.addColorStop(1,"#618aab");
    ctx.fillStyle=ink;ctx.strokeStyle=ink;ctx.lineWidth=1.15;
    const sails=new Path2D("M45 20 54 18 58 20 85 17 96 12 90 22 78 26 56 28Z M57 17 57 11 64 10 66 15Z M70 15 70 8 78 8 82 13Z");
    ctx.fill(sails);
    ctx.stroke(new Path2D("M39 10 58 23 M56 4 63 20 M67 2 74 18 M53 8 62 6 M63 6 73 4 M73 5 91 14 M47 16 55 11 M85 16 95 8"));
    ctx.fill(new Path2D("M78 25 C67 20 53 25 48 32 C40 43 30 36 21 32 C32 45 43 47 53 38 C45 52 29 54 14 44 C24 59 48 62 60 44 C56 58 64 64 76 61 C65 59 65 51 69 43 C74 34 86 30 95 36 C88 23 76 30 71 35 C73 30 75 28 78 25Z"));
    ctx.fill(new Path2D("M79 41 C87 31 99 33 106 32 C114 31 120 25 121 19 C123 34 113 40 102 40 C93 39 88 41 85 46 C95 41 104 43 111 45 C121 47 130 42 134 35 C133 47 120 55 108 51 C97 47 89 50 87 57 C80 56 74 49 79 41Z M48 30 C38 37 33 28 23 29 C19 30 16 32 13 34 C18 25 27 23 35 28 C40 31 44 30 48 30Z"));
    ctx.stroke(new Path2D("M11 39 C25 48 40 49 48 42 M92 59 C97 52 105 54 113 55 M104 28 C113 27 117 22 117 18"));
  }

  const hull=new Path2D("M-12 0 -8 0 -7 -3 -3 -3 -2 -6 3 -6 4 -3 7 -3 8 -1 13 -2 10 3 5 5 -7 5Z");
  function marker(canvas,occupied,picked) {
    const ctx=surface(canvas,48,44);
    ctx.translate(24,21);
    ctx.shadowColor="rgba(2,10,18,.86)";ctx.shadowBlur=2;
    ctx.lineWidth=2;
    ctx.strokeStyle=occupied?"#1a415a":"#142d40";ctx.stroke(hull);
    ctx.fillStyle=occupied?"#c1ecfa":"#183849";ctx.fill(hull);
    ctx.lineWidth=occupied?1.05:1.35;ctx.strokeStyle=occupied?"#e7faff":"#a7c8d5";ctx.stroke(hull);
    ctx.stroke(new Path2D("M-1 -7 -1 -10 4 -9 M-12 8 Q-7 10 -2 8 T9 8"));
    ctx.shadowBlur=0;
    if (picked) {
      ctx.strokeStyle="#a8e2ff";ctx.lineWidth=1.4;
      ctx.stroke(new Path2D("M-19 -4 -19 -11 -12 -11 M12 13 19 13 19 6"));
    }
    ctx.fillStyle=occupied?"#b8f3ff":"#9cbeca";
    ctx.fill(new Path2D("M-2 14 2 14 0 17Z"));
  }

  const shore=[[-1,-.06],[-.8,-.56],[-.53,-.66],[-.28,-.94],[.08,-.88],[.36,-.61],[.72,-.7],[1,-.26],[.92,.12],[.64,.46],[.42,.79],[.11,.59],[-.19,.8],[-.46,.57],[-.81,.49]];
  function poolPath(dock,factor) {
    const path=new Path2D(),cos=Math.cos(dock.angle),sin=Math.sin(dock.angle);
    const points=shore.map(([x,z])=>{
      const u=x*dock.width*factor,v=z*dock.depth*factor;
      return land.project(dock.ground[0]+u*cos-v*sin,dock.ground[1]+u*sin+v*cos);
    });
    const last=points.at(-1),first=points[0];
    path.moveTo((last.x+first.x)/2,(last.y+first.y)/2);
    for (let i=0;i<points.length;i++) {
      const a=points[i],b=points[(i+1)%points.length];
      path.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
    }
    path.closePath();return path;
  }
  const pools=berths.map(dock=>[poolPath(dock,1),poolPath(dock,.72)]);
  function drawPools(ctx,view) {
    ctx.save();ctx.translate(view.ox,view.oy);ctx.scale(view.scale,view.scale);
    for (const [bank,tar] of pools) {
      ctx.fillStyle="rgba(20,24,26,.74)";ctx.fill(bank);
      ctx.strokeStyle="rgba(136,135,124,.48)";ctx.lineWidth=.8;ctx.stroke(bank);
      ctx.fillStyle="rgba(11,21,28,.68)";ctx.fill(tar);
      ctx.strokeStyle="rgba(107,137,144,.31)";ctx.lineWidth=.65;ctx.stroke(tar);
    }
    ctx.restore();
  }
  window.RidgeCourseArt={berths,materials,material,emblem,marker,drawPools};
})();
