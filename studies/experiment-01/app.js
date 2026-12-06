"use strict";

const stations = [
  {slug:"north-head",cn:"北岬",en:"North Head",code:"NH",x:640,y:165,tint:"#839582",
   type:"海蚀拱门",clue:"崖脚与浪线",caption:"海蚀拱门，法罗群岛 Drangarnir。",alt:"前景岩槽间的白浪通向海上的三角形海蚀拱门",
   note:"先看海中的三角形。它的底部缺了一块，露出拱门后的水面。再往近处看，岩槽里的白浪把视线重新带回那个缺口。",
   mapNote:"北岬位于图中岸线的北端。朝海突出的陆地形成转折，向西南沿岸可到雾汊。"},
  {slug:"mist-inlet",cn:"雾汊",en:"Mist Inlet",code:"MI",x:430,y:332,tint:"#859a9a",
   type:"辫状水道",clue:"分流与汇合",caption:"冰岛冰川辫状河，空中俯拍。",alt:"自空中俯视银灰色支流绕过深色沙洲、分开又汇合",
   note:"从一条银灰水线出发，沿它绕过深色沙洲。分开的支流在下游再次相遇，沙洲的轮廓也随之变得清晰。",
   mapNote:"雾汊处在两处岬角之间，岸线在这里向陆地折入。选中其他点位，可以比较同一段海岸的外形。"},
  {slug:"salt-terraces",cn:"盐阶",en:"Salt Terraces",code:"ST",x:560,y:465,tint:"#aa9279",
   type:"潮间岩台",clue:"岩层与水线",caption:"潮间带层岩，西班牙 Zumaia。",alt:"层叠岩脊斜向切过海滩，海水涌入岩层之间的沟槽",
   note:"沿石面层叠的方向观察，细碎的水线将岩台分成数段。干湿表面的明暗差，把潮间带的起伏显出来。",
   mapNote:"南段岸线重新向海伸出。这里的浅滩与岩台相接，返回摄影图版可近看石面的分层。"}
];
const byId = id => document.getElementById(id);
const hero = byId("hero");
const photo = byId("photo-sheet");
const map = byId("map-sheet");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const pad = value => String(value).padStart(2,"0");
const asset = station => "assets/" + station.slug + ".webp";
const address = (mode,station) => "#" + mode + "/" + station.slug;
const easing = "cubic-bezier(.22,.72,.22,1)";
let current;
let activeAnimations = [];
let generation = 0;

function parseRoute(){
  const [,mode,slug] = /^#(plate|map)\/([a-z-]+)$/.exec(location.hash) || [];
  const station = stations.find(item => item.slug === slug);
  return station ? {mode,station} : {mode:"plate",station:stations[0]};
}

function makeControls(){
  for(const [i,station] of stations.entries()){
    const link = document.createElement("a");
    link.className = "index-item";
    link.setAttribute("aria-label","浏览" + station.cn);
    link.innerHTML = '<img alt=""><span class="index-text"><strong></strong><span lang="en"></span></span><span class="mono"></span>';
    link.querySelector("img").src = asset(station);
    link.querySelector("strong").textContent = station.cn;
    link.querySelector("[lang]").textContent = station.en;
    link.lastElementChild.textContent = pad(i+1);
    byId("index-list").append(link);
    const point = document.createElement("a");
    point.className = "station";
    point.style.left = station.x / 960 * 100 + "%";
    point.style.top = station.y / 600 * 100 + "%";
    point.href = address("map",station);
    point.setAttribute("aria-label","在地图上选择" + station.cn);
    point.innerHTML = '<span class="station-dot"></span><strong></strong>';
    point.lastElementChild.textContent = station.cn;
    byId("map-stations").append(point);
  }
}

function markCurrent(el,selected){
  if(selected) el.setAttribute("aria-current","true");
  else el.removeAttribute("aria-current");
}

function animate(target,frames,duration,delay=0){
  const anim = target.animate(frames,{duration,delay,easing,fill:"backwards"});
  activeAnimations.push(anim);
  return anim;
}

function update(route,first=false){
  const {mode,station} = route;
  if(current?.mode===mode && current.station===station) return;
  const old = current;
  const run = ++generation;
  const spatial = old && old.mode !== mode;
  const isMap = mode === "map";
  const front = isMap ? map : photo;
  const back = isMap ? photo : map;
  const canMove = !reduced.matches && typeof front.animate === "function";
  activeAnimations.forEach(anim => anim.cancel());
  activeAnimations = [];
  photo.querySelector(".outgoing")?.remove();
  current = route;
  const number = pad(stations.indexOf(station)+1);
  let outgoingPhoto;
  if(canMove && old?.mode==="plate" && !isMap){
    outgoingPhoto = hero.cloneNode();
    outgoingPhoto.removeAttribute("id");
    outgoingPhoto.alt = "";
    outgoingPhoto.className = "outgoing";
    outgoingPhoto.style.cssText="position:absolute;inset:0;pointer-events:none;opacity:0";
    photo.insertBefore(outgoingPhoto,byId("expand"));
  }
  if(!isMap || first || !spatial){
    hero.src = asset(station);
    hero.alt = station.alt;
  }
  document.documentElement.style.setProperty("--plate",station.tint);
  byId("en-name").textContent = station.en;
  byId("cn-name").textContent = station.cn;
  byId("dossier-count").textContent = number + " / 03";
  byId("folio").textContent = isMap ? stations.length + " 处观测点" : "PL. " + number + " / " + pad(stations.length);
  byId("note").textContent = isMap ? station.mapNote : station.note;
  byId("landform").textContent = station.type;
  byId("clue").textContent = station.clue;
  byId("image-caption").textContent = isMap ? "选择标记查看对应的观测点。" : station.caption;
  byId("photo-code").textContent = isMap ? "SCHEMATIC" : station.code + " — " + number;
  byId("plate-kicker").textContent = isMap ? "海岸站点分布" : "海岸地貌摄影";
  byId("section-label").textContent = isMap ? "站点定位" : "观测手记";
  byId("action-text").textContent = isMap ? "打开观测图版" : "在图中定位";
  byId("switch-view").href = address(isMap?"plate":"map",station);
  byId("credits-link").hash = address(mode,station);
  for(const view of ["plate","map"]){
    const nav = byId("nav-"+view);
    nav.href = address(view,station);
    markCurrent(nav,view===mode);
  }
  stations.forEach((item,i)=>{
    const tab = byId("index-list").children[i];
    tab.href = address(mode,item);
    markCurrent(tab,item===station);
    markCurrent(byId("map-stations").children[i],item===station);
  });
  document.title = station.cn + (isMap?" · 海岸定位":" · 观测图版") + " | 实验项目一";
  front.hidden = false;
  front.inert = false;
  back.inert = true;
  front.style.zIndex="2";
  back.style.zIndex="1";
  back.hidden = !(canMove && spatial);
  if(canMove){
    if(spatial){
      const side = isMap ? 1 : -1;
      const exit = animate(back,[{opacity:1,transform:"none"},{opacity:0,transform:"translate3d("+(-side*36)+"px,4px,55px) rotateY("+(-side*7)+"deg)"}],240);
      exit.effect.updateTiming({fill:"both"});
      exit.onfinish=()=>{if(run===generation) back.hidden=true};
      const finish = animate(front,[{opacity:0,transform:"translate3d("+(side*28)+"px,5px,-100px) rotateY("+(side*6)+"deg)"},{opacity:1,transform:"none"}],390,85);
      finish.onfinish=()=>{if(run===generation) back.hidden=true};
    }else if(first || !isMap){
      if(outgoingPhoto){
        const exit = animate(outgoingPhoto,[{opacity:1},{opacity:0}],115);
        exit.onfinish=()=>outgoingPhoto.remove();
        animate(hero,[{opacity:0,transform:"scale(1.025)"},{opacity:1,transform:"scale(1)"}],330,90);
      }else{
        animate(front,[{opacity:0,transform:"translate3d(13px,5px,-42px) rotateY(3deg)"},{opacity:1,transform:"none"}],540,50);
      }
    }
    if(first || old.station!==station || spatial){
      if(first || (old.station!==station && (!isMap || spatial))) animate(document.querySelector(".title-block"),[{opacity:0,transform:"translateX(8px)"},{opacity:1,transform:"none"}],290,first?195:120);
      animate(byId("notes"),[{opacity:0},{opacity:1}],250,isMap&&!spatial?40:195);
    }
    if(isMap){
      const dot=byId("map-stations").querySelector("[aria-current] .station-dot");
      animate(dot,[{transform:"scale(.68)"},{transform:"scale(1.55)",offset:.35},{transform:"scale(1)"}],390,spatial?230:0);
    }
  }
  if(!first) byId("status").textContent = station.cn+"，"+(isMap?"海岸定位":"观测图版")+"，第"+Number(number)+"处，共三处";
}

function openDialog(id){
  const modal=byId(id);
  if(id==="viewer"){
    byId("full-photo").src=asset(current.station);
    byId("full-photo").alt=current.station.alt;
    byId("viewer-label").textContent=current.station.cn+" / "+current.station.en;
  }
  modal.showModal();
}

makeControls();
update(parseRoute(),true);
addEventListener("hashchange",()=>update(parseRoute()));
byId("expand").addEventListener("click",()=>openDialog("viewer"));
byId("open-about").addEventListener("click",()=>openDialog("about"));
document.querySelectorAll("dialog").forEach(modal=>{
  modal.querySelector(".close").addEventListener("click",()=>modal.close());
  modal.addEventListener("click",event=>{if(event.target===modal && !event.target.closest(".dialog-header")){
    const r=modal.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) modal.close();
  }});
});
reduced.addEventListener("change",()=>{
  if(reduced.matches){
    activeAnimations.forEach(anim=>anim.cancel());
    photo.querySelector(".outgoing")?.remove();
    (current.mode==="map"?photo:map).hidden=true;
  }
});
