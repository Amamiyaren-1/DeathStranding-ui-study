(() => {
  "use strict";
  const autoDelay=4000, cooldown=65000, release=.36;
  function create(field,sound){
    if(!field)return;
    const audio=window.GrayridgeBTAudio.create(sound),{marks,duration}=window.GrayridgeBTField;
    const body=document.body;
    let timer=0,frame=0,run=null,pending=null,used=false,lastStart=-Infinity;
    let wet=false,signal=0,readiness=null;
    const eligible=()=>body.dataset.weather==="timefall" && body.dataset.projection==="bay" && !document.hidden;
    function prepare(){
      if(!readiness)readiness=Promise.all([field.prepare(),audio.prepare()]).catch(err=>{readiness=null;throw err;});
      return readiness;
    }
    function finish(){
      if(!run)return;
      if(run.cancelled===null)audio.end(.03);
      cancelAnimationFrame(frame);frame=0;field.clear();
      const reason=run.reason||"complete";run=null;delete body.dataset.btEncounter;
      window.dispatchEvent(new CustomEvent("bt:end",{detail:{reason}}));
      sync();
    }
    function cancel(reason){
      if(!run||run.cancelled!==null)return;
      run.reason=reason;run.cancelled=performance.now();
      audio.end(document.hidden?0:release);
      if(document.hidden){finish();return;}
      body.dataset.btEncounter="fading";
    }
    function tick(now){
      frame=0;
      if(!run)return;
      if(run.cancelled!==null){
        const q=Math.min(1,Math.max(0,(now-run.cancelled)/(release*1000)));
        if(q>=1){finish();return;}
        field.draw(run.last,1-q*q*(3-2*q));
      }else{
        const t=Math.max(run.last,audio.time(Math.max(0,(now-run.origin)/1000)));
        if(t>=duration){finish();return;}
        run.last=t;
        const phase=t<marks[6].at?"approach":t<marks[7].at?"hold":"retreat";
        if(body.dataset.btEncounter!==phase)body.dataset.btEncounter=phase;
        field.draw(t);
        while(run.step<marks.length && marks[run.step].at<=t){
          const index=run.step++;
          window.dispatchEvent(new CustomEvent("bt:step",{detail:{index,at:marks[index].at,outside:marks[index].outside}}));
        }
      }
      frame=requestAnimationFrame(tick);
    }
    async function start(manual){
      if(!eligible()||run||pending!==null)return;
      clearTimeout(timer);timer=0;
      const id=++signal;pending=id;
      try{
        await prepare();
        if(signal!==id||!eligible())return;
        used=true;lastStart=performance.now();
        const origin=lastStart+45;
        run={origin,last:0,step:0,cancelled:null};
        body.dataset.btEncounter="approach";
        audio.start(origin);
        window.dispatchEvent(new CustomEvent("bt:start",{detail:{origin,manual,duration}}));
        frame=requestAnimationFrame(tick);
      }catch(error){
        if(signal===id){used=true;console.info("BT encounter could not start:",error.message);}
      }finally{if(pending===id)pending=null;}
    }
    function sync(){
      const stable=body.dataset.weather==="timefall";
      if(!stable && wet)used=false;
      wet=stable;
      if(!eligible()){
        clearTimeout(timer);timer=0;++signal;pending=null;
        cancel(document.hidden?"hidden":stable?"map":"weather");
        return;
      }
      if(!used&&!run&&!timer&&pending===null){
        timer=setTimeout(()=>{timer=0;start(false);},Math.max(autoDelay,lastStart+cooldown-performance.now()));
      }
    }
    window.addEventListener("weather:warning",()=>prepare().catch(()=>{}));
    new MutationObserver(sync).observe(body,{attributes:true,attributeFilter:["data-weather","data-projection"]});
    document.addEventListener("visibilitychange",sync);
    window.addEventListener("pagehide",()=>{clearTimeout(timer);timer=0;++signal;pending=null;if(run){audio.end(0);field.clear();run=null;cancelAnimationFrame(frame);delete body.dataset.btEncounter;}});
    window.addEventListener("pageshow",sync);
    document.addEventListener("keydown",e=>{
      if(e.defaultPrevented||e.isComposing||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.key.toLowerCase()!=="b")return;
      if(e.target?.closest?.("input,textarea,select,[contenteditable=true]")||!eligible())return;
      e.preventDefault();start(true);
    });
    sync();
  }
  window.RidgeBTEncounter={create};
})();
