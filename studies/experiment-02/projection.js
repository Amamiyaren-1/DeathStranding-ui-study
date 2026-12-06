(() => {
  "use strict";
  const clamp=x=>Math.min(1,Math.max(0,x)),mix=(a,b,f)=>a+(b-a)*f;
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
  // Both maps use the station mesh's rail datum (metres). The anchor is the same
  // island-platform berth in the district, the station survey and the raised model.
  const station=Object.freeze([-11,0,0]);
  const constructionOffset=3.50;
  const timeline=Object.freeze({districtHold:4.42,lock:4.60,zoomStart:5.60,
    zoomEnd:7.80,planHold:8.50,constructionOffset,end:constructionOffset+10});
  function modeAt(t){
    if(t<2.40)return "intro";
    if(t<timeline.zoomStart)return "district";
    if(t<timeline.zoomEnd)return "zoom";
    const stationTime=t-timeline.constructionOffset;
    if(stationTime<5.08)return "plan";
    return stationTime<8.93?"build":"volume";
  }
  function shot(t,yawOffset,pitchOffset,roof,aspect=1200/675){
    const stationTime=t-timeline.constructionOffset;
    const fold=smooth(5.18,8.55,stationTime),build=clamp((stationTime-5.08)/3.84);
    const aim=smooth(5.29,8.20,stationTime);
    const zoom=smooth(timeline.zoomStart,timeline.zoomEnd,t);
    const span=Math.min(1,aspect/(1200/675)),fit=mix(.96,1,span);
    // Interpolating log scale gives distant streets time to leave the frame.
    const planScale=.77*Math.pow(9.85/.77,zoom);
    const yaw=mix(mix(.22,.135,zoom),.61,aim)+yawOffset*aim;
    const pitch=mix(mix(1.36,Math.PI/2,zoom),.515,aim)+pitchOffset*aim;
    const camera={yaw,pitch,scale:mix(planScale,12.95,aim)*fit,
      cx:mix(572,603,aim),cy:mix(344,340,aim),targetY:mix(0,4.2,aim),perspective:aim*.0064,roof};
    if(zoom<1){
      const anchor=project(station,camera);
      const detailX=572+station[0]*Math.cos(.135)*9.85*fit;
      const detailY=344-station[0]*Math.sin(.135)*9.85*fit;
      camera.cx+=mix(486,detailX,zoom)-anchor[0];
      camera.cy+=mix(360,detailY,zoom)-anchor[1];
    }
    const cityEntry=smooth(2.04,3.74,t);
    const cityInk=1-smooth(.58,.94,zoom);
    const map=smooth(.26,.98,zoom);
    const ink=smooth(.25,.61,zoom)*(1-smooth(5.67,7.12,stationTime));
    return {time:t,stationTime,fold,build,aim,zoom,cityEntry,cityInk,map,ink,camera};
  }
  function project(p,cam){
    const [x,yy,z]=p, y=yy-cam.targetY,co=Math.cos(cam.yaw),si=Math.sin(cam.yaw);
    const sz=-si*x+co*z, sx=x*co+z*si;
    const sy=sz*Math.sin(cam.pitch)-y*Math.cos(cam.pitch);
    const depth=sz*Math.cos(cam.pitch)+y*Math.sin(cam.pitch);
    const k=cam.scale/(1-depth*cam.perspective);
    return [cam.cx+sx*k,cam.cy+sy*k,depth];
  }
  window.StationView={shot,project,smooth,mix,clamp,modeAt,timeline,station};
})();
