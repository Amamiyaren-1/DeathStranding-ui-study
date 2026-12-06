// The near and far scans share a silhouette. The ribs, cavity, cord and
// readout enter on different source frames. Coordinates are drawn by hand.
(() => {
  const api = window.CopyScenes ||= {};
  const shell = new Path2D(
    'M110 29 Q119 24 140 34 Q148 37 150 50 L157 72 Q161 84 174 92 ' +
    'L213 111 Q227 117 233 132 C263 186 297 286 313 355 ' +
    'C343 464 357 590 361 722 L364 770 Q362 781 356 793 L346 824 ' +
    'Q343 830 344 817 L348 786 Q353 756 345 713 L343 780 ' +
    'Q342 790 339 788 L339 693 C343 630 338 583 331 533 ' +
    'Q318 420 300 371 L258 252 C266 302 268 377 277 427 ' +
    'C281 453 296 482 303 514 Q324 604 326 667 L329 724 ' +
    'Q305 668 275 615 C248 567 213 511 164 451 Q166 408 151 359 ' +
    'L113 229 Q122 289 116 390 L81 346 Q80 286 73 228 ' +
    'C67 178 57 129 60 99 Q60 90 69 88 L111 80 Q121 77 119 71 ' +
    'Q116 53 109 34 Z');
  const thorax = new Path2D(
    'M99 107 Q120 106 141 111 L159 130 Q165 135 169 116 ' +
    'L201 122 Q210 124 214 130 L231 165 Q235 198 249 234 ' +
    'Q258 284 254 349 Q247 350 244 345 Q236 327 232 308 ' +
    'Q227 288 214 281 L206 279 L208 284 Q213 290 212 297 ' +
    'L185 296 Q191 286 190 280 Q183 276 180 283 ' +
    'Q174 301 177 335 Q178 346 172 346 Q167 348 163 339 ' +
    'C145 294 126 257 115 223 Q112 191 104 166 L98 156 Z');
  // Two low lobes are visible before the scan reveals the superior chest.
  // At frame 842 their shared notch is still down at source y=350.
  const lowLobes = new Path2D(
    'M108 180 L146 184 Q144 204 155 216 L191 248 L207 225 ' +
    'Q211 214 216 192 L235 197 Q248 237 253 264 L254 348 ' +
    'Q248 353 244 345 Q236 325 232 308 Q227 280 211 278 ' +
    'L184 277 Q176 277 177 290 L177 335 Q178 346 172 346 ' +
    'Q167 348 162 336 C143 287 126 254 115 223 Q111 202 108 180Z');
  const cord = new Path2D(
    'M188 278 Q197 278 207 281 Q213 286 213 292 Q212 298 217 303 ' +
    'Q221 307 218 314 Q215 320 221 327 Q225 330 223 337 ' +
    'Q220 344 227 349 Q233 354 229 363 Q225 368 231 374 ' +
    'Q236 379 233 386 Q230 393 236 399 Q241 404 237 411 ' +
    'Q235 417 240 423 Q242 426 239 431 Q236 437 242 442 ' +
    'Q248 449 244 454 L239 459 L237 468 Q234 473 231 466 ' +
    'L228 459 Q220 458 218 451 Q214 445 218 439 Q222 432 217 426 ' +
    'Q212 423 215 416 Q218 407 212 403 Q206 399 210 391 ' +
    'Q213 383 207 378 Q202 374 205 366 Q209 360 202 355 ' +
    'Q197 350 200 343 Q203 337 197 332 Q193 328 196 320 ' +
    'Q198 313 192 308 Q189 305 190 299 Q192 293 188 291 Q184 285 188 278Z');
  const cache = new Map();
  function gradient(c, points, stops) {
    const grad = c.createLinearGradient(...points);
    stops.forEach(([t, color]) => grad.addColorStop(t, color));
    return grad;
  }
  function fill(c, path, style) { c.fillStyle = style; c.fill(path); }
  function ink(c, path, style, width) {
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = style; c.lineWidth = width; c.stroke(path);
  }
  let grain;
  function raster(c, path, opacity = 1) {
    if (!grain) {
      const tile = document.createElement('canvas');
      tile.width = 84; tile.height = 84;
      const d = tile.getContext('2d'), pixels = d.createImageData(84,84);
      let seed = 7091;
      for (let y=0; y<84; y++) for (let x=0; x<84; x++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const n = seed / 4294967296, p = 4 * (y*84+x);
        const stripe = Math.sin(Math.PI * 2 * (y / 7 - x / 84));
        const value = (n - .5) * 1.6 + stripe * .27;
        const chroma = Math.sin(x*1.8 - y*.35) * 48;
        pixels.data[p] = value > 0 ? 210 + chroma : 21 + chroma*.33;
        pixels.data[p+1] = value > 0 ? 225 - chroma : 18 - chroma*.30;
        pixels.data[p+2] = value > 0 ? 220 + chroma*.7 : 31 + chroma*.5;
        pixels.data[p+3] = Math.abs(value) * 93;
      }
      d.putImageData(pixels,0,0); grain = tile;
    }
    c.save(); c.globalAlpha *= opacity;
    fill(c, path, c.createPattern(grain,'repeat')); c.restore();
  }
  function rim(c,path,light,heavy) {
    c.save(); c.translate(-1.1,0); ink(c,path,'rgba(236,120,72,.62)',heavy);
    c.translate(2.7,-.8); ink(c,path,'rgba(76,195,224,.60)',heavy);
    c.restore(); ink(c,path,light,1.7);
  }
  function skin(c) {
    c.save(); c.translate(20,-9);
    fill(c,shell,gradient(c,[90,30,320,790],[[0,'rgba(47,113,126,.51)'],[.53,'rgba(37,90,106,.44)'],[1,'rgba(34,72,89,.29)']]));
    ink(c,shell,'rgba(71,150,173,.70)',1.35); c.restore();
    fill(c,shell,gradient(c,[124,25,190,770],[[0,'rgba(172,179,179,.96)'],[.12,'rgba(145,160,161,.95)'],[.25,'rgba(96,112,117,.89)'],[.36,'rgba(70,84,87,.83)'],[.64,'rgba(59,67,67,.70)'],[1,'rgba(73,72,75,.47)']]));
    const shoulderLight=c.createRadialGradient(183,148,20,183,167,146);
    shoulderLight.addColorStop(0,'rgba(200,217,214,.63)');
    shoulderLight.addColorStop(.48,'rgba(191,206,200,.48)');
    shoulderLight.addColorStop(1,'rgba(189,202,199,0)'); fill(c,shell,shoulderLight);
    // Longitudinal light falls on the right edge of the projected plane.
    fill(c,shell,gradient(c,[115,273,298,224],[[0,'rgba(207,222,223,0)'],[.56,'rgba(201,221,221,0)'],[.87,'rgba(198,213,213,.55)'],[1,'rgba(198,211,212,.72)']]));
    // The thin outside arm stays lit well below the shoulder.
    c.save(); c.clip(shell);
    fill(c,new Path2D('M196 90 C242 218 284 316 307 399 Q350 578 345 774 L388 818 L386 77Z'),
      gradient(c,[265,126,319,668],[[0,'rgba(200,214,211,.28)'],[.33,'rgba(223,226,223,.48)'],[.61,'rgba(199,200,197,.37)'],[1,'rgba(187,168,172,0)']]));
    c.restore();
    // The rear plane is visible through the left shoulder and lower torso.
    c.save(); c.clip(shell); c.translate(20,-9);
    ink(c,shell,'rgba(85,181,182,.45)',1.7); c.restore();
    raster(c,shell,.98); rim(c,shell,'rgba(226,230,222,.78)',2.2);
  }
  function organs(c) {
    c.save(); c.translate(19,-9);
    fill(c,thorax,gradient(c,[149,105,182,349],[[0,'rgba(38,86,86,.40)'],[.56,'rgba(44,135,137,.59)'],[1,'rgba(32,83,89,.44)']]));
    c.restore();
    fill(c,thorax,gradient(c,[154,102,163,352],[[0,'#28433f'],[.20,'#29534a'],[.56,'#247c88'],[.74,'#327a81'],[1,'#203b40']]));
    c.save(); c.clip(thorax);
    const pocket = c.createRadialGradient(193,177,4,191,177,73);
    pocket.addColorStop(0,'rgba(9,26,16,.90)'); pocket.addColorStop(.48,'rgba(17,37,25,.66)'); pocket.addColorStop(1,'rgba(11,33,38,0)');
    c.fillStyle=pocket;c.fillRect(91,94,171,263);
    fill(c,thorax,gradient(c,[109,244,170,227],[[0,'rgba(13,27,31,.52)'],[1,'rgba(13,27,31,0)']]));
    const ribLight=c.createRadialGradient(140,194,2,143,198,54);
    ribLight.addColorStop(0,'rgba(62,174,169,.61)');ribLight.addColorStop(1,'rgba(42,152,159,0)');
    fill(c,thorax,ribLight);
    c.save(); c.translate(19,-9); ink(c,thorax,'rgba(77,164,176,.64)',1.5); c.restore();
    for(let i=0;i<13;i++){
      const y=190+i*9;
      const rib = new Path2D(`M111 ${y-5} C144 ${y-14} 175 ${y+13} 205 ${y+9} S239 ${y} 255 ${y+3}`);
      ink(c,rib,`rgba(72,161,170,${.08+.04*Math.sin(i*1.1)})`,2.2);
    }
    raster(c,thorax,1.18); c.restore();
  }
  function firstLobes(c) {
    fill(c,lowLobes,gradient(c,[143,183,207,349],[[0,'#1c3535'],[.43,'#1a3b42'],[1,'#263e40']]));
    const upperEdge=c.createRadialGradient(139,180,0,139,179,42);
    upperEdge.addColorStop(0,'rgba(76,161,162,.70)'); upperEdge.addColorStop(1,'rgba(63,143,149,0)');
    fill(c,lowLobes,upperEdge);
    raster(c,lowLobes,.89);
    rim(c,lowLobes,'rgba(172,201,192,.70)',1.8);
    ink(c,new Path2D('M191 248 L197 277'),'rgba(193,210,199,.8)',2.1);
  }
  function organRim(c) {
    rim(c,thorax,'rgba(186,213,201,.60)',2.0);
  }
  function spine(c) {
    fill(c,cord,gradient(c,[187,277,235,463],[[0,'rgba(41,73,65,.37)'],[.16,'#293e39'],[.5,'#233b3c'],[1,'#273d3f']]));
    raster(c,cord,.43);
    c.save(); c.clip(new Path2D('M182 289L218 289 247 437 251 477 186 477Z'));
    rim(c,cord,'rgba(220,223,200,.82)',2.0); c.restore();
  }
  function cached(kind,draw) {
    if(cache.has(kind))return cache.get(kind);
    const im=document.createElement('canvas'); im.width=239; im.height=448;
    const c=im.getContext('2d'); c.setTransform(.5,0,0,.5,0,0);
    draw(c); cache.set(kind,im); return im;
  }
  function layer(c, name, draw, alpha) {
    if (alpha<=0) return;
    c.save(); c.globalAlpha *= alpha;
    c.drawImage(cached(name,draw),1014,226); c.restore();
  }
  const near = [1,0,1,.48,.43,1,.59,.40,.90,.69,.27,.27,.89,0,0,1,1];
  const viscera = [0,0,0,0,0,0,.22,.90,1,1,1,1,1,1,1,1,1];
  const vertebra = [0,0,0,0,0,0,0,0,0,0,.22,.36,.91,0,0,1,1];
  function phase(frame, rise, end) {
    if(frame<837||frame>968)return 0;
    if(frame<854)return rise[frame-837];
    if(frame<960)return 1;
    return end[frame-960] || 0;
  }
  function link(c,f,alpha){
    if(alpha<=0)return;
    c.save(); c.globalAlpha*=alpha;
    const end = f===839 ? [958,249] : f===840 ? [901,178] : [1023,365];
    const ray=new Path2D(`M${end[0]} ${end[1]} L1054 399`);
    c.save(); c.translate(10,-4); ink(c,ray,'rgba(56,151,159,.65)',.8);c.restore();
    ink(c,ray,'rgba(224,222,204,.81)',1);c.restore();
  }
  function hotspot(c, alpha) {
    if(alpha<=0)return;
    c.save(); c.globalAlpha*=alpha;
    const h=new Path2D('M1097.5 305.5 L1101 309 L1104 312 L1102.9 318 L1100.7 317.2 L1096 311.5 Z');
    c.shadowColor='rgba(255,196,41,.72)';c.shadowBlur=4.5;
    fill(c,h,'#f7d344');c.shadowBlur=0;ink(c,h,'rgba(255,240,128,.62)',.65);c.restore();
  }
  function column(c,text,origin,span,height,style,color) {
    c.save();c.translate(...origin);c.transform(-1,-.028,.22,1,0,0);
    c.font=style+' '+height+'px Arial, sans-serif';
    c.scale(span / c.measureText(text).width,1);
    c.fillStyle=color;c.fillText(text,0,0);c.restore();
  }
  function callout(c,f,alpha) {
    if(alpha<=0)return;
    c.save();c.globalAlpha*=alpha;
    const dx=f===850?30:f===851?3:0;
    for(const [ox,oy,col] of [[9,-4,'rgba(27,132,151,.45)'],[0,0,'rgba(76,178,175,.72)']]){
      ink(c,new Path2D(`M${1023+dx+ox} ${302+oy} L1096 ${309+oy}`),col,.9);
    }
    c.translate(dx,0);
    const aura=c.createRadialGradient(980,300,3,980,300,105);
    aura.addColorStop(0,'rgba(239,156,10,.16)');aura.addColorStop(1,'rgba(225,124,3,0)');
    c.fillStyle=aura;c.fillRect(874,193,212,214);
    const flag = new Path2D('M949 292 L1013.5 294.1 L1018 312.4 L953 310.5 Z');
    c.shadowColor='rgba(252,182,20,.53)';c.shadowBlur=6;fill(c,flag,'#f3c63c');c.shadowBlur=0;
    column(c,'CORE - SIM',[1014.6,307],58,13.2,'600','#53441b');
    const coordinate='[Lcrd - 025.02, + 000.00]';
    if(f!==851){
      column(c,coordinate,[1032,325.2],105,11.6,'600','rgba(56,141,152,.56)');
      column(c,coordinate,[1023,329.4],106,11.6,'600','#e2e3de');
    }
    c.restore();
  }
  api.bureauBody = function(c, sourceSeconds, layers={}) {
    const f=Math.floor(sourceSeconds*24+1e-5);
    if(f<837||f>968)return;
    c.save();
    if(layers.body!==false){
      const s=phase(f,near,[1,1,.74,.43,.10]);
      link(c,f,f===838||f===837||f===841||f>963?0:f===963?.45:1);
      layer(c,'skin',skin,s);
      if(f>=841&&f<=844){
        layer(c,'developing-lobes',firstLobes,[.53,1,.94,.35][f-841]);
      }
      const tissue=phase(f,viscera,[1,.95,.65,.24,.02]);
      layer(c,'organs',organs,tissue);
      layer(c,'organ-edge',organRim,s*tissue);
      layer(c,'cord',spine,phase(f,vertebra,[1,.95,.70,.45,.08]));
    }
    if(layers.tag!==false){
      const dot = f<848?0:f===848?.41:f<964?1:f===966?.77:f===967?.46:f===968?.10:0;
      hotspot(c,dot);
      const label = f===850||f===851||f>=854&&f<=960?1:f===961?.66:0;
      callout(c,f,label);
    }
    c.restore();
  };
})();
