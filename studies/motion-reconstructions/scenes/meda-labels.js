// Local coordinates in the 1304 × 600 study plane. Frame numbers follow the
// recording's presentation sequence. The dots, number labels, focus field
// and coordinate receipt have separate visibility tracks.
(() => {
  const scenes = window.CopyScenes ||= {};
  const locations = [[383,202],[309,274],[353,289],[464,353],[408,417]];
  // 0 is absent, 1 is a locator, 2 is a locator with its -200- reading.
  const entries = {
    129:[0,2,0,2,0], 130:[0,0,2,0,0], 131:[2,1,0,1,2],
    132:[1,1,2,1,1], 133:[2,2,1,2,2], 134:[1,2,2,2,1]
  };
  const offsets = {
    129:[[0,0],[8,0],[0,0],[2,0],[0,0]],
    130:[[0,0],[0,0],[5,0],[0,0],[0,0]],
    131:[[12,0],[1,0],[0,0],[0,0],[13,-2]],
    132:[[2,0],[0,0],[0,0],[0,0],[3,-1]],
    133:[[1,0],[0,0],[0,0],[0,0],[1,0]]
  };
  const panel = [614,335.4];
  const path = (ctx,x,y,x2,y2,width,ink) => {
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);
    ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke();
  };
  function text(ctx,word,x,y,size,width,color,weight=600) {
    ctx.save();ctx.translate(x,y);
    ctx.font=weight+' '+size+'px "Bahnschrift", Arial, sans-serif';
    ctx.scale(width/ctx.measureText(word).width,1);
    ctx.fillStyle=color;ctx.fillText(word,0,0);ctx.restore();
  }
  function sweep(ctx,x1,y1,x2,y2) {
    ctx.save();ctx.shadowColor='#12c5bb';ctx.shadowBlur=4.2;
    path(ctx,x1,y1,x2,y2,4,'rgba(23,222,202,.86)');ctx.restore();
  }
  function locator(ctx,x,y,state,i) {
    if(!state)return;
    ctx.save();ctx.translate(x,y);
    ctx.transform(1,-.025-i*.013,-.01,1,0,0);
    const trail=ctx.createLinearGradient(-25,0,-6,0);
    trail.addColorStop(0,'rgba(0,175,158,0)');trail.addColorStop(.62,'rgba(18,177,162,.19)');
    trail.addColorStop(1,'rgba(15,219,191,.50)');
    ctx.fillStyle=trail;ctx.fillRect(-25,-1.8,19,4.2);
    ctx.shadowColor='#12cebd';ctx.shadowBlur=3.0;
    ctx.fillStyle='rgba(28,230,201,.76)';ctx.fillRect(-13,-1.6,7.5,4.1);
    if(state===2){
      ctx.shadowColor='rgba(208,239,250,.87)';ctx.shadowBlur=7.2;
      text(ctx,'-200-',-11,2.9,8.9,21,'rgba(212,227,234,.94)',520);
    }
    ctx.restore();
  }
  function readings(ctx,f) {
    if(f===127){sweep(ctx,363.5,269.5,425.4,266);sweep(ctx,482.6,351.8,538.5,347.8);return;}
    if(f===128){sweep(ctx,463,201,521.6,200.4);sweep(ctx,490.2,409.2,563.8,404);return;}
    if(f<129)return;
    locations.forEach(([x,y],i)=>{
      const [dx,dy]=offsets[f]?.[i]||[0,0];
      locator(ctx,x+dx,y+dy,entries[f]?.[i]??2,i);
    });
  }
  function focus(ctx,f) {
    if(f<151||f===152)return;
    ctx.save();ctx.translate(...panel);
    ctx.transform(1,.024,-.002,1,0,0);
    const geneva=f>=179;
    const width=f<=179?166.6:f===180?157:f===181?167:f===182?148:133.5;
    if(f>=153&&f!==154){
      ctx.save();ctx.globalAlpha*=f===155?.23:f===156?.60:1;
      const fill=ctx.createLinearGradient(0,0,width,40);
      fill.addColorStop(0,'rgba(15,141,149,.34)');fill.addColorStop(1,'rgba(19,116,128,.38)');
      ctx.shadowColor='rgba(18,167,186,.55)';ctx.shadowBlur=6;
      ctx.fillStyle=fill;ctx.fillRect(0,0,width,41.2);
      ctx.shadowBlur=2.3;ctx.lineWidth=.75;ctx.strokeStyle='rgba(49,166,188,.73)';ctx.strokeRect(0,0,width,41.2);
      ctx.restore();
    }
    const cityVisible=(f===153||f>=156&&f<=175||geneva);
    if(f===175||f>=179&&f<=181){
      const bandWidth=f===175?99:f===179?90:61;
      ctx.save();ctx.shadowColor='#00d8cf';ctx.shadowBlur=5;
      ctx.fillStyle='rgba(16,211,204,.82)';ctx.fillRect(73,11,bandWidth,14);ctx.restore();
    }
    if(f!==154){
      ctx.save();ctx.shadowColor='rgba(209,251,249,.86)';ctx.shadowBlur=7.2;
      text(ctx,'[200] FOCUS =',5.3,20.5,11.3,66.8,'#dfefeb',510);
      if(cityVisible)text(ctx,geneva?'[GENEVA]':'[SWITZERLAND]',78.2,20.5,11.3,geneva?49.2:81.3,'#e0eeee',510);
      ctx.restore();
    }
    const view=f===154||f>=158;
    if(view){
      ctx.save();ctx.shadowColor='rgba(227,250,251,.73)';ctx.shadowBlur=4.6;
      text(ctx,'VIEW_COORDS ->',44,32.1,7.2,57.3,'#dce9e6',510);ctx.restore();
    }
    const coords=(f===156||f===158||f>=161&&f<=177||f===180||f>=182);
    if(coords){
      const value=geneva?'(46.214, 6.154)':'(46.223, 6.085)';
      const extent=f===156?55:f===158?79:68.3;
      ctx.save();ctx.globalAlpha*=[162,163].includes(f)?.93:f===164||f===195?.75:1;
      ctx.shadowColor='rgba(249,246,255,.89)';ctx.shadowBlur=18;
      ctx.fillStyle='#f4f5f0';ctx.fillRect(104.6,24.6,extent,10.5);ctx.shadowBlur=0;
      text(ctx,value,106.5,32.4,7.6,53,'#969fa3',495);
      ctx.restore();
    }
    ctx.restore();
  }
  scenes.medaLabels = (ctx,frameNumber) => {
    ctx.save(); readings(ctx,frameNumber);focus(ctx,frameNumber);ctx.restore();
  };
})();
