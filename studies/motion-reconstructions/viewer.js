"use strict";
const english = new URLSearchParams(location.search).get("lang") === "en";
const label = (zh, en) => english ? en : zh;
const words = {
  title: label("动态临摹 · 逐帧回看", "Motion reconstructions"),
  play: label("原速播放", "Play at source speed"), pause: label("暂停", "Pause"),
  prev: label("上一帧", "Previous frame"), next: label("下一帧", "Next frame"),
  layers: label("绘制图层", "Drawing layers"), film: label("看有声重建", "Watch with sound"),
  reference: label("观看 Xeksenk 原片", "Watch Xeksenk’s original")
};
const works = {
  bureau: { width: 1440, height: 1080, src: "BV1cht66pEwM/?t=32", film: "bureau-scan.mp4",
    layers: { rail: label("弧轨与轴标", "Arc and rail"), candidates: label("候选字列", "Upper readouts"),
      columns: label("亮珠与悬垂字列", "Nodes and hanging readouts"), body: label("人体扫描", "Body scan"), tag: label("黄芯与短签", "Yellow core and tag") } },
  meda: { width: 2608, height: 1200, src: "BV17VCrYtE1M/?t=4", film: "meda-map.mp4",
    layers: { dial: label("读盘与字带", "Dial and readouts"), datum: label("横向标尺", "Horizontal datum"),
      land: label("地块", "Land masses"), roads: label("路网", "Road network"),
      nodes: label("青色光点", "Cyan nodes"), labels: label("地图短签", "Map labels") } }
};
const get = id => document.getElementById(id);
const canvas = get("scene"), ctx = canvas.getContext("2d", {alpha:false});
const scrub = get("seek");
let work, clock, visible, index = 0, request = 0, start = 0;

function draw(next) {
  index = Math.max(0, Math.min(clock.frames.length - 1, next));
  ctx.resetTransform();
  window.CopyScenes[work](ctx, clock.frames[index], visible);
  const seconds = clock.frames[index].toFixed(3);
  const code = "f" + (index + clock.first) + "   /   " + seconds + " s";
  get("stamp").value = code;
  scrub.value = index;
  scrub.setAttribute("aria-valuetext", code);
  get("prev").disabled = index === 0;
  get("next").disabled = index === clock.frames.length - 1;
}
function pause() {
  cancelAnimationFrame(request);
  request = 0;
  get("play").textContent = words.play;
}
function tick(now) {
  const duration = clock.end - clock.frames[0];
  const time = clock.frames[0] + ((now - start) / 1000) % duration;
  let lo = 0, hi = clock.frames.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (clock.frames[mid] <= time) lo = mid;
    else hi = mid;
  }
  if (lo !== index) draw(lo);
  request = requestAnimationFrame(tick);
}
function selectWork() {
  pause();
  const [id, frame] = location.hash.slice(1).split("/");
  work = Object.hasOwn(works, id) ? id : "bureau";
  const config = works[work];
  clock = window.CopyTiming[work];
  visible = {};
  canvas.width = config.width;
  canvas.height = config.height;
  scrub.max = clock.frames.length - 1;
  for (const key of Object.keys(works)) {
    const a = get("pick-" + key);
    if (key === work) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  get("film").href = "../../docs/media/research/" + config.film;
  get("reference").href = "https://www.bilibili.com/video/" + config.src;
  const groups = get("layers");
  groups.replaceChildren();
  for (const [layer, name] of Object.entries(config.layers)) {
    const wrap = document.createElement("label"), box = document.createElement("input");
    box.type = "checkbox";
    box.name = layer;
    box.checked = visible[layer] = true;
    box.addEventListener("change", () => { visible[layer] = box.checked; draw(index); });
    wrap.append(box, name);
    groups.append(wrap);
  }
  const n = Number(frame);
  draw(Number.isInteger(n) ? n - clock.first : 0);
}
function seekTo(frame) { pause(); draw(frame); }
get("play").onclick = () => {
  if (request) { pause(); return; }
  if (index === clock.frames.length - 1) draw(0);
  start = performance.now() - (clock.frames[index] - clock.frames[0]) * 1000;
  get("play").textContent = words.pause;
  request = requestAnimationFrame(tick);
};
get("prev").onclick = () => seekTo(index - 1);
get("next").onclick = () => seekTo(index + 1);
scrub.addEventListener("input", () => seekTo(Number(scrub.value)));
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
window.addEventListener("hashchange", selectWork);
document.documentElement.lang = english ? "en" : "zh-CN";
document.title = words.title;
document.querySelector("nav").setAttribute("aria-label", label("作品", "Works"));
canvas.setAttribute("aria-label", label("动态临摹画面", "Reconstructed frame"));
document.querySelectorAll("[data-word]").forEach(el => { el.textContent = words[el.dataset.word]; });
scrub.setAttribute("aria-label", label("逐帧时间线", "Source frame"));
selectWork();
