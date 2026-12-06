/* Only decoded DS1 recordings enter this graph. The early reflections are
   delayed copies of a strike, with different travel times to the cabin walls. */
(() => {
  "use strict";
  const files={step:"bt-handprint.wav",voice:"bt-gazer-growl.wav",bed:"bt-proximity.wav"};
  const base=new URL("scene/audio/",document.baseURI);
  const near=m=>Math.max(0,Math.min(1,(17.8-m.y)/12.4));
  const stepGain=m=>.14+.79*near(m)**1.15;
  const growlAt=6.18;
  let bytes;
  function load(){
    if(!bytes)bytes=Promise.all(Object.entries(files).map(async ([key,file])=>{
      const r=await fetch(new URL(file,base));if(!r.ok)throw Error(file+" "+r.status);
      return [key,await r.arrayBuffer()];
    })).catch(e=>{bytes=null;throw e;});
    return bytes;
  }
  async function decode(ctx){
    const data=await load();
    return Object.fromEntries(await Promise.all(data.map(async ([key,value])=>[key,await ctx.decodeAudioData(value.slice(0))])));
  }
  function bedCurve(){
    const {marks}=window.GrayridgeBTField;
    // The original proximity loop recedes by over 20 dB before its low swell.
    // Ride that quiet passage against the rain, then ease off as the swell arrives.
    const approachDb=[
      [marks[0].at,-1.7],[marks[1].at,3.2],[2.16,11.8],[marks[3].at,16.1],
      [3.66,16.0],[4.62,22.5],[5.40,26.2],[5.77,20.1],[6.08,11.0],
      [growlAt+.26,.8],[growlAt+.65,-1.1],[8.28,-1.1]
    ];
    return [[0,0],...approachDb.map(([at,db])=>[at,10**(db/20)]),
      ...marks.slice(7).map(m=>[m.at,.078+.80*near(m)**1.18]),[14.72,0]];
  }
  function interpolate(curve,t){
    for(let i=1;i<curve.length;i++){
      const [at,value]=curve[i], [prev,old]=curve[i-1];
      if(t<=at)return old+(value-old)*Math.max(0,(t-prev)/(at-prev));
    }
    return curve[curve.length-1][1];
  }
  function schedule(ctx,output,buffers,origin) {
    const {marks}=window.GrayridgeBTField, now=ctx.currentTime, sources=[],nodes=[];
    function own(node){nodes.push(node);return node;}
    const bus=own(ctx.createGain());bus.gain.value=.86;bus.connect(output);
    const room=own(ctx.createGain());
    for(const [delay,level,pan] of [[.027,.40,-.58],[.061,.27,.51],[.093,.16,-.13]]){
      const tap=own(ctx.createDelay(.25));tap.delayTime.value=delay;
      const damp=own(ctx.createBiquadFilter());damp.type="lowpass";damp.frequency.value=2650;
      const bounce=own(ctx.createGain());bounce.gain.value=.23;
      const reflection=own(ctx.createGain());reflection.gain.value=level;
      room.connect(tap).connect(damp).connect(bounce).connect(tap);
      damp.connect(reflection);
      if(ctx.createStereoPanner){
        const side=own(ctx.createStereoPanner());side.pan.value=pan;reflection.connect(side).connect(bus);
      }else reflection.connect(bus);
    }
    function source(buffer,at,end,node,catchUp){
      const elapsed=Math.max(0,now-origin-at);
      if(elapsed>=Math.min(end-at,buffer.duration)||(!catchUp && elapsed>.03))return;
      const voice=ctx.createBufferSource();voice.buffer=buffer;voice.connect(node);
      const when=Math.max(now,origin+at);
      voice.start(when,elapsed,Math.min(end-at,buffer.duration)-elapsed);
      sources.push({voice,when});
    }
    const elapsed=Math.max(0,now-origin);
    function automate(param,points){
      param.setValueAtTime(interpolate(points,elapsed),Math.max(now,origin));
      for(const [at,value] of points)if(at>elapsed)param.linearRampToValueAtTime(value,origin+at);
    }
    const bed=own(ctx.createGain()),presence=own(ctx.createBiquadFilter());
    presence.type="peaking";presence.frequency.value=620;presence.Q.value=.75;
    automate(bed.gain,bedCurve());
    automate(presence.gain,[[0,3.5],[marks[6].at,3.5],[growlAt+.26,0]]);
    presence.connect(bed).connect(bus);source(buffers.bed,0,14.76,presence,true);
    const throat=own(ctx.createGain());throat.gain.value=.64;throat.connect(bus);
    source(buffers.voice,growlAt,growlAt+buffers.voice.duration,throat,true);
    for(const m of marks){
      if(origin+m.at<now-.03)continue;
      const close=near(m), low=own(ctx.createBiquadFilter()),shelf=own(ctx.createBiquadFilter());
      low.type="lowpass";low.frequency.value=1150+6100*close**1.45;low.Q.value=.62;
      shelf.type="lowshelf";shelf.frequency.value=155;shelf.gain.value=-2.4+5.7*close;
      const level=own(ctx.createGain());level.gain.value=stepGain(m);
      low.connect(shelf).connect(level);
      if(ctx.createStereoPanner){
        const pos=own(ctx.createStereoPanner());pos.pan.value=Math.max(-.64,Math.min(.64,2.1*m.x/m.y));
        level.connect(pos).connect(bus);
      }else level.connect(bus);
      const send=own(ctx.createGain());send.gain.value=m.outside ? .055 : .17+.13*close;
      level.connect(send).connect(room);
      source(buffers.step,m.at,m.at+buffers.step.duration,low,false);
    }
    return {
      release(seconds){
        const n=ctx.currentTime;bus.gain.cancelScheduledValues(n);
        bus.gain.setValueAtTime(bus.gain.value,n);bus.gain.linearRampToValueAtTime(0,n+seconds);
        for(const {voice,when} of sources)voice.stop(when>n?n:n+seconds+.01);
      },
      dispose(){for(const {voice} of sources)voice.disconnect();for(const n of nodes)n.disconnect();}
    };
  }

  function create(sound){
    let samples,pending,graph,master,origin=null,epoch=0;
    let mediaOnly=location.protocol==="file:" || !(window.AudioContext || window.webkitAudioContext);
    let media,prime,mediaStarted=false,playDenied=false;
    // The file preview and HTML-audio-only browsers play the same spatial mix,
    // rendered ahead of time with schedule(). The weather has its own player.
    function mediaPlayer(){
      if(!media){
        media=new Audio(new URL("bt-encounter.flac",base));
        media.preload="auto";
        media.load();
      }
      return media;
    }
    function primeMedia(){
      if(!mediaOnly || prime || origin!==null)return;
      const el=mediaPlayer();el.muted=true;el.volume=0;
      prime=el.play().then(()=>{
        if(!mediaStarted){el.pause();el.currentTime=0;}
        el.muted=sound.muted;
      }).catch(()=>{prime=null;});
    }
    document.getElementById("weather-toggle")?.addEventListener("click",primeMedia);
    function bufferMedia(){
      const el=mediaPlayer();
      if(el.readyState>=el.HAVE_FUTURE_DATA)return;
      return new Promise((resolve,reject)=>{
        function done(e){
          el.removeEventListener("canplay",done);el.removeEventListener("error",done);
          if(e.type==="error")reject(Error("BT audio could not load"));else resolve();
        }
        el.addEventListener("canplay",done);el.addEventListener("error",done);
        if(el.error)el.load();
      });
    }
    async function prepare(){
      if(mediaOnly)return bufferMedia();
      try{
        await load();
        const ctx=sound.context;
        if(ctx && !samples){
          if(!pending)pending=decode(ctx).then(result=>samples=result).catch(e=>{pending=null;throw e;});
          await pending;
        }
      }catch{mediaOnly=true;return bufferMedia();}
    }
    async function attach(){
      if(mediaOnly)return;
      const id=epoch;await prepare().catch(()=>{});
      if(id!==epoch||origin===null||mediaOnly||graph||sound.muted||document.hidden)return;
      const ctx=sound.context;
      if(ctx && ctx.state==="suspended")await ctx.resume().catch(()=>{});
      if(id!==epoch||origin===null||graph||sound.muted||document.hidden)return;
      if(!ctx||!samples||ctx.state!=="running"){mediaOnly=true;mediaPlayer();return;}
      if(!master){master=ctx.createGain();master.connect(ctx.destination);}
      const stamp=ctx.getOutputTimestamp?.();
      const start=stamp?.contextTime>0 ? stamp.contextTime+(origin-stamp.performanceTime)/1000 :
        ctx.currentTime+(origin-performance.now())/1000;
      graph=schedule(ctx,master,samples,start);
    }
    function sync(){
      if(master)master.gain.setTargetAtTime(sound.muted?0:1,master.context.currentTime,.012);
      if(media)media.muted=sound.muted;
      if(!sound.muted && origin!==null){
        if(mediaOnly && media?.paused)mediaStarted=false;
        if(!mediaOnly && !graph)queueMicrotask(attach);
      }
    }
    function time(t){
      if(!mediaOnly || origin===null)return t;
      const el=mediaPlayer();
      if(el.error)return t;
      if(!mediaStarted){
        if(performance.now()<origin || el.readyState<el.HAVE_FUTURE_DATA)return 0;
        if(t>=el.duration)return t;
        const id=epoch;
        mediaStarted=true;playDenied=false;
        el.currentTime=t;el.volume=1;el.muted=sound.muted;
        el.play().catch(()=>{if(id===epoch)playDenied=true;});
      }
      // Drive the marks from the actual media clock, including output startup
      // latency and buffering. If playback was denied the visual still finishes.
      if(playDenied)return t;
      return el.ended ? window.GrayridgeBTField.duration : el.currentTime;
    }
    function end(seconds){
      const id=++epoch;origin=null;mediaStarted=false;
      const old=graph;graph=null;
      if(old){old.release(seconds);setTimeout(old.dispose,seconds*1000+90);}
      if(media && !media.paused){
        const start=performance.now(),level=media.volume;
        function release(){
          if(id!==epoch)return;
          const t=seconds?Math.min(1,(performance.now()-start)/(seconds*1000)):1;
          media.volume=level*(1-t);
          if(t<1)setTimeout(release,16);else media.pause();
        }
        release();
      }
    }
    window.addEventListener("ridge:soundchange",sync);
    return {prepare,time,end,start(at){++epoch;origin=at;mediaStarted=false;attach();}};
  }
  window.GrayridgeBTAudio={create,decode,schedule};
})();
