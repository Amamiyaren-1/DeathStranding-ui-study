(() => {
  "use strict";
  const direct=new URLSearchParams(location.search).get("view")==="map";
  // Carry the entry script's revision through the entire map, including
  // preloads. A cached 1600 x 1000 survey cannot drive the expanded camera.
  const revision=new URL(document.currentScript.src).search;
  const url=path=>path+revision;
  async function decode(image,path,aspect) {
    image.src=url(path);
    await image.decode();
    if (aspect===undefined || Math.abs(image.naturalWidth-aspect*image.naturalHeight)<=1) return;
    const fresh=new URL(image.src);
    fresh.searchParams.set("retry",String(Date.now()));
    image.src=fresh.href;
    await image.decode();
    if (Math.abs(image.naturalWidth-aspect*image.naturalHeight)>1) {
      throw new Error("地图图像尺寸与高程数据不匹配");
    }
  }
  window.RidgeAssets={url,decode};
  for (const href of ["land/grayridge.webp","land/meda-opening.webp"]) {
    const image=document.createElement("link");
    image.rel="preload";image.as="image";image.href=url(href);document.head.append(image);
  }

  const scripts=["audio/terminal-bank.js","audio/bay-tap.js","audio/relay-clock.js",
    "sound.js","timefall.js","bt-sound.js","bt-encounter.js","bay-ripple.js","projection.js","relief.js","cartography.js","marks.js","planner.js","map-input.js",
    "course-art.js","course.js","waypoint-motion.js","profile-motion.js","terrain-section.js",
    "land/grayridge-boundary.js","projection-field.js","terminal.js","land/meda-dots.js","meda-opening.js"];
  // Fetch in parallel and execute classic scripts in dependency order. This
  // keeps file:// previews working and the delivery map ready for the camera move.
  function load(src) {
    return new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.async=false;script.src=url(src);script.onload=resolve;script.onerror=reject;
      document.head.append(script);
    });
  }
  const trigger=document.getElementById("bay-trigger");
  Promise.all(scripts.map(load)).then(()=>{
    const land=window.RidgeLand;
    if (!(Number.isFinite(land?.width) && land.width>0 && Number.isFinite(land.height) && land.height>0)) {
      throw new Error("地图高程数据缺少有效尺寸");
    }
    const sound=window.RidgeSound.create(document.getElementById("sound-toggle"),document.getElementById("bay-sound"));
    window.RidgeTimefall.create(window.RidgeBayView?.timefall,sound);
    window.RidgeBTEncounter.create(window.RidgeBayView?.timefall?.bt,sound);
    let projection;
    const editor=window.RidgeTerminal.create(sound,()=>projection.close());
    projection=window.RidgeProjection.create({sound,editor,direct});
    trigger.disabled=false;
  }).catch(()=>{
    document.getElementById("bay-retry").hidden=false;
    trigger.disabled=false;trigger.onclick=()=>location.reload();
  });
})();
