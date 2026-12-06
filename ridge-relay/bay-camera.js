/* Translate the original Blender camera in its local XY plane. Each plate stays
   parallel to its original image plane, so its displacement is -f * travel / Z. */
(() => {
  "use strict";
  const calibration = window.GrayridgeBayPlates;
  const scene = document.getElementById("bay-scene");
  const photo = document.getElementById("bay-photo");
  const stack = document.getElementById("bay-plates");
  if (!calibration || !scene || !photo || !stack) return;

  // The original foreground and fallback plates share the existing camera calibration.
  const revision = "?v=bay-3";
  const [width, height] = calibration.frame;
  const [plateWidth, plateHeight] = calibration.plate;
  const padX = (plateWidth - width) / 2, padY = (plateHeight - height) / 2;
  const layers = calibration.layers.map(({file, metres}) => ({
    file, image: new Image(), pixelsPerMetre: metres ? calibration.focalPx / metres : 0,
    dx: 0, dy: 0
  }));
  const nearest = Math.max(...layers.map(layer => layer.pixelsPerMetre));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const atBay = () => document.body.dataset.projection === "bay";
  const clamp = value => Math.max(-1, Math.min(1, value));
  let loadState = "idle", box, scale = 1, pointer = null;
  let x = 0, y = 0, targetX = 0, targetY = 0, frame = 0, previousTime = 0;
  const weather = window.GrayridgeBayWeather?.create(layers,calibration,paint);
  const wetStack = document.getElementById("bay-timefall-plates");
  const timefall = wetStack && window.GrayridgeTimefallView?.create(wetStack, calibration, layers);

  function setting(name, fallback) {
    const value = Number.parseFloat(scene.dataset[name]);
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  }
  function paint() {
    stack.hidden = loadState !== "ready" || (x === 0 && y === 0 && !weather?.active);
    for (const layer of layers) {
      // Camera +Y is up, while CSS +Y is down. Offsets here are in original pixels.
      layer.dx = -x * layer.pixelsPerMetre;
      layer.dy = y * layer.pixelsPerMetre;
      layer.image.style.transform = `translate3d(${layer.dx * scale}px,${layer.dy * scale}px,0)`;
      if (layer.weather) layer.weather.element.style.transform = layer.image.style.transform;
    }
    timefall?.pose(x,y,scale);
  }
  function step(time) {
    frame = 0;
    const rate = Math.max(0.1, setting("damping", 8));
    const blend = -Math.expm1(-rate * Math.max(0, time - previousTime) / 1000);
    previousTime = time;
    x += (targetX - x) * blend;
    y += (targetY - y) * blend;
    if (Math.abs(targetX - x) < 0.00004) x = targetX;
    if (Math.abs(targetY - y) < 0.00004) y = targetY;
    paint();
    if (x !== targetX || y !== targetY) frame = requestAnimationFrame(step);
  }
  function wake() {
    if (!frame && !document.hidden && !reduced.matches && loadState === "ready" &&
        (x !== targetX || y !== targetY)) {
      previousTime = performance.now();
      frame = requestAnimationFrame(step);
    }
  }
  function aim() {
    if (pointer && box.width && box.height) {
      // Limit even a hand-edited travel setting to the actual overscan on disk.
      const travelX = Math.min(setting("travelX", 0.15), (padX - 1) / nearest);
      const travelY = Math.min(setting("travelY", 0.08), (padY - 1) / nearest);
      targetX = travelX * clamp(2 * (pointer.x - box.left) / box.width - 1);
      targetY = travelY * clamp(1 - 2 * (pointer.y - box.top) / box.height);
    } else {
      targetX = targetY = 0;
    }
    wake();
  }
  function fit() {
    box = photo.getBoundingClientRect();
    scale = Math.max(box.width / width, box.height / height);
    const [ax, ay] = getComputedStyle(photo).objectPosition.split(" ").map(v => parseFloat(v) / 100);
    const bounds = {
      left: ((box.width - width * scale) * ax - padX * scale) + "px",
      top: ((box.height - height * scale) * ay - padY * scale) + "px",
      width: plateWidth * scale + "px", height: plateHeight * scale + "px"
    };
    Object.assign(stack.style, bounds);
    if (timefall) {
      Object.assign(wetStack.style, bounds);
      timefall.resize(plateWidth*scale,plateHeight*scale);
    }
    weather?.resize(plateWidth*scale,plateHeight*scale);
    paint();
    if (atBay()) aim();
  }
  async function preload() {
    if (loadState !== "idle" || !atBay() || reduced.matches) return;
    loadState = "pending";
    try {
      await photo.decode();
      if (photo.naturalWidth !== width || photo.naturalHeight !== height) throw Error("bay frame size");
      await Promise.all(layers.map(async ({file, image}) => {
        image.alt = "";
        image.draggable = false;
        image.decoding = "async";
        image.src = "scene/bay-layers/" + file + revision;
        await image.decode();
        if (image.naturalWidth !== plateWidth || image.naturalHeight !== plateHeight) throw Error("bay plate size");
      }));
      stack.append(...layers.map(layer => layer.image));
      loadState = "ready";
      fit();
      weather?.prepare();
    } catch {
      loadState = "unavailable";
      stack.hidden = true;
    }
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function leave() {
    pointer = null;
    if (atBay()) aim();
  }
  function modeChanged() {
    pointer = null;
    weather?.sync();
    if (reduced.matches) {
      stop();
      x = y = targetX = targetY = 0;
      paint();
    } else if (document.body.dataset.projection === "loading" && !document.body.dataset.glass) {
      // Hold the exact frame underneath the click until the hologram first lights.
      stop();
      targetX = x;
      targetY = y;
    } else {
      aim();
      if (atBay() && (weather || matchMedia("(any-pointer: fine)").matches)) {
        preload();
        if (loadState === "ready") weather?.prepare();
      }
    }
  }

  // Read only the small visible patch that the existing click ripple refracts.
  // CSS composition and Canvas use the same offsets, including the overscan crop.
  window.RidgeBayView = {
    timefall,
    copyPatch(context, left, top, size) {
      const wetOpacity=timefall?.opacity || 0;
      if (stack.hidden && wetOpacity<1) {
        if (!wetOpacity) return false;
        context.drawImage(photo,left,top,size,size,0,0,context.canvas.width,context.canvas.height);
      } else if (wetOpacity<1) {
        for (const layer of layers) {
          for (const source of layer.weather?.sources || [layer.image]) {
            const sx=(source.naturalWidth || source.width)/plateWidth, sy=(source.naturalHeight || source.height)/plateHeight;
            context.drawImage(source, (left+padX-layer.dx)*sx, (top+padY-layer.dy)*sy,
              size*sx, size*sy, 0, 0, context.canvas.width, context.canvas.height);
          }
        }
      }
      timefall?.copyPatch(context,left,top,size,padX,padY);
      return true;
    }
  };
  fit();
  new ResizeObserver(fit).observe(scene);
  window.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || !atBay() || reduced.matches) return;
    pointer = {x: event.clientX, y: event.clientY};
    preload();
    aim();
  }, {passive: true});
  window.addEventListener("pointerout", event => {
    if (event.pointerType === "mouse" && !event.relatedTarget) leave();
  }, {passive: true});
  document.documentElement.addEventListener("pointerleave", event => {
    if (event.pointerType === "mouse") leave();
  }, {passive: true});
  window.addEventListener("blur", leave);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { stop(); leave(); weather?.sync(); }
    else modeChanged();
  });
  reduced.addEventListener("change", modeChanged);
  new MutationObserver(modeChanged).observe(document.body, {
    attributes: true, attributeFilter: ["data-projection", "data-glass"]
  });
  if (timefall && weather) new MutationObserver(() => {
    if (loadState==="ready" && atBay()) weather.prepare();
    weather.sync();
  }).observe(document.body, {
    attributes: true, attributeFilter: ["data-weather"]
  });
  if (new URLSearchParams(location.search).get("view") !== "map" && (weather || matchMedia("(any-pointer: fine)").matches)) preload();
})();
