// The blue candidate sector and the four amber LED glyphs have separate exposures.
(() => {
  "use strict";
  const scenes = window.CopyScenes ||= {};
  const pts = [478145,481851,485558,489265,492971,496678,500384,504091,507797,
    511504,515210,518917,522623,526330,530037,533743,537450,541156];
  // Half-resolution drawing coordinates, drawn in the full source frame at 2×.
  const sector = new Path2D(
    "M657 106 C604 64 540 52 484 64 C375 81 304 172 303 279 " +
    "C299 395 388 495 511 500 C633 506 738 414 744 293 C748 230 728 180 690 138 " +
    "L677 150 674 158 663 174 659 191 652 199 649 211 642 219 630 239 620 242 " +
    "L617 251 616 269 609 279 599 297 588 303 588 257 596 245 599 234 598 211 " +
    "L604 203 609 195 617 186 620 178 626 154 630 143 639 132 645 124 646 119Z");
  const tributary = new Path2D("M353 426L363 421 370 424 377 437 387 440 406 436 411 430 410 413 "+
    "417 402 429 390 450 388 459 382 456 376 462 361 475 345 474 337 489 330 499 330 "+
    "504 322 522 320 534 302 538 308 547 305 553 313 563 301 576 296 581 300 591 291");
  const glyphs = [
    {x:420, pitch:8.45, rows:["...1...1","...1...1","..11..11","..11..11",".111.111",".111.111",".1111111","11111111"]},
    {x:496, pitch:8.2, rows:["11111","11111","111..","11...","1...1","..111",".1111","11111"]},
    {x:545, pitch:8.1, rows:["1111..",".1111.","1.1111","11..11","11.111","111111","11111.","1111.."]},
    {x:593.6, pitch:8.0, rows:["..11...","..11...",".1111..",".11.1..",".11.11.",".1..11.","11.111.","1..1111"]}
  ];

  function plate(c, f) {
    if (f < 133 || f === 134 || f > 143) return;
    const solid = f === 133 || f === 135;
    if (solid) {
      c.shadowBlur = f === 135 ? 31 : 6;
      c.shadowColor = f === 135 ? "rgba(0,131,211,.49)" : "rgba(0,112,163,.23)";
      c.fillStyle = f === 135 ? "#0593c4" : "#104357";
      c.save(); c.filter="blur(1.6px)";
      c.fill(sector);
      c.restore();
      c.shadowBlur = 0;
      c.save(); c.clip(sector);
      c.strokeStyle="rgba(23,81,103,.075)"; c.lineWidth=.45;
      c.beginPath();
      for(let x=288;x<750;x+=2.25){c.moveTo(x,54);c.lineTo(x+3,510);}
      c.stroke(); c.restore();
    }
    c.lineWidth = solid ? 1.5 : .75;
    c.strokeStyle = solid ? "rgba(25,91,109,.29)" : "rgba(20,99,127,.77)";
    c.stroke(sector);
    c.save();
    c.translate(-3.7,-2.7);
    c.strokeStyle = "rgba(38,121,93,.37)";
    c.stroke(sector);
    c.restore();
    c.strokeStyle = solid ? "rgba(10,90,132,.14)" : "rgba(32,103,138,.80)";
    c.stroke(tributary);
    c.beginPath();
    c.moveTo(702,106); c.lineTo(707,111); c.moveTo(709,104); c.lineTo(725,87);
    c.moveTo(582,149); c.lineTo(586,141); c.lineTo(589,143); c.lineTo(586,151); c.closePath();
    c.stroke();
  }

  const ledStyles = [
    ["rgba(245,104,24,0)",0], ["rgba(251,112,25,.22)",.32], ["rgba(251,133,27,.45)",.62],
    ["rgba(255,161,40,.85)",.82], ["#ffd45c",1]
  ];
  const sprites = new Map();
  function emitter(intensity, washed) {
    const key = intensity + "/" + washed;
    if (sprites.has(key)) return sprites.get(key);
    const cv = document.createElement("canvas");
    cv.width = cv.height = 48;
    const q = cv.getContext("2d"), size = intensity*(washed?4.3:5.5);
    q.translate(24,24);
    const rad = q.createRadialGradient(0,0,0,0,0,22);
    rad.addColorStop(0, washed ? "rgba(233,217,183,.83)" : "rgba(250,176,47,.92)");
    rad.addColorStop(.24, washed ? "rgba(207,156,114,.16)" : "rgba(246,134,25,.48)");
    rad.addColorStop(.57, washed ? "rgba(188,158,124,.06)" : "rgba(205,72,19,.18)");
    rad.addColorStop(1, "rgba(142,54,18,0)");
    q.globalAlpha = intensity*.76;
    q.fillStyle = rad;
    q.fillRect(-24,-24,48,48);
    q.globalAlpha=1;
    for (const [color, factor] of ledStyles.slice(1).reverse()) {
      if (!factor) continue;
      q.beginPath();
      q.arc(0,0,size*factor,0,2*Math.PI);
      q.fillStyle = washed ? "rgba(241,216,184,.42)" : color;
      q.globalAlpha = factor*.8;
      q.fill();
    }
    sprites.set(key, cv);
    return cv;
  }

  function lit(f, glyph, row, col) {
    if(f < 141) return true;
    if(f === 141) return glyph !== 0 || row > 1 || col !== 0;
    if(f === 142) {
      if(glyph === 0) return row < 4 ? col < 5 : col >= 5;
      if(glyph === 1) return row >= 4;
      if(glyph === 2) return row < 3 ? col >= 1 : row < 6 || col < 4;
      return row >= 2 && (row < 6 || col >= 3);
    }
    if(glyph === 0) return false;
    if(glyph === 1) return row > 5 && col > 1;
    if(glyph === 2) return row < 4 ? col >= Math.max(3,row) : row > 4 && col < 3;
    return row >= 4 && (row < 6 ? col < 3 : col > 2);
  }

  function matrix(c, f) {
    if ([130,139].includes(f)) return;
    const strength = f === 135 ? .48 : f < 137 ? .51 : f === 137 ? .90 : f < 143 ? 1.18 : f === 143 ? .69 : f===144 ? .48 : .13;
    const dx = f === 129 ? -5.2 : f === 131 ? -1.4 : 0;
    c.save();
    c.translate(dx,0);
    c.globalCompositeOperation = "screen";
    if (f>=137 && f<=142) {
      c.save();
      c.translate(532,291); c.scale(148,68);
      const spill=c.createRadialGradient(0,0,.02,0,0,1);
      spill.addColorStop(0,"rgba(184,69,13,.33)");
      spill.addColorStop(.65,"rgba(163,43,8,.16)");
      spill.addColorStop(1,"rgba(155,48,9,0)");
      c.globalAlpha*=f===142?.5:1;
      c.fillStyle=spill; c.fillRect(-1,-1,2,2); c.restore();
    }
    const im=emitter(strength,f===135);
    glyphs.forEach((glyph, gi) => glyph.rows.forEach((cells,row) => {
      [...cells].forEach((cell,col) => {
        if(cell !== "1" || !lit(f,gi,row,col)) return;
        const u = glyph.x+col*glyph.pitch, d = u-420;
        const x = u + row*Math.max(.06,.37-.0011*d);
        const y = 266.2-.052*d+.000105*d*d + row*(8.67-.0028*d);
        c.drawImage(im,x-12,y-12,24,24);
      });
    }));
    c.restore();
  }

  scenes.medaIntro = function(c, seconds, layers={}) {
    const tick = Math.round(seconds*90000);
    if (tick < pts[0] || tick >= pts.at(-1)) return;
    const f = 128 + pts.findIndex(value => value > tick);
    c.save(); c.scale(2,2);
    if(layers.land!==false) plate(c,f);
    if(layers.labels!==false) matrix(c,f);
    c.restore();
  };
})();
