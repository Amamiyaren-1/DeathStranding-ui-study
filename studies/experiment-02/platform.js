/* Lower concourse, permanent way and the two-car set berthed at the near edge. */
window.buildLowerStation = function buildLowerStation(g) {
  const quad = (a,b,c,d,ink) => g.face([a,b,c,d],ink);
  const line = (points,ink,gain=1) => g.line(points,ink,gain);
  const material = name => g.material?.(name);
  const cabTrack = 5.8;

  g.group('platform');

  // The open ends expose ballast, sleepers and two rails on each independent bed.
  function way(z, direction) {
    const pathZ = x => z + direction * .006 * Math.max(0,Math.abs(x)-29) ** 2;
    const stations = [-38,-35,-31,-25,-13,0,14,28,32,35,39];
    const at = (x,y,v) => [x,y,pathZ(x)+v];
    const extents = Array.from({length:stations.length},(_,i) => i === 0 ? 1.49 : i === stations.length-1 ? 1.74 : 2.03);
    material('masonry');
    for(let i=0;i<stations.length-1;i++) {
      const x=stations[i], end=stations[i+1], h=extents[i], k=extents[i+1];
      quad(at(x,-.20,-h),at(end,-.20,-k),at(end,-.20,k),at(x,-.20,h), i%3===1?'#233535':'#203232');
      quad(at(x,-.44,h),at(end,-.44,k),at(end,-.20,k),at(x,-.20,h),'#172829');
    }
    for(let x=-37.4,i=0;x<38.7;x+=1.10,i++) {
      const tone=i%7===4?'#567674':'#415b58';
      quad(at(x,-.11,-1.28),at(x+.22,-.11,-1.27),at(x+.22,-.11,1.27),at(x,-.11,1.28),tone);
    }
    material('steel');
    for(const side of [-.77,.77]) {
      for(let i=0;i<stations.length-1;i++) {
        const x=stations[i], b=stations[i+1];
        quad(at(x,.22,side-.075),at(b,.22,side-.075),at(b,.22,side+.075),at(x,.22,side+.075),'#98b6aa');
        quad(at(x,.01,side+.06),at(b,.01,side+.06),at(b,.22,side+.06),at(x,.22,side+.06),'#415959');
      }
      line(stations.map(x=>at(x,.23,side+.06)),'#9dbeb2',.70);
    }
    line(stations.slice(1,-1).map(x=>at(x,.08,direction*1.74)),'#5d786b',.67);
    // Points and two short stubs at the far end carry the delicate off-station continuation.
    if(direction<0) {
      for(const rail of [-.77,.77]) {
        const branch=Array.from({length:13},(_,i)=>{
          const x=26+i;return at(x,.23,rail-2.95*(i/12)**1.65);
        });
        line(branch,'#89a99b',.81);
      }
    }
  }
  way(-5.8,-1); way(5.8,1);

  // Slender island with wedge ends, inset foundation piers and a dark undercut.
  const rim=[[-32,-1.48],[-30.7,-2.92],[-27,-3.39],[24,-3.39],[29.1,-2.97],
             [32,-1.45],[32,1.31],[30.4,2.48],[26.6,3.39],[-26.4,3.39],[-30.8,2.66],[-32,1.54]];
  const loop = (points,y) => points.map(([x,z])=>[x,y,z]);
  material('masonry');
  g.face(loop(rim,1.1),'#33494a');
  for(let i=0;i<rim.length;i++) {
    const [ax,az]=rim[i],[bx,bz]=rim[(i+1)%rim.length];
    quad([ax,.58,az],[bx,.58,bz],[bx,1.1,bz],[ax,1.1,az],az+bz>0?'#47615f':'#243737');
    quad([ax,.22,az*.93],[bx,.22,bz*.93],[bx,.58,bz],[ax,.58,az],'#213233');
  }
  line([...loop(rim,1.11),loop(rim,1.11)[0]],'#8aa99e',.88);
  for(const sign of [-1,1]) {
    const z=sign*3.16;
    // Thin ceramic edge and interrupted tactile inlay. The two edges have different exposure.
    line([[-29.9,1.115,sign*2.63],[-26.2,1.115,z],[26.2,1.115,z],[30,1.115,sign*2.43]],
         sign===1?'#d5c59e':'#8ca99b',.95);
    for(let x=-26;x<26;x+=1.8) {
      quad([x,1.12,z-.10],[x+1.38,1.12,z-.10],[x+1.38,1.12,z+.1],[x,1.12,z+.1],
        sign===1?'#c0ad7f':'#637d70');
    }
  }
  for(const x of [-28,-23,-14,-5,5,14,23,28]) {
    line([[x,.63,3.39],[x,1.11,3.39],[x,1.114,2.69]],'#273b3c',.67);
  }
  material('steel');
  function bench(x,z) {
    g.box([x,1.64,z],[2.25,.13,.48],'#81978a');
    g.box([x,1.96,z-.23],[2.26,.48,.09],'#4f6b65');
    for(const dx of [-.73,.73]) g.box([x+dx,1.35,z],[.15,.48,.42],'#374b49');
    line([[x-1.13,2.2,z-.16],[x+1.13,2.2,z-.16]],'#a5b4a1',.74);
  }
  bench(-15,-1.05);bench(12.8,-1.05);bench(23.7,-.83);
  // End-of-platform emergency cabinet and a pair of glazed wind screens.
  g.box([-28,1.72,-.83],[.58,1.24,.58],'#675140');
  g.box([-28.04,2.36,-.82],[.71,.075,.69],'#baaa8c');
  g.face([[-28.2,1.73,-.53],[-27.82,1.73,-.53],[-27.82,2.0,-.53],[-28.2,2.0,-.53]],'#dca36a');
  for(const x of [-18.8,20.5]) {
    const z=-1.35;
    material('steel');
    for(const dx of [-1.28,1.28])g.box([x+dx,2.03,z],[.075,1.84,.086],'#84988d');
    material('glass');
    quad([x-1.27,1.60,z],[x+1.27,1.60,z],[x+1.27,2.81,z],[x-1.27,2.81,z],'#364e50');
    material('steel');
    line([[x-1.27,2.84,z],[x+1.27,2.84,z]],'#a7b8aa',.82);
    line([[x-.99,2.34,z+.01],[x+1.02,2.34,z+.01]],'#8dafa7',.65);
  }

  g.group('train');
  // Each station in x carries a curved cross-section. At the cab the roof drops twice,
  // allowing the wraparound windshield, shell and pilot to meet on separate breaks.
  const profile=[
    [-.61,0],[-.91,.08],[-1,.25],[-1,.70],[-.96,.82],[-.80,.95],[-.47,1],
    [.47,1],[.80,.95],[.96,.82],[1,.70],[1,.25],[.91,.08],[.61,0]
  ];
  const row=(x,s,b,h)=>({x,s,b,h});
  const skin=(r,index)=>{
    const [p,q]=profile[index];
    return [r.x,r.b+(r.h-r.b)*q,cabTrack+p*1.56*r.s];
  };
  const side=(x,y,z)=>[x,y,cabTrack+z];
  const paint=['#273738','#39494a','#486360','#adb9aa','#8a9d92','#6f837e','#586f6e',
               '#768e88','#9fafa1','#bac2ad','#84998f','#355052','#2b3c3b','#222f30'];
  const lead=[
    row(-28.56,.15,1.04,1.57),row(-28.31,.61,.81,1.96),row(-27.64,.89,.72,2.32),
    row(-26.74,.98,.71,2.63),row(-25.03,1,.71,3.71),row(-24.15,1,.71,3.76),
    row(-12.64,1,.71,3.76),row(-12.38,.94,.75,3.60)
  ];
  const trailer=[row(-11.96,.94,.75,3.61),row(-11.68,1,.71,3.76),row(1.54,1,.71,3.76),
                 row(2.36,.94,.71,3.51),row(2.84,.73,.77,3.15),row(3,.55,.82,2.94)];
  function shell(sections,front) {
    for(let j=0;j<sections.length-1;j++) {
      const r=sections[j],next=sections[j+1];
      for(let i=0;i<profile.length;i++) {
        const k=(i+1)%profile.length;
        let ink=paint[i];
        const windscreen=front && j===3 && i>=3 && i<=9;
        material(windscreen?'glass':'enamel');
        if(windscreen) ink=['#203536','#263c3c','#263b3f','#1e3437','#2a4142','#2c4748','#334d4f'][i-3];
        if(front && j<2 && i>=3 && i<=9) ink=i===6?'#d8d4bb':'#acb5a4';
        // Leave a real cut in the vertical flank for frames, jambs and recessed lighting.
        // The sloping roof shoulder closes above the upper edge at y=2.845.
        if(j===(front?5:1) && (i===2||i===10)){
          const z=cabTrack+(i===2?-1.56:1.56);
          quad([r.x,1.4725,z],[next.x,1.4725,z],[next.x,2.105,z],[r.x,2.105,z],ink);
          continue;
        }
        quad(skin(r,i),skin(next,i),skin(next,k),skin(r,k),ink);
      }
    }
    material('enamel');
    g.face(profile.map((_,i)=>skin(sections[0],i)),'#85998d');
    g.face(profile.map((_,i)=>skin(sections[sections.length-1],i)),'#6a8179');
    // Only panel seams which belong to an actual changing radius catch the light.
    material('steel');
    for(const idx of [6,7]) line(sections.map(r=>skin(r,idx)),'#b8c5b3',.91);
  }
  shell(lead,true);shell(trailer,false);

  // Brass windscreen sill, central divider and the short wipers follow the rake.
  line([skin(lead[3],3),skin(lead[3],4),skin(lead[3],5),skin(lead[3],6),
        skin(lead[3],7),skin(lead[3],8),skin(lead[3],9),skin(lead[3],10)],'#d8bc8f',1.05);
  line([side(-26.71,2.65,-.08),side(-25.06,3.70,-.11)],'#81998f',.84);
  line([side(-26.45,2.85,.60),side(-25.68,3.33,.35)],'#88aaa0',.65);
  line([side(-26.40,2.87,-.62),side(-25.72,3.28,-.92)],'#88aaa0',.65);
  // Upper cab route indicator sits on the brow, separate from the headlamps.
  quad(side(-25.09,3.69,-.51),side(-25.09,3.69,.53),side(-24.77,3.74,.52),side(-24.77,3.74,-.50),'#2f3e3b');
  material('lamp');
  for(let i=0;i<4;i++) line([side(-25.025,3.72,-.33+i*.19),side(-24.91,3.75,-.33+i*.19)],'#ffc57c',1.15);

  for(const flank of [-1,1]) {
    const s=(x,y,z)=>side(x,y,z*flank);
    const near=flank===1;
    // Long rust-red enamel sweeps out of the pilot and narrows below the passenger glass.
    const enamel=near?'#d45d3d':'#985443';
    material('enamel');
    g.face([s(-28.05,1.5,1.0),s(-27.39,1.73,1.46),s(-27.51,1.42,1.44)],enamel);
    quad(s(-27.39,1.73,1.46),s(-25.38,2.0,1.58),s(-25.45,1.57,1.59),s(-27.51,1.42,1.44),enamel);
    quad(s(-25.38,2.0,1.58),s(-12.62,1.97,1.57),s(-12.62,1.75,1.57),s(-25.45,1.57,1.59),enamel);
    quad(s(-11.72,1.75,1.57),s(1.54,1.75,1.57),s(1.54,1.98,1.57),s(-11.72,1.98,1.57),enamel);
    quad(s(1.54,1.75,1.57),s(2.33,1.8,1.48),s(2.33,1.98,1.48),s(1.54,1.98,1.57),enamel);
    line([s(-27.61,1.76,1.35),s(-25.37,2.04,1.581),s(-12.64,2.01,1.576)],'#e3b58a',.88);
    line([s(-11.68,2.01,1.572),s(1.54,2.01,1.572),s(2.34,2.01,1.47)],'#e1ab80',.78);
    // Cheek light with a very narrow warm core and black surround. The lamps turn outward.
    material('steel');
    quad(s(-28.29,1.54,.95),s(-27.80,1.64,1.37),s(-27.65,1.88,1.41),s(-28.15,1.75,1.12),'#3c4741');
    material('lamp');
    line([s(-28.22,1.65,1.00),s(-27.96,1.71,1.30),s(-27.70,1.78,1.39)],'#ffe5a8',1.62);
    g.dot(s(-28.22,1.65,1.00),'#fff0ce',1.75);
    line([s(-28.15,1.52,1.05),s(-27.72,1.62,1.39)],'#dd8763',.93);
    material('glass');
    quad(s(-26.5,2.07,1.55),s(-24.2,2.15,1.57),s(-24.14,3.14,1.52),s(-25.14,3.16,1.53),'#294244');
    line([s(-25.16,3.20,1.52),s(-24.12,3.18,1.52)],'#cad0b8',.87);
    const flat=(a,b,bot,top,depth,ink)=>quad(s(a,bot,depth),s(b,bot,depth),s(b,top,depth),s(a,top,depth),ink);
    // One deep return at the top and bottom of each opening gives the window a real reveal.
    // Each lamp has a separate inner reflector; the cooler, lower pane ends below it.
    function pane(a,b,lit,door=false) {
      const face=1.568,back=lit?1.30:1.39,w=b-a,lo=door?2.20:2.17,hi=2.805;
      material('steel');
      quad(s(a,lo,face),s(b,lo,face),s(b,lo,back),s(a,lo,back),'#6a7367');
      quad(s(a,hi,face),s(b,hi,face),s(b,hi,back),s(a,hi,back),'#414c46');
      quad(s(a,lo,back),s(a,hi,back),s(a,hi,face),s(a,lo,face),'#54615b');
      quad(s(b,lo,back),s(b,hi,back),s(b,hi,face),s(b,lo,face),'#3a4545');
      material('glass');
      if(lit===0) {
        flat(a,b,lo,hi,back,'#354b4c');
        quad(s(a,lo,back+.014),s(a+w*.28,lo,back+.014),s(a+w*.52,hi,back+.014),
             s(a+w*.35,hi,back+.014),'#496062');
        return;
      }
      const sill=lit===2?2.36:2.52;
      flat(a,b,lo,sill,back,'#676e60');
      flat(a,b,sill,hi,back-.012,lit===2?'#ac8c60':'#82725c');
      // A partition, lit from the aisle, sits on the opposite side of the reveal.
      // Its position varies by bay so an oblique view does not read as a string of LEDs.
      const wall=a+w*(lit===2?.69:.24);
      flat(wall,wall+Math.min(.16,w*.15),lo+.04,hi,back+.08,'#5d5946');
      material('lamp');
      const from=lit===2?a+.04:wall+.05, to=lit===2?wall-.07:b-.04;
      // From above, the upper return hides the top of the inner wall. Let the lit
      // section extend below its silhouette and keep the concentrated core against the mullion.
      if(to>from){
        flat(from,to,sill+.035,hi-.08,back+.027,lit===2?'#dcb077':'#b19268');
        flat(from,to-.03,hi-.26,hi-.18,back+.037,lit===2?'#ffd69a':'#d2ac78');
      }
    }
    for(const [start,end] of [[-24.15,-12.64],[-11.68,1.54]]) {
      const stride=(end-start)/5;
      const leading=start<-20;
      for(let bay=0;bay<5;bay++) {
        const a=start+bay*stride,b=a+stride;
        const lit=near?(leading?[1,0,2,0,1]:[2,1,0,1,0])[bay]
                      :(leading?[0,0,1,0,0]:[0,0,2,0,0])[bay];
        material('enamel');
        if(bay===1||bay===4) {
          const zDoor=1.583;
          flat(a,a+.12,2.105,2.845,1.56,'#465b56');
          flat(b-.12,b,2.105,2.845,1.56,'#465b56');
          flat(a+.12,b-.12,1.16,2.20,zDoor,'#60726a');
          flat(a+.12,b-.12,2.805,3.04,zDoor,'#60726a');
          for(let leaf=0;leaf<2;leaf++) {
            const lw=(b-a-.24)/2,p=a+.12+leaf*lw;
            material('enamel');
            flat(p,p+.16,2.20,2.805,zDoor,'#536963');
            flat(p+lw-.16,p+lw,2.20,2.805,zDoor,'#536963');
            pane(p+.16,p+lw-.16,leaf===0?lit:0,true);
          }
          material('steel');
          line([s((a+b)/2,1.18,zDoor+.014),s((a+b)/2,2.99,zDoor+.014)],'#263e3e',.87);
        } else {
          material('steel');
          flat(a,a+.16,2.105,2.845,1.562,'#384b49');
          flat(b-.16,b,2.105,2.845,1.562,'#384b49');
          flat(a+.16,b-.16,2.105,2.17,1.562,'#394c48');
          flat(a+.16,b-.16,2.805,2.845,1.562,'#61756e');
          pane(a+.16,b-.16,lit);
          material('steel');
          line([s(a+stride*.61,2.15,1.55),s(a+stride*.61,2.84,1.55)],'#424b47',.87);
        }
      }
    }
  }

  // Recessed fans and access lids keep the carriage legible from plan as well as at eye level.
  material('steel');
  for(const mid of [-20.50,-15.9,-8.43,-2.6]) {
    g.box([mid,3.84,cabTrack-.07],[2.16,.21,1.04],'#536762');
    for(let j=0;j<7;j++) line([side(mid-.76+j*.235,3.956,-.44),side(mid-.76+j*.235,3.956,.31)],'#303f3d',.95);
    line([side(mid-.99,3.95,.46),side(mid+1.04,3.95,.46)],'#9caa9a',.85);
  }
  for(const x of [-23.38,-18.02,-13.83,-10.79,-5.64,.38]) {
    line([side(x,3.64,-1.16),side(x,3.766,-.66),side(x,3.766,.67),side(x,3.64,1.16)],'#83968d',.69);
  }
  for(const x of [-24.0,-15.0,-9.6,.0]) {
    g.box([x,.62,cabTrack],[1.60,.41,2.24],'#2c3c3c');
    for(const dx of [-.47,.47]) for(const az of [-1.0,1.0]) {
      const points=Array.from({length:10},(_,i)=>{
        const a=i*Math.PI/5;return side(x+dx+.33*Math.cos(a),.56+.33*Math.sin(a),az);
      });
      g.face(points,'#58665f');line([...points,points[0]],'#758278',.66);
    }
  }
  g.box([-12.17,1.94,cabTrack],[.49,2.26,2.45],'#273939');
  for(let i=0;i<4;i++){
    const x=-12.38+i*.11;
    line([side(x,1.28,1.27),side(x,2.97,1.27),side(x,3.35,.94),side(x,3.35,-.94),side(x,2.97,-1.27)],
      i%2?'#65776c':'#425a52',.75);
  }
  material('auto');
};
