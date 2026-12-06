// The recorded route is the only shape that changes coordinate systems.
// Geometry is seekable; the standalone print and the complete Studio timeline use this same script.
(() => {
  const root = document.querySelector('[data-composition-id]');
  const at = Number(root.dataset.ending), total = Number(root.dataset.duration);
  const el = id => document.getElementById(id);
  const svgNS = 'http://www.w3.org/2000/svg';
  const S = window.southSurvey, points = S.vertices;
  const mix = (a,b,t) => a+(b-a)*t;
  const unit = x => Math.min(1,Math.max(0,x));
  const ease = (start,end,t) => {
    const x=unit((t-start)/(end-start));
    return x*x*(3-2*x);
  };
  const drawEase = gsap.parseEase('power2.inOut');
  const alpha = (node,value) => node.style.opacity=String(unit(value));
  const node = (tag,attrs,parent) => {
    const e=document.createElementNS(svgNS,tag);
    Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));
    parent.appendChild(e);return e;
  };
  const plan=el('plan-line'), tip=el('destination'), tipLabel=el('tip-label');
  const photo=el('photo'), print=el('terrain'), face=el('stone-cut'), fibre=el('fibres');
  const word=el('word'), align=el('align'), datum=el('section-datum');
  // Draw broad geometric capitals with nearly constant pen width. Each letter
  // has its own distance clock, including separate crossbars and the R's leg.
  const glyphs={
    D:[62,['M5 61.2 V2.8 H29 C45.4 2.8 57 15.1 57 31.8 C57 49.1 45.4 61.2 29 61.2 Z']],
    E:[52,['M49 2.8 H5 V61.2 H49.5','M5 31 H32']],
    A:[62,['M2.9 63.1 L29.6 2.8 H32.2 L59 63.1','M13.5 39.6 H48.4']],
    T:[56,['M.5 2.8 H55.5','M28 2.8 V64']],
    H:[59,['M53.8 0 V64','M53.8 31 H5.2','M5.2 0 V64']],
    S:[54,['M49.7 9.3 C44 4.5 36.3 1.8 27 1.8 C13.7 1.8 4.7 7.7 4.7 17.2 C4.7 27.2 12.9 29.6 26.2 31.7 C40 33.8 49.4 37.5 49.4 47.6 C49.4 57.2 40.8 62.2 27.6 62.2 C17.9 62.2 9.2 59.1 2.8 53.3']],
    R:[57,['M5 64 V2.8 H31.2 C43.1 2.8 50.6 9.4 50.6 19.8 C50.6 30.2 43.2 36.5 31.2 36.5 H5','M30.5 36.5 L53.4 62.7']],
    N:[60,['M5 64 V2.8 H6 L53.7 61.2 H55 V0']],
    I:[9,['M4.5 0 V64']],
    G:[62,['M56.8 12.2 C49.5 5 42.7 1.8 31.8 1.8 C15.7 1.8 4.1 14.3 4.1 31.9 C4.1 49.4 16.1 62.2 32.2 62.2 C43.1 62.2 50.4 58.8 56.5 51.1 V34.3 H33.6']]
  };
  const title=word.getAttribute('aria-label'), wordY=357, letterScale=.88, letters=[];
  const kerning={AT:-4,EA:1,RA:-3,ST:-2,DI:1,IN:-1};
  let width=0, previous='';
  for(const ch of title){
    if(ch===' '){previous=' '; continue;}
    if(previous===' ') width+=56;
    else if(previous) width+=18+(kerning[previous+ch]||0);
    letters.push({ch,x:width});
    width+=glyphs[ch][0]*letterScale; previous=ch;
  }
  for(const letter of letters){
    letter.x+=(1280-width)/2;
    const group=node('g',{'data-glyph':letter.ch,
      transform:'translate('+letter.x+' '+wordY+') scale('+letterScale+')'},word);
    letter.segments=glyphs[letter.ch][1].map(d=>{
      const element=node('path',{d,pathLength:1,'stroke-dasharray':'1 1','stroke-dashoffset':1},group);
      return {element,length:element.getTotalLength()};
    });
    letter.length=letter.segments.reduce((sum,seg)=>sum+seg.length,0);
  }
  const cuts=[{letter:1,stem:5,end:.1},{letter:4,stem:53.8,end:0},
    {letter:8,stem:30.9,end:0},{letter:11,stem:4.5,end:0}];
  function profileY(x){
    const u=(x-169)/943;
    const j=points.findIndex(p=>p[0]>=u);
    if(j<=0)return points[Math.max(0,j)][3];
    const a=points[j-1],b=points[j];
    return mix(a[3],b[3],(u-a[0])/(b[0]-a[0]));
  }
  const strands=cuts.map(({letter,stem,end},i)=>{
    const startX=letters[letter].x+stem*letterScale,top=profileY(startX),bottom=wordY+end*letterScale;
    const offset=[-1.5,.9,-1.7,.8][i];
    const path='M'+startX+' '+top+' C'+(startX+offset)+' '+(top+29)+' '+(startX-offset*.4)+' '+(bottom-27)+' '+startX+' '+bottom;
    return node('path',{d:path,pathLength:'1','stroke-dasharray':'1 1','stroke-dashoffset':'1','stroke-width':[.9,1.12,.83,1.13][i]},fibre);
  });
  // Two fine tapers extend below the title baseline.
  const tails=[{letter:3,stem:28,drop:38,sway:-1},{letter:11,stem:4.5,drop:53,sway:1.3}].map(({letter,stem,drop,sway})=>{
    const x=letters[letter].x+stem*letterScale, y=wordY+64*letterScale-.5;
    const anchor=node('g',{transform:'translate('+x+' '+y+')'},el('lower-strands'));
    const threads=node('g',{},anchor);
    node('path',{d:'M-1.85 0 C-.65 5 -.52 13 -.28 '+drop+' H.29 C.53 14 .67 5 1.85 0 Z'},threads);
    node('path',{fill:'none',stroke:'#afbfbe','stroke-width':.54,
      d:'M.8 0 C'+(2.9*sway)+' 9 '+(2.1*sway)+' 17 '+(.62*sway)+' '+(drop-5)},threads);
    return threads;
  });
  const stops=S.stops.map((u,i)=>{const p=points.reduce((a,b)=>Math.abs(a[0]-u)<Math.abs(b[0]-u)?a:b);
    return {p,node:node('path',{d:'M0 -3.3 L3.3 0 0 3.3 -3.3 0Z',fill:i===6?'#dfb67b':'#9bb3bf'},el('stops'))};});
  const border=el('edge'),tipArc=el('tip-arc'),tipStroke=el('tip-cross'),tipMeta=el('tip-meta');
  function paint(abs){
    const t=Math.max(0,abs-at);
    const developing=ease(.07,1.09,t);
    const radius=mix(0,185,developing);
    print.style.maskImage='radial-gradient(ellipse '+radius.toFixed(2)+'% '+(radius*.78).toFixed(2)+'% at 55% 75%,#000 67%,transparent 100%)';
    alpha(photo,1-ease(.10,1.18,t));
    alpha(print,1-ease(1.43,2.55,t));
    let from=S.stops[2]*(1-ease(1.92,3.20,t));
    const m=ease(1.45,3.48,t);
    const coords=points.map(([u,px,py,ey])=>{
      const lag=.36*u*u;
      const a=ease(1.44+lag,3.16+lag,t);
      return [mix(px,169+u*943,a),mix(py,ey,a)];
    });
    let first=points.findIndex(v=>v[0]>=from-.000005);if(first<0)first=points.length-1;
    let path='';
    if(first>0&&points[first][0]>from){
      const a=points[first-1],b=points[first],k=(from-a[0])/(b[0]-a[0]);
      path='M'+mix(coords[first-1][0],coords[first][0],k).toFixed(2)+' '+mix(coords[first-1][1],coords[first][1],k).toFixed(2);
    }
    for(let i=first;i<coords.length;i++)path+=(path?'L':'M')+coords[i][0].toFixed(2)+' '+coords[i][1].toFixed(2);
    plan.setAttribute('d',path);
    plan.setAttribute('stroke-width',(mix(1.62,1.06,m)+.4*ease(3.42,3.53,t)*(1-ease(3.53,3.7,t))).toFixed(2));
    alpha(plan,(.77+.23*ease(.43,1.16,t))*(1-.48*ease(5.15,6.56,t)));
    const [ex,ey]=coords.at(-1);
    tip.setAttribute('transform','translate('+ex.toFixed(2)+' '+ey.toFixed(2)+')');
    const ringStyle=ease(.07,.69,t)*(1-ease(3.62,4.34,t));
    tipArc.setAttribute('transform','rotate('+mix(-116,-36,ease(.06,.92,t)).toFixed(2)+')');
    tipArc.setAttribute('stroke-dashoffset',String(1-ringStyle));
    alpha(tipArc,ringStyle*.86);alpha(tipStroke,ringStyle*.70);
    alpha(tip,.90-.45*ease(5.18,6.42,t));
    tipLabel.setAttribute('transform','translate('+(ex+18).toFixed(2)+' '+(ey-6).toFixed(2)+')');
    alpha(tipLabel,ease(.18,.70,t)*(1-ease(4.01,4.48,t)));
    alpha(tipMeta,ease(2.94,3.52,t));
    for(let i=0;i<stops.length;i++){
      const stop=stops[i],u=stop.p[0];
      const j=points.indexOf(stop.p),[px,py]=coords[j];
      stop.node.setAttribute('transform','translate('+px.toFixed(2)+' '+py.toFixed(2)+')');
      const inView = u+.00002>=from ? .74 : 0;
      alpha(stop.node,i===6 ? 0 : inView*(.45+.55*ease(.19,1.05,t))*(1-ease(3.8,4.53,t)));
    }
    alpha(datum,ease(2.90,3.51,t)*(1-ease(4,4.58,t)));
    alpha(face,ease(2.91,3.73,t)*(1-.74*ease(4.72,6.42,t)));
    strands.forEach((n,i)=>{
      const f=drawEase(unit((t-3.48-[.10,0,.19,.06][i])/.94));
      n.setAttribute('stroke-dashoffset',(1-f).toFixed(5));
      alpha(n,f*(1-.32*ease(5.35,6.4,t)));
    });
    const inking=drawEase(unit((t-4.335)/1.72));
    for(const letter of letters){
      let distance=inking*letter.length;
      for(const segment of letter.segments){
        const fraction=unit(distance/segment.length);
        segment.element.setAttribute('stroke-dasharray',fraction>=.999999?'none':'1 1');
        segment.element.setAttribute('stroke-dashoffset',(1-fraction).toFixed(6));
        distance-=segment.length;
      }
    }
    tails.forEach((path,i)=>{
      const amount=ease(5.89+i*.09,6.56+i*.12,t);
      path.setAttribute('transform','scale(1 '+Math.max(.00001,amount).toFixed(5)+')');
      alpha(path,amount*.87);
    });
    alpha(word,inking>.00003?1:0);
    alpha(align,ease(5.72,6.66,t));
    alpha(border,ease(total-at-.83,total-at-.065,t));
  }
  paint(0);
  const cursor={t:0},timeline=gsap.timeline({paused:true});
  timeline.to(cursor,{t:total,duration:total,ease:'none',onUpdate:()=>paint(cursor.t)},0);
  window.__timelines=window.__timelines||{};
  window.__timelines[root.dataset.compositionId]=timeline;
})();
