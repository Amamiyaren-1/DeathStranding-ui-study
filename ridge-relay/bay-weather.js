/* Weather controls. Speeds are degrees/s (clouds) and metres/s (wisps).
   Heights and distance falloff are metres. Density is inverse metres; colours are sRGB 0..1. */
(() => {
  "use strict";
  const defaults = {
    cloudSpeed: .16, cloudOpacity: 1, fogDensity: .000070, fogHeight: 95, depthFalloff: 37000,
    pocketDensity: 1, wispSpeed: 24, wispStrength: 1,
    coolFog: [.577,.609,.646], warmFog: [.699,.703,.707]
  };
  const presets = {
    // Most of the open-air daylight still reaches the forest on a clear day.
    // Thin the local banks first to keep the original contrast in the canopy.
    clear: {cloudSpeed:.115, cloudOpacity:.58, fogDensity:.000064, fogHeight:45, pocketDensity:.13, wispStrength:.75},
    mist: {},
    dense: {cloudSpeed:.13, fogDensity:.000115, fogHeight:230, pocketDensity:1.18, wispSpeed:18},
    rain: {cloudSpeed:.22, cloudOpacity:1, fogDensity:.000092, fogHeight:180, wispSpeed:30,
           coolFog:[.43,.52,.58], warmFog:[.62,.62,.61]}
  };
  const limits = {
    cloudSpeed:[-.5,.5], cloudOpacity:[0,1], fogDensity:[0,.001], fogHeight:[-500,2500],
    depthFalloff:[200,80000], pocketDensity:[0,16], wispSpeed:[-60,60], wispStrength:[0,2]
  };
  const timefall = {...defaults, cloudSpeed:.31, fogDensity:.000102, fogHeight:110,
    pocketDensity:.90, wispSpeed:26, wispStrength:.63, coolFog:[.185,.225,.25], warmFog:[.275,.313,.33]};
  // Camera-space depth measurements put the near pine ridge at 2.9–3.8 km.
  // The last volume is lifted onto the snowy shoulder, behind that ridge.
  const stormBanks = [
    {centre:[720,4370,120], radius:[1190,665,190], extinction:.00205},
    {centre:[-1680,5600,245], radius:[1750,1000,220], extinction:.00155},
    {centre:[-3200,8520,675], radius:[2250,1430,260], extinction:.00138},
    {centre:[1020,5650,745], radius:[1680,830,155], extinction:.0023}
  ];
  const selection = new URLSearchParams(location.search).get("weather");
  let settings = {...defaults,...(Object.hasOwn(presets,selection) ? presets[selection] : {})};
  let refresh = () => {}, status = "static";
  function setStatus(value) {
    if (value === status) return;
    status = value;
    window.dispatchEvent(new Event("ridgeweatherchange"));
  }
  window.RidgeWeather = {
    get mode() { return status; },
    get parameters() { return {...settings,coolFog:[...settings.coolFog],warmFog:[...settings.warmFog]}; },
    get presets() { return Object.keys(presets); },
    setPreset(name) {
      if (!Object.hasOwn(presets,name)) throw RangeError("Unknown bay weather preset");
      settings = {...defaults,...presets[name]}; refresh();
    },
    configure(values) {
      const next = {...settings};
      for (const [key,value] of Object.entries(values)) {
        if (key==="coolFog" || key==="warmFog") {
          if (!Array.isArray(value) || value.length!==3 || !value.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
            throw RangeError(key);
          next[key] = [...value];
        } else {
          if (!Object.hasOwn(limits,key) || !Number.isFinite(value)) throw RangeError(key);
          const [min,max] = limits[key];
          next[key] = Math.max(min,Math.min(max,value));
        }
      }
      settings = next; refresh();
    }
  };
  const revision = new URL(document.currentScript.src).search;
  const directory = "scene/bay-layers/";
  const vertex = "attribute vec2 p; varying vec2 uv; void main(){uv=.5+p*vec2(.5,-.5);gl_Position=vec4(p,0.,1.);}";

  function program(fragment, lost) {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", {alpha:true,depth:false,stencil:false,antialias:false,
      premultipliedAlpha:true,preserveDrawingBuffer:true});
    if (!gl) throw Error("WebGL unavailable");
    const id = gl.createProgram(), textures = [], shaders = [], buffer = gl.createBuffer();
    function dispose() {
      canvas.removeEventListener("webglcontextlost",lost);
      for (const tex of textures) gl.deleteTexture(tex);
      for (const shader of shaders) gl.deleteShader(shader);
      gl.deleteBuffer(buffer); gl.deleteProgram(id);
    }
    try {
      for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader=gl.createShader(type); shaders.push(shader);
        gl.shaderSource(shader,source); gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(id,shader);
      }
      gl.linkProgram(id);
      if (!gl.getProgramParameter(id,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
    } catch (e) { dispose(); throw e; }
    gl.useProgram(id); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const pos=gl.getAttribLocation(id,"p");
    gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    gl.disable(gl.BLEND); gl.disable(gl.DITHER);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    canvas.addEventListener("webglcontextlost",lost);
    const uniform = {};
    for (let i=0;i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS);i++) {
      const {name} = gl.getActiveUniform(id,i);
      uniform[name.replace("[0]","")] = gl.getUniformLocation(id,name);
    }
    function texture(name, source, repeat=false, premultiply=false) {
      const unit=textures.length, tex=gl.createTexture();
      textures.push(tex); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform1i(uniform[name],unit); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premultiply);
      const packed = source.pixels !== undefined;
      if (packed) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,source.width,source.height,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(source.pixels));
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,packed?gl.NEAREST:gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,packed?gl.NEAREST:gl.LINEAR);
      if (gl.getError()!==gl.NO_ERROR) throw Error("weather texture upload");
    }
    return {canvas,gl,uniform,texture,dispose,
      resize(w,h) {
        if (canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
        gl.viewport(0,0,w,h);
      },
      draw() { gl.drawArrays(gl.TRIANGLES,0,3); }
    };
  }

  function makeGroup(...children) {
    const group = document.createElement("div");
    group.className = "bay-weather-layer"; group.append(...children);
    return group;
  }
  function downsample(image,width) {
    const c=document.createElement("canvas");
    c.width=width; c.height=Math.round(width*image.naturalHeight/image.naturalWidth);
    c.getContext("2d").drawImage(image,0,0,c.width,c.height); return c;
  }
  async function imageFile(name,w,h) {
    const im=new Image(); im.alt=""; im.draggable=false; im.decoding="async";
    im.src=directory+name+revision;
    await im.decode();
    if (im.naturalWidth!==w || im.naturalHeight!==h) throw Error(name+" registration");
    return im;
  }
  let depthRequest;
  function loadDepth(width, height) {
    if (!depthRequest) depthRequest = new Promise((resolve,reject)=>{
      const worker = new Worker("bay-depth-worker.js"+revision);
      worker.onmessage=({data})=>{worker.terminate(); data.error?reject(Error(data.error)):resolve(data);};
      worker.onerror=()=>{worker.terminate();reject(Error("mountain depth worker"));};
      worker.postMessage({url:new URL(directory+"mountains-depth.png"+revision,document.baseURI).href,width,height});
    }).catch(error=>{depthRequest=null;throw error;});
    return depthRequest;
  }
  function create(layers, calibration, repaint, rainVisible) {
    const camera = window.GrayridgeWeatherCamera, shaders = window.GrayridgeWeatherShaders;
    if (!camera?.windGrid || !shaders || !window.Worker || !window.DecompressionStream || selection==="original" ||
        !/^https?:$/.test(location.protocol)) return null;
    const [width,height] = calibration.plate, reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let sky, fog, base, clean, daylight, blended, groups, ready=false, active=false, abandoned=false, loading=false;
    let surfaceWeight = -1;
    let sizeX=width, sizeY=height, frame=0, last=null, lastFrame=-1;
    let longitude=0, phase=0, wispTravel=0, age=0;
    const inBay=()=>document.body.dataset.projection==="bay";
    const awake=()=>!document.hidden && !reduced.matches &&
      (rainVisible ? rainVisible() : inBay() && document.body.dataset.weather!=="timefall");
    function report(value) { if (!rainVisible) setStatus(value); }
    function stop() { cancelAnimationFrame(frame); frame=0; last=null; }
    function restore(error) {
      if (abandoned) return;
      abandoned=true; ready=active=false; stop();
      for (const layer of layers.slice(0,2)) {
        layer.weather?.element.remove(); delete layer.weather; layer.image.hidden=false;
      }
      sky?.dispose(); fog?.dispose(); sky=fog=groups=base=clean=daylight=blended=null;
      report("static"); repaint();
      if (error) console.info("Bay weather uses the original plates:",error.message);
    }
    function lost(event) { event.preventDefault(); restore(Error("weather context lost")); }
    function updateSurface() {
      const weight = Math.min(1, settings.fogDensity / defaults.fogDensity);
      if (weight === surfaceWeight) return;
      surfaceWeight = weight;
      let source = weight === 0 ? clean : daylight;
      if (weight > 0 && weight < 1) {
        // Both renders are free of volume fog. Add their premultiplied pixels
        // at the original resolution so a fine treetop has one silhouette.
        if (!blended) {
          blended = document.createElement("canvas");
          blended.width = width;
          blended.height = height;
        }
        const ctx = blended.getContext("2d");
        ctx.clearRect(0, 0, width, height);
        ctx.globalCompositeOperation = "copy";
        ctx.globalAlpha = 1 - weight;
        ctx.drawImage(clean, 0, 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = weight;
        ctx.drawImage(daylight, 0, 0);
        ctx.globalAlpha = 1;
        source = blended;
      }
      const land = groups[1];
      if (land.sources[0] !== source) {
        land.element.replaceChild(source, land.sources[0]);
        land.sources[0] = source;
      }
    }
    function resize(w,h) {
      sizeX=w; sizeY=h;
      if (!ready) return;
      const ratio=Math.min(devicePixelRatio||1,1.5,width/Math.max(1,w),height/Math.max(1,h));
      const fullW=Math.max(2,Math.round(w*ratio)),fullH=Math.max(2,Math.round(h*ratio));
      sky.resize(fullW,fullH); fog.resize(Math.ceil(fullW/2),Math.ceil(fullH/2));
      draw();
    }
    function draw() {
      if (!ready) return;
      if (!rainVisible) updateSurface();
      const params = rainVisible ? timefall : settings;
      const s=sky.uniform,f=fog.uniform,g=fog.gl;
      sky.gl.uniform1f(s.longitude,longitude); sky.gl.uniform1f(s.phase,phase);
      sky.gl.uniform1f(s.opacity,params.cloudOpacity); sky.draw();
      g.uniform1f(f.density,params.fogDensity); g.uniform1f(f.fogHeight,params.fogHeight);
      g.uniform1f(f.depthFalloff,params.depthFalloff); g.uniform1f(f.pocketDensity,params.pocketDensity);
      g.uniform1f(f.wispStrength,params.wispStrength); g.uniform1f(f.wispTravel,wispTravel);
      g.uniform1f(f.wispAge,age); g.uniform3fv(f.cool,params.coolFog); g.uniform3fv(f.warm,params.warmFog);
      g.uniform1i(f.overcast,Boolean(rainVisible));
      g.uniform1f(f.surfaceWeight,surfaceWeight);
      g.uniform1i(f.referenceSurface,settings.fogDensity===defaults.fogDensity &&
        settings.fogHeight===defaults.fogHeight && settings.depthFalloff===defaults.depthFalloff);
      fog.draw();
    }
    function tick(now) {
      frame=0;
      if (!active || !awake()) {last=null;return;}
      const dt=last===null?0:Math.max(0,now-last)/1000; last=now;
      const params = rainVisible ? timefall : settings;
      longitude=(longitude+dt*params.cloudSpeed/360)%1;
      phase=(phase+dt/76)%1; wispTravel+=dt*params.wispSpeed; age=(age+dt*.09)%(2*Math.PI);
      const displayFrame=Math.floor((now+.05)*30/1000);
      if (displayFrame!==lastFrame) {
        draw();
        lastFrame=displayFrame;
      }
      frame=requestAnimationFrame(tick);
    }
    function sync() {
      if (!ready) return;
      if (!active && awake()) {
        groups.forEach((group,i)=>{
          layers[i].image.after(group.element); layers[i].image.hidden=true; layers[i].weather=group;
        });
        active=true; report("dynamic"); repaint();
      }
      if (!awake()) {stop();return;}
      if (!frame) {last=performance.now();frame=requestAnimationFrame(tick);}
    }
    async function prepare(warm=false) {
      const prewarming=warm && rainVisible && !document.hidden && !reduced.matches;
      if (loading || ready || abandoned || (!awake() && !prewarming)) return;
      loading=true; report("loading");
      try {
        sky=program(shaders.clouds,lost); fog=program(shaders.fog,lost);
        const grid=camera.windGrid;
        const dir=rainVisible ? "timefall/" : "";
        const [baseImage,landImage,cloudImage,depth,litImage,wind]=await Promise.all([
          imageFile(dir+"sky-base.png",width,height),rainVisible ? layers[1].image : imageFile("mountains-clean.png",width,height),
          imageFile(dir+"clouds.png",4096,1024),loadDepth(width,height),rainVisible ? layers[1].image : imageFile("mountains-daylight.png",width,height),
          imageFile("valley-wind.png",grid.tile[0]*grid.columns,grid.tile[1]*grid.slices/grid.columns*camera.valleys.length)
        ]);
        if (abandoned) return;
        base=baseImage; clean=landImage; daylight=litImage;
        sky.texture("baseSky",downsample(base,1024));
        sky.texture("atlas",cloudImage,true,true);
        fog.texture("depthMap",depth); fog.texture("windField",wind);
        if (!rainVisible) {
          fog.texture("clean",downsample(clean,1536)); fog.texture("daylight",downsample(daylight,1536));
        }
        for (const pass of [sky,fog]) {
          pass.gl.uniform2f(pass.uniform.plate,width,height);
          pass.gl.uniform1f(pass.uniform.focal,calibration.focalPx);
        }
        const g=fog.gl,u=fog.uniform;
        g.uniform2f(u.zRange,calibration.depth.nearMetres,calibration.depth.farMetres);
        g.uniform3fv(u.eye,camera.eye); g.uniform3fv(u.cameraRight,camera.right);
        g.uniform3fv(u.cameraUp,camera.up); g.uniform3fv(u.cameraForward,camera.forward);
        const banks=rainVisible ? stormBanks : camera.valleys;
        g.uniform3fv(u.centres,banks.flatMap(v=>v.centre));
        g.uniform3fv(u.radii,banks.flatMap(v=>v.radius));
        g.uniform4fv(u.bankDensity,banks.map(v=>v.extinction));
        g.uniform4f(u.windGrid,grid.tile[0],grid.tile[1],grid.slices,grid.columns);
        g.uniform3f(u.referenceAir,defaults.fogDensity,defaults.fogHeight,defaults.depthFalloff);
        const surface = rainVisible ? daylight.cloneNode() : daylight;
        if (rainVisible) surface.style.removeProperty("transform");
        groups=[[base,sky.canvas],[surface,fog.canvas]].map(sources=>({sources,element:makeGroup(...sources)}));
        sky.canvas.className="bay-clouds"; fog.canvas.className="bay-valley-fog";
        ready=true; resize(sizeX,sizeY); sync();
      } catch (error) {restore(error);}
    }
    if (!rainVisible) refresh=()=>{if (ready && awake()) draw();};
    return {get active(){return active;},prepare,resize,sync};
  }
  window.GrayridgeBayWeather={create,program};
})();
