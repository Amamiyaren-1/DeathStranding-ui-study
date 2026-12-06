/* Project the original terminal's terrain, surveyed ink and live route together. */
(() => {
  "use strict";
  const clamp=x=>Math.max(0,Math.min(1,x));
  const maskScale=.5, maskTop=-250, glassOpacity=.975;
  function rise(t,a,b) { const u=clamp((t-a)/(b-a)); return u*u*(3-2*u); }

  // The centre faces the player. In the outer 16% on either side the surface
  // bends away; a point there subtends slightly less height and width.
  function depth(x,w) {
    const s=Math.max(0,(Math.abs(x*2/w-1)-.68)/.32);
    return 1/(1+.043*s*s);
  }
  function projected(p,v) {
    const k=depth(p.x,v.width);
    return {x:v.width/2+(p.x-v.width/2)*k,y:v.height/2+(p.y-v.height/2)*k};
  }
  function flat(p,v) {
    const w=v.width,h=v.height;
    if (p.x>=.16*w && p.x<=.84*w) return p;
    let x=p.x;
    for (let i=0;i<12;i++) x=w/2+(p.x-w/2)/depth(Math.max(0,Math.min(w,x)),w);
    return {x,y:h/2+(p.y-h/2)/depth(Math.max(0,Math.min(w,x)),w)};
  }

  // A signed distance at each pixel of the aperture lets the inlet shorten
  // and the two mountain shoulders spread without showing two silhouettes.
  // Only the endpoints need a distance transform, once per view.
  function distances(g,shape,x,y,scale,pixel) {
    const w=g.canvas.width,h=g.canvas.height;
    g.resetTransform();g.clearRect(0,0,w,h);
    g.setTransform(scale*pixel,0,0,scale*pixel,x*pixel,y*pixel);
    g.fillStyle="white";g.fill(shape);
    const rgba=g.getImageData(0,0,w,h).data, d=new Float32Array(w*h);
    const inside=new Uint8Array(d.length);
    for (let i=0;i<d.length;i++) inside[i]=Number(rgba[4*i+3]>=128);
    d.fill(w+h);
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const i=y*w+x;
      if (x && inside[i]!==inside[i-1] || y && inside[i]!==inside[i-w]) d[i]=.5;
      if (x) d[i]=Math.min(d[i],d[i-1]+1);
      if (y) d[i]=Math.min(d[i],d[i-w]+1);
      if (x && y) d[i]=Math.min(d[i],d[i-w-1]+1.414);
      if (x+1<w && y) d[i]=Math.min(d[i],d[i-w+1]+1.414);
    }
    for (let y=h-1;y>=0;y--) for (let x=w-1;x>=0;x--) {
      const i=y*w+x;
      if (x+1<w) d[i]=Math.min(d[i],d[i+1]+1);
      if (y+1<h) d[i]=Math.min(d[i],d[i+w]+1);
      if (x+1<w && y+1<h) d[i]=Math.min(d[i],d[i+w+1]+1.414);
      if (x && y+1<h) d[i]=Math.min(d[i],d[i+w-1]+1.414);
    }
    for (let i=0;i<d.length;i++) if (!inside[i]) d[i]=-d[i];
    return d;
  }

  function focusAperture(view,source) {
    const mask=document.createElement("canvas"),pixel=Math.min(1,480/Math.max(view.width,view.height));
    mask.width=Math.ceil(view.width*pixel);mask.height=Math.ceil(view.height*pixel);
    const g=mask.getContext("2d",{willReadFrequently:true}), f=view.aperture;
    const a=distances(g,source.extent,source.x,source.y,source.k,pixel);
    const b=distances(g,f.path,f.x,f.y,f.scale,pixel);
    const pixels=g.createImageData(mask.width,mask.height), rgba=pixels.data;
    rgba.fill(255);
    let previous=-1;
    return function render(phase) {
      if (phase!==previous) {
        for (let i=0;i<a.length;i++) {
          const distance=a[i]+(b[i]-a[i])*phase;
          rgba[4*i+3]=255*clamp(.5+.8*distance);
        }
        g.putImageData(pixels,0,0);previous=phase;
      }
      return mask;
    };
  }

  function create(canvas,relief,ink,plan) {
    const land=window.RidgeLand;
    const destination=canvas.getContext("2d");
    const sheet=document.createElement("canvas"), paint=sheet.getContext("2d");
    const hit=document.createElement("canvas").getContext("2d");
    let v=null,stone=0,inkLevel=0,planAlpha=1,focus=null;
    let aperture=null, apertureKey="";
    const materials=new Map();
    function contains(p,view=v) {
      if (!view) return false;
      const f=view.aperture;
      return hit.isPointInPath(f.path,(p.x-f.x)/f.scale,(p.y-f.y)/f.scale);
    }
    function makeMaterial(compact) {
      const path=compact?window.RidgePassBoundary:window.RidgeDistrictBoundary;
      const mask=document.createElement("canvas");mask.width=800;mask.height=750;
      const edge=mask.getContext("2d",{willReadFrequently:true});
      edge.setTransform(maskScale,0,0,maskScale,0,-maskTop*maskScale);edge.fillStyle="#fff";
      edge.filter=compact?"blur(4px)":"blur(6px)";edge.fill(path);
      const fog=edge.getImageData(0,0,mask.width,mask.height),rgba=fog.data;
      for (let i=3;i<rgba.length;i+=4) rgba[i]=255*rise(rgba[i]/255,.34,.94);
      edge.putImageData(fog,0,0);edge.filter="none";edge.globalAlpha=.12;edge.fill(path);

      // Measure the painted feather once. Include one texel for interpolation
      // so the rectangular edge of the terrain cannot enter the aperture.
      const pixels=edge.getImageData(0,0,mask.width,mask.height).data;
      let left=mask.width,right=0,top=mask.height,bottom=0;
      for (let y=0;y<mask.height;y++) {
        const row=4*y*mask.width+3;
        let first=0,last=mask.width-1;
        while (first<=last && !pixels[row+4*first]) first++;
        if (first>last) continue;
        while (!pixels[row+4*last]) last--;
        left=Math.min(left,first);right=Math.max(right,last+1);
        top=Math.min(top,y);bottom=y+1;
      }
      return {path,mask,left:(left-1)/maskScale,right:(right+1)/maskScale,
        top:maskTop+(top-1)/maskScale,bottom:maskTop+(bottom+1)/maskScale};
    }
    function placeAperture(layout,width,height) {
      const {x,y,scale,compact}=layout;
      if (!materials.has(compact)) materials.set(compact,makeMaterial(compact));
      const m=materials.get(compact);
      return {...layout,path:m.path,mask:m.mask,
        left:Math.max(0,x+m.left*scale),right:Math.min(width,x+m.right*scale),
        top:Math.max(0,y+m.top*scale),bottom:Math.min(height,y+m.bottom*scale)};
    }
    function drawMask(f) {
      const pixel=f.scale/maskScale;
      paint.drawImage(f.mask,f.x,f.y+maskTop*f.scale,f.mask.width*pixel,f.mask.height*pixel);
    }
    function bend(dp) {
      const w=v.width,h=v.height;
      destination.setTransform(dp,0,0,dp,0,0);destination.clearRect(0,0,w,h);
      function strip(a,b) {
        const l=Math.round((w/2+(a-.5)*w*depth(a*w,w))*dp)/dp;
        const r=Math.round((w/2+(b-.5)*w*depth(b*w,w))*dp)/dp;
        const k=depth((a+b)*.5*w,w);
        if (r>l) destination.drawImage(sheet,a*sheet.width,0,(b-a)*sheet.width,sheet.height,l,h*(1-k)/2,r-l,h*k);
      }
      strip(.16,.84);
      for (let i=0;i<14;i++) {
        const a=.16*i/14,b=.16*(i+1)/14;strip(a,b);strip(1-b,1-a);
      }
    }
    function drawFocus() {
      const {frame:n,source}=focus;
      const origin=source.junction, startX=source.x+source.k*origin.x, startY=source.y+source.k*origin.y;
      const pass=window.RidgeMap.anchor("route",v);
      // On re-entry a player may already have panned past the mountain pass.
      // In that case register the push to the centre of their saved view.
      const onScreen=pass.x>=0 && pass.x<=v.width && pass.y>=0 && pass.y<=v.height;
      const endX=onScreen?pass.x:v.width/2,endY=onScreen?pass.y:v.height/2;
      const travel=rise(n,178,194),magnification=3.9**travel;
      const x=startX+(endX-startX)*travel,y=startY+(endY-startY)*travel;
      function overview(layer,level) {
        if (level<=0) return;
        paint.save();paint.translate(x,y);paint.scale(source.k*magnification,source.k*magnification);
        paint.translate(-origin.x,-origin.y);layer(paint,level);paint.restore();
      }
      overview(source.terrain,.66*(1-rise(n,178,193)));
      const scale=magnification/3.9;
      function localView() {paint.translate(x,y);paint.scale(scale,scale);paint.translate(-endX,-endY);}
      const left=v.ox,top=v.oy,w=land.width*v.scale,h=land.height*v.scale;
      function exposure(tile,level) {
        if (level<=0) return;
        paint.globalAlpha=level;
        paint.drawImage(source.survey,0,tile*land.height,land.width,land.height,left,top,w,h);
      }
      const detail=rise(n,180,191),terrain=rise(n,198,214);
      paint.save();localView();
      exposure(0,detail*(1-terrain));
      if (terrain) {
        paint.globalAlpha=terrain;paint.drawImage(relief,left,top,w,h);
      }
      paint.restore();
      // Old roads and the delivery route share the camera and the pass. Keep
      // the recognizable fork through the exposure change around f188–191.
      const sharp=rise(n,182,191);
      const roads=(1-rise(n,195,206))*(1-.14*rise(n,187,189)*(1-rise(n,189,191)));
      overview(source.roads,roads*(1-sharp)*(.72+.28*rise(n,178,184)));
      overview(source.selected,1-rise(n,178,186));
      overview(source.streets,roads*sharp);
      paint.save();localView();
      const coarse=rise(n,191,192)*(1-rise(n,192.9,194));
      const fine=rise(n,193.8,195.3)*(1-.30*rise(n,196,199))*(1-rise(n,202,213));
      exposure(1,coarse);exposure(2,fine);
      if (detail && terrain<1) {
        paint.save();paint.translate(left,top);paint.scale(v.scale,v.scale);
        paint.globalAlpha=detail*(1-terrain);window.RidgeMap.surveyRoads(paint);paint.restore();
      }
      const labels=rise(n,200,213);
      if (labels) {
        paint.globalAlpha=labels;paint.drawImage(ink,0,0,v.width,v.height);
        paint.globalAlpha=labels*planAlpha;paint.drawImage(plan,0,0,v.width,v.height);
      }
      paint.restore();
      const f=v.aperture;
      paint.globalCompositeOperation="destination-in";paint.globalAlpha=1-(1-glassOpacity)*terrain;
      if (n>=198) {
        drawMask(f);
      } else {
        const key=[v.width,v.height,f.compact,source.x,source.y,source.k,f.x,f.y,f.scale].join("/");
        if (key!==apertureKey) {aperture=focusAperture(v,source);apertureKey=key;}
        paint.drawImage(aperture(rise(n,180,196)),0,0,v.width,v.height);
      }
      paint.globalCompositeOperation="source-over";paint.globalAlpha=1;
    }
    function draw() {
      if (!v || !relief.naturalWidth || !focus && !inkLevel) return;
      const w=v.width,h=v.height;
      if (!w || !h) return;
      const dp=Math.min(devicePixelRatio || 1,2,3250/w,2400/h);
      const pw=Math.round(w*dp),ph=Math.round(h*dp);
      if (canvas.width!==pw || canvas.height!==ph) {
        canvas.width=sheet.width=pw;canvas.height=sheet.height=ph;
      }
      paint.setTransform(dp,0,0,dp,0,0);paint.clearRect(0,0,w,h);
      if (focus) {drawFocus();bend(dp);return;}
      if (stone) {
        paint.globalAlpha=stone;
        paint.drawImage(relief,v.ox,v.oy,land.width*v.scale,land.height*v.scale);
      }
      paint.globalAlpha=inkLevel;paint.drawImage(ink,0,0,w,h);
      paint.globalAlpha=inkLevel*planAlpha;paint.drawImage(plan,0,0,w,h);
      const f=v.aperture;
      paint.globalAlpha=glassOpacity;paint.globalCompositeOperation="destination-in";
      drawMask(f);
      paint.globalCompositeOperation="source-over";
      paint.globalAlpha=1;bend(dp);
    }
    function update(view,opacity) {v=view;planAlpha=opacity;draw();}
    function enterFocus(frame,source) {
      focus={frame,source};draw();
    }
    function reveal(ground,lines) {
      if (!focus && stone===ground && inkLevel===lines) return;
      focus=aperture=null;apertureKey="";
      stone=ground;inkLevel=lines;
      if (lines) draw();
      else {destination.resetTransform();destination.clearRect(0,0,canvas.width,canvas.height);}
    }
    function load() {
      return window.RidgeAssets.decode(relief,land.image,land.width/land.height).then(draw);
    }
    return {ready:load(),load,placeAperture,update,enterFocus,reveal,contains,project:projected,flat};
  }
  window.RidgeProjectionField={create};
})();
