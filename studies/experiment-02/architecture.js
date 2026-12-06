// Section through an old metro shed. X follows the rails; positive Z is the open cut.
window.buildUpperStation = function buildUpperStation(g) {
  "use strict";
  const dark = "#243537", iron = "#3c5756", patina = "#60857e";
  const silver = "#b0c9b8", pale = "#e1debd", lamp = "#ffd58c", oxide = "#be6746";
  const material=name=>g.material?.(name);
  const mix = (a, b, t) => a + (b - a) * t;
  const point = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
  const quad = (a, b, c, d, color, edge) => g.face([a, b, c, d], color, edge);
  function rail(a, b, height = .88, spacing = 2.4, metal = patina) {
    const count = Math.max(1, Math.ceil(Math.hypot(...a.map((v, i) => b[i] - v)) / spacing));
    const above = (p, h) => [p[0], p[1] + h, p[2]];
    g.line([above(a, height), above(b, height)], metal, 1);
    g.line([above(a, height * .55), above(b, height * .55)], iron, .68);
    for (let n = 0; n <= count; n++) {
      const p = point(a, b, n / count);
      g.line([p, above(p, height)], metal, .83);
    }
  }

  g.group("hall");
  const deck = 6.95;
  // A crossing with clipped corners leaves both track beds visible. Only the bearing
  // stringers are continuous; the parapets stop at landings and at the stair throat.
  function landing(x1, x2, z1, z2, h, color) {
    const notch = Math.min(.75, (x2 - x1) / 5, (z2 - z1) / 5);
    const outline = [[x1+notch,h,z1],[x2-notch,h,z1],[x2,h,z1+notch],
      [x2,h,z2-notch],[x2-notch,h,z2],[x1+notch,h,z2],[x1,h,z2-notch],[x1,h,z1+notch]];
    g.face(outline, color);
    outline.forEach((a,i) => {
      const b = outline[(i+1)%outline.length];
      quad(a,b,[b[0],h-.32,b[2]],[a[0],h-.32,a[2]],iron);
    });
    g.line([...outline,outline[0]],patina,.92);
  }
  landing(2.4,6.6,-13.0,9.35,deck,"#49615d");
  landing(1.1,7.3,7.2,10.3,deck,"#536158");
  for (const x of [2.67,6.38]) {
    g.beam([x,deck-.51,-12.0],[x,deck-.51,9.2],.25,.5,dark);
    g.line([[x,deck-.74,-12],[x,deck-.74,9.2]],silver,.8);
  }
  for (const z of [-10.45,9.08]) {
    for (const x of [2.95,6.1]) {
      g.box([x,3.25,z],[.30,6.32,.38],iron);
      g.box([x,.56,z],[.75,1.12,.73],dark,patina);
      g.beam([x,5.1,z],[x,deck-.54,z+(z<0?1.2:-1.2)],.18,.20,patina);
    }
  }
  rail([6.51,deck,-12.5],[6.51,deck,8.83]);
  rail([2.46,deck,-12.5],[2.46,deck,-1.84]);
  rail([2.46,deck,1.66],[2.46,deck,8.85]);
  rail([1.78,deck,10.22],[6.57,deck,10.22],.86,1.6);
  // A handrail broken by a deliberate landing gap, with 28 real risers down to the island.
  const foot=-9.8, head=2.62, stairBottom=1.12, stairTop=deck, left=-1.58, right=1.44, steps=28;
  const rise=stairTop-stairBottom;
  for (let i=0;i<steps;i++) {
    const x0=mix(foot,head,i/steps), x1=mix(foot,head,(i+1)/steps);
    const y0=stairBottom+rise*i/steps, y1=stairBottom+rise*(i+1)/steps;
    quad([x0,y1,left],[x0,y1,right],[x1,y1,right],[x1,y1,left],"#687571");
    quad([x0,y0,left],[x0,y0,right],[x0,y1,right],[x0,y1,left],dark);
    g.line([[x0,y1,left+.07],[x0,y1,right-.07]],i%5===0?pale:"#94a99a",.82);
  }
  for (const z of [left-.09,right+.09]) {
    const topA=[foot-.17,stairBottom+.63,z], topB=[head-.13,deck+.66,z];
    const lowA=[foot-.17,stairBottom-.13,z], lowB=[head-.13,deck-.13,z];
    quad(topA,topB,lowB,lowA, z>0?"#3b5959":"#293e3f",patina);
    const cap=z>0?"#d2b177":silver;
    g.line([[foot-.99,stairBottom+.78,z],[foot-.30,stairBottom+.84,z],
      [head-.19,deck+.81,z],[head+.64,deck+.85,z]],cap,1.35);
    g.line([lowA,lowB],"#74a09a",.80);
    for (const t of [.2,.4,.6,.8]) g.line([point(lowA,lowB,t),point(topA,topB,t)],iron);
  }
  g.line([[foot-.1,stairBottom+.04,.13],[head-.15,deck+.05,.13]],oxide,.95);

  // Rear circulation spine and a few deliberately retained tiled bays.
  landing(-24,25.7,-12.85,-10.45,deck,"#384b48");
  rail([-23.7,deck,-10.5],[2.2,deck,-10.5],.79,3.7);
  rail([7.0,deck,-10.5],[24.7,deck,-10.5],.79,3.7);
  for (const x of [-20.8,-13.2,-5.6,9.6,17.2,24.8]) {
    g.box([x,3.31,-11.65],[.35,6.4,.58],iron);
    g.beam([x,5.0,-11.66],[x+1.35,6.55,-11.66],.21,.19,patina);
    g.line([[x-.17,.48,-11.34],[x-.17,6.48,-11.34]],patina,.78);
  }
  material("masonry");
  for (const [x1,x2] of [[-23.1,-13.7],[-4.6,.5],[14.7,23.4]]) {
    const z=-12.80, top=5.35;
    quad([x1,.48,z],[x2,.48,z],[x2,top,z],[x1,top,z],"#304344");
    for(let i=0;i<7;i++) {
      const y=.68+i*.66;
      g.line([[x1,y,z+.035],[x2,y,z+.035]],i===4?patina:"#485a59",.63);
      for(let xx=x1+.8+(i%2)*.72;xx<x2;xx+=1.44)
        g.line([[xx,y,z+.036],[xx,Math.min(top,y+.64),z+.036]],"#50615a",.47);
    }
  }
  // Lit enamel sign seen between two columns, tilted only by the world camera.
  const signZ=-9.97;
  material("enamel");
  g.box([-9.25,4.10,signZ],[7.5,1.23,.18],"#424d40");
  g.line([[-12.85,4.66,signZ+.11],[-5.64,4.66,signZ+.11]],lamp,1);
  g.face([[-12.83,3.67,signZ+.11],[-12.18,4.10,signZ+.11],[-12.83,4.51,signZ+.11]],oxide);
  g.label([-8.9,4.05,signZ+.13],"沉 湾",{size:10,color:"#f3d498",align:"center"});
  material("auto");

  // A real dial sits proud of the gallery on a crooked bracket. Its unlit cut at the
  // bottom and the sweep of the minute hand survive at a small projected size.
  const clockX=-18.4, clockY=6.02, clockZ=-8.86;
  g.beam([clockX,7.75,-10.64],[clockX,7.75,clockZ],.13,.13,iron);
  g.beam([clockX,7.75,clockZ],[clockX,6.88,clockZ],.10,.11,patina);
  const dial=(r,a,d=0)=>[clockX+r*Math.sin(a),clockY+r*Math.cos(a),clockZ+d];
  const disc=Array.from({length:29},(_,i)=>dial(.96,i*Math.PI/14));
  g.face(disc,dark);
  g.line(disc,patina,.86);
  g.line(Array.from({length:24},(_,i)=>dial(.80,-2.82+i*5.19/23,.05)),pale,1.02);
  for(let i=0;i<12;i++)g.line([dial(i%3===0?.53:.64,i*Math.PI/6,.07),dial(.70,i*Math.PI/6,.07)],silver,.7);
  g.line([dial(.52,4.87,.08),dial(0,0,.08),dial(.67,.69,.08)],lamp,1.24);

  // East line marker: steel hangers and a folded, stove-enamel panel. The route
  // numerals have physical counters; they are still readable from across a bay.
  const board=(u,v,d=0)=>[23.53+u,4.03+v,-9.27+.15*u+d];
  const shape=(uv,c,d=0)=>g.face(uv.map(([u,v])=>board(u,v,d)),c);
  const trace=(uv,c,d,width)=>g.line(uv.map(([u,v])=>board(u,v,d)),c,width);
  const plate=[[0,.20],[.22,0],[5.86,0],[6.29,.41],[6.29,2.42],[6.09,2.62],[.30,2.62],[0,2.35]];
  material("steel");
  for(const u of [.80,4.90]) {
    const back=[23.53+u,6.72,-10.63];
    g.beam(back,board(u,2.90,-.17),.17,.17,iron);
    g.beam(board(u,2.90,-.17),board(u,1.96,-.17),.17,.17,"#65716a");
    g.beam([back[0],6.23,back[2]],board(u,2.57,-.17),.11,.15,iron);
  }
  material("enamel");
  shape(plate,"#1b302f",-.15);
  for(let j=0;j<plate.length;j++){
    const a=plate[j],b=plate[(j+1)%plate.length];
    quad(board(...a,-.15),board(...b,-.15),board(...b,.10),board(...a,.10),j<3?"#c77645":"#53615a");
  }
  shape(plate,"#243431",.10);
  shape([[3.84,.08],[5.80,.08],[6.15,.44],[6.15,2.38],[3.84,2.38]],"#b05735",.112);
  trace([[.13,2.20],[.35,2.46],[3.48,2.46]],"#bd8054",.13,.82);
  // Faceted digits, made from strips so the hollow of the zero remains dark.
  material("lamp");
  const outer=[[.42,.53],[.72,.32],[1.68,.32],[1.98,.57],[1.98,2.08],[1.72,2.29],[.74,2.29],[.42,2.02]];
  const hole=[[.74,.68],[.85,.58],[1.53,.58],[1.66,.68],[1.66,1.94],[1.54,2.04],[.88,2.04],[.74,1.91]];
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    shape([outer[i],outer[j],hole[j],hole[i]],"#ffd39b",.14);
  }
  shape([[2.13,1.15],[2.99,2.28],[3.34,2.28],[2.47,1.15]],"#f9c486",.14);
  shape([[2.13,.92],[3.58,.92],[3.58,1.15],[2.13,1.15]],"#f9c486",.14);
  shape([[3.08,.32],[3.39,.32],[3.39,2.27],[3.08,2.27]],"#f9c486",.145);
  shape([[4.16,.67],[4.81,.67],[4.67,.97],[4.16,.97]],"#ffdaa2",.14);
  shape([[4.81,.67],[5.61,1.58],[5.43,1.74],[4.67,.97]],"#ffdaa2",.14);
  shape([[4.99,1.89],[5.85,1.93],[5.74,1.04]],"#ffdaa2",.143);
  trace([[3.85,.10],[5.78,.10],[6.16,.46]],"#ff934b",.15,1.3);
  material("steel");
  for(const [u,v] of [[.21,.29],[.29,2.29],[3.63,.26],[5.96,2.23]])g.dot(board(u,v,.16),"#afaaa0",1.1);
  material("auto");

  // The east exit is climbed across the rear gallery. The pitched light collector above
  // this stair gives the long barrel a second, much smaller angular silhouette.
  const exitX=19.35,zIn=-12.45,zOut=-20.35,upper=11.18,exitW=3.24;
  for(let i=0;i<18;i++) {
    const a=i/18,b=(i+1)/18,z0=mix(zIn,zOut,a),z1=mix(zIn,zOut,b),y=mix(deck,upper,b);
    quad([exitX,y,z0],[exitX+exitW,y,z0],[exitX+exitW,y,z1],[exitX,y,z1],"#697367");
    g.line([[exitX+.05,y,z0],[exitX+exitW-.05,y,z0]],"#abb2a0",.72);
  }
  rail([exitX,deck,zIn],[exitX,upper,zOut],.93,1.6);
  rail([exitX+exitW,deck,zIn],[exitX+exitW,upper,zOut],.93,1.6,silver);
  for(const x of [exitX+.19,exitX+exitW-.19]){
    g.beam([x,deck-.27,zIn],[x,upper-.27,zOut],.23,.35,iron);
    g.beam([x,deck-.34,zIn],[x,deck-.34,zIn-1.73],.18,.21,iron);
  }
  landing(18.8,23.18,-23.35,zOut,upper,iron);
  const porch=(z)=>[[18.68,upper,z],[18.68,13.25,z],[19.7,14.35,z],
                       [22.0,14.52,z],[23.24,13.49,z],[23.24,upper,z]];
  for(const z of [-20.46,-21.78,-23.25]) {
    const a=porch(z); for(let i=1;i<a.length;i++)g.beam(a[i-1],a[i],.11,.13,patina);
  }
  const f=porch(-20.45),b=porch(-23.25);
  for(const i of [1,2,3]) {
    quad(f[i],f[i+1],b[i+1],b[i],i===2?"#53645b":"#3b514f",patina);
  }
  g.line([f[1],f[2],f[3],f[4]],lamp,1.30);
  g.box([21.02,13.31,-20.16],[2.05,.34,.13],oxide);
  g.line([[20.37,13.31,-20.06],[21.45,13.31,-20.06]],pale,1.25);
  g.line([[21.20,13.43,-20.05],[21.48,13.31,-20.05],[21.20,13.19,-20.05]],pale,1);

  g.group("vault");
  const zMid=-.68,zRadius=10.04,spring=4.22,crown=9.13;
  // Each rolled rib has two curved flanges joined by an open zigzag web.
  const arch=(x,angle,inset=0)=>[x,spring+(crown-inset)*Math.sin(angle),
    zMid-(zRadius-inset)*Math.cos(angle)];
  function rib(x,stop,weight) {
    const span=Math.ceil(stop/.115),outer=[],inner=[];
    for(let n=0;n<=span;n++) {
      const a=stop*n/span;
      outer.push(arch(x,a));inner.push(arch(x,a,.56));
    }
    for(let n=0;n<span;n++) {
      const a=outer[n],b=outer[n+1],c=inner[n+1],d=inner[n];
      const side=(p,s)=>[p[0]+s*weight,p[1],p[2]];
      quad(side(a,-.5),side(b,-.5),side(b,.5),side(a,.5),patina);
      quad(side(d,-.5),side(c,-.5),side(c,.5),side(d,.5),iron);
      if (n%3===0 || n===span-1) quad(side(a,-.47),side(d,-.47),side(c,-.47),side(b,-.47),"#4c6560");
      else g.line([n%2?side(a,-.45):side(d,-.45),n%2?side(c,-.45):side(b,-.45)],patina,.92);
    }
    g.line(outer.map(p=>[p[0]-weight*.50,p[1],p[2]]),silver,1.07);
    g.line(inner.map(p=>[p[0]-weight*.46,p[1],p[2]]),"#73928b",.87);
    for(let k=2;k<span;k+=3)g.dot([outer[k][0]-weight*.54,outer[k][1],outer[k][2]],pale,1.08);
    // Foundry shoe at the rear spring; the full eastern rib is anchored on both sides.
    const foot=(z)=>{
      g.box([x,spring*.5,z],[weight*.79,spring,.53],iron);
      g.box([x,.44,z],[weight*1.85,.87,1.19],dark,patina);
      g.box([x,spring-.17,z],[weight*1.58,.30,.83],patina);
      g.line([[x-weight*.42,.83,z+.23],[x-weight*.42,spring,z+.23]],silver,.83);
    };
    foot(zMid-zRadius);
    if(stop>Math.PI-.001)foot(zMid+zRadius);
  }
  const ribs=[[-22.2,.75,.34],[-13.3,.98,.43],[-4.4,1.36,.47],[4.5,1.70,.52],
               [13.4,2.01,.56],[22.3,2.55,.58],[31.2,Math.PI,.77]];
  ribs.forEach(([x,end,gauge])=>rib(x,end,gauge));
  // Short runs of purlin join unequal surviving bays. The missing purlins across
  // the centre allow the camera to see the steps through the hollow of the arcade.
  for(let i=1;i<ribs.length;i++){
    const [a,limit]=ribs[i-1],[b]=ribs[i];
    for(const t of [.22,.62,1.03,1.46,1.83,2.22]) {
      if(t>limit-.045 || (i===4&&t>.66))continue;
      g.beam(arch(a,t,.27),arch(b,t,.27),.10,.12,iron);
      if(t<.7)g.line([arch(a,t,.20),arch(b,t,.20)],patina,.65);
    }
  }
  // Riveted remnants above the rear spring and at the crown of the terminal bay.
  // Tapering the termination at each seam gives the shell a broken, oblique cut edge.
  function shell(x1,x2,start,end,skew,tone,glazed=false) {
    const count=8;
    const gauge=glazed?.14:.22;
    material(glazed?"glass":"masonry");
    for(let k=0;k<count;k++) {
      const a=mix(start,end,k/count),b=mix(start,end,(k+1)/count);
      quad(arch(x1,a,-.04),arch(x2,a+skew,-.04),arch(x2,b+skew,-.04),arch(x1,b,-.04),tone);
      // The open cut reveals the underside and gasket, independently of the glass highlights.
      if(!glazed)quad(arch(x1,a,gauge),arch(x1,b,gauge),arch(x2,b+skew,gauge),
        arch(x2,a+skew,gauge),"#253e40");
    }
    material(glazed?"glass":"steel");
    quad(arch(x1,end,-.04),arch(x1,end,gauge),arch(x2,end+skew,gauge),
      arch(x2,end+skew,-.04),glazed?"#65a7a2":"#627c72");
    g.line([arch(x1,end,-.04),arch(x2,end+skew,-.04)],glazed?"#a3d5cb":silver,glazed?1.10:.82);
    if(glazed) {
      const a=arch(mix(x1,x2,.08),end+.08*skew,-.05);
      const b=arch(mix(x1,x2,.42),end+.42*skew,-.05);
      g.line([a,b],"#d4ece0",1.33);
    }
    material("steel");
    for(let i=0;i<=3;i++){
      const x=mix(x1,x2,i/3),off=skew*i/3;
      g.line(Array.from({length:8},(_,j)=>arch(x,mix(start+off,end+off,j/7),-.07)),i===0?patina:iron,.75);
    }
    material("auto");
  }
  shell(-13.3,-4.4,.22,.62,.08,"#344949");
  shell(-12.95,-5.15,.69,.94,.08,"#3a7677",true);
  shell(-4.4,4.5,.21,.67,-.03,"#3b5050");
  shell(13.4,22.3,.16,.79,-.12,"#3c504e");
  shell(14.0,22.0,.86,1.31,-.10,"#437b7d",true);
  shell(22.3,31.2,.99,1.57,.18,"#44797a",true);
  shell(26.3,31.2,1.70,2.04,.075,"#354e4f");
  // Suspended lamps only where a purlin exists. Their bright underside is visible
  // against the distant rear wall as well as against the unfilled central span.
  for(const x of [-11.25,.1,17.6,27.2]){
    const a=arch(x,.61,.3),y=a[1]-.77,z=a[2];
    for(const dx of [-1.15,1.15])g.line([[x+dx,a[1],z],[x+dx,y,z]],patina,.78);
    g.box([x,y-.08,z],[2.78,.19,.32],dark);
    material("lamp");
    g.line([[x-1.30,y-.19,z+.13],[x+1.30,y-.19,z+.13]],lamp,1.6);
    material("auto");
  }
};
