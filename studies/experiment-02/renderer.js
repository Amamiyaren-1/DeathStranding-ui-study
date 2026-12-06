/* The station is retained 3D geometry. A depth buffer resolves the catwalk, train and
   track. The same camera projects the survey drawing and the reconstruction. */
(() => {
  "use strict";
  const vertexBase=`
    precision highp float;
    uniform vec4 camera, frame, film;
    uniform float build,roof,time;
    out vec3 ink,pos,normal;
    out float life,layer,flash,surfaceKind;
    float startAt(float id){return id<.5?0.:id<1.5?.12:id<2.5?.27:.43;}
    float construct(vec3 p,float group){
      float along=(p.x+38.)/78.;
      float phase=startAt(group)+.23*along+(group>2.5?.045*p.y/15.:0.);
      return smoothstep(phase,phase+.22,build);
    }
    vec4 projectStation(vec3 p,float id,out float progress){
      float q=construct(p,id);progress=q;
      float raised=id<.5?q:mix(.025,1.,q);
      p.y*=raised;
      float x=p.x*camera.x+p.z*camera.y;
      float z=-p.x*camera.y+p.z*camera.x;
      float y=p.y-frame.w;
      float v=z*camera.z-y*camera.w;
      float d=z*camera.w+y*camera.z;
      float w=1.-d*film.z;
      vec2 screen=(vec2(frame.x,frame.y)+vec2(x,v)*frame.z/w);
      vec2 ndc=vec2((screen.x-600.)/600.*film.x,(337.5-screen.y)/337.5*film.y);
      return vec4(ndc*w,-d*.0085*w,w);
    }
    void emitMaterial(vec3 p,vec3 c,float g,float q){
      pos=p;ink=c;layer=g;surfaceKind=0.;life=q*(g>2.5?roof:1.);
      flash=4.*q*(1.-q);
    }
  `;
  const faceVert=`#version 300 es
    `+vertexBase+`
    layout(location=0) in vec3 a;
    layout(location=1) in vec3 n;
    layout(location=2) in vec3 col;
    layout(location=3) in float group;
    layout(location=4) in float material;
    void main(){float q;gl_Position=projectStation(a,group,q);normal=n;emitMaterial(a,col,group,q);surfaceKind=material;}
  `;
  const lineVert=`#version 300 es
    `+vertexBase+`
    uniform vec2 pixel;
    layout(location=0) in vec3 a;
    layout(location=1) in vec3 b;
    layout(location=2) in vec3 col;
    layout(location=3) in float group;
    layout(location=4) in float gain;
    layout(location=5) in vec2 endSide;
    layout(location=6) in float material;
    void main(){
      float q,r;vec4 p=projectStation(a,group,q),l=projectStation(b,group,r);
      vec2 delta=(l.xy/l.w-p.xy/p.w)/pixel;
      vec2 tangent=delta/max(.001,length(delta)),perp=vec2(-tangent.y,tangent.x);
      vec4 h=mix(p,l,endSide.x);
      h.xy+=perp*pixel*endSide.y*film.w*(.32+.43*min(gain,2.))*h.w;
      h.z-=.00065*h.w;
      gl_Position=h;normal=vec3(0);emitMaterial(mix(a,b,endSide.x),col*(.76+.27*gain),group,mix(q,r,endSide.x));surfaceKind=material;
    }
  `;
  const dotVert=`#version 300 es
    `+vertexBase+`
    layout(location=0) in vec3 a;
    layout(location=1) in vec3 col;
    layout(location=2) in float group;
    layout(location=3) in float size;
    void main(){float q;gl_Position=projectStation(a,group,q);gl_Position.z-=.0009*gl_Position.w;
      gl_PointSize=film.w*size*(1.+(1.-q)*.75);normal=vec3(0);emitMaterial(a,col,group,q);}
  `;
  const frag=(kind)=>`#version 300 es
    precision highp float;
    in vec3 ink,pos,normal;in float life,layer,flash,surfaceKind;
    uniform float time;uniform vec4 camera;
    layout(location=0) out vec4 outColor;layout(location=1) out vec4 radiance;
    const vec3 cyan=vec3(.19,.88,.82),amber=vec3(1.,.47,.10);
    float lampField(vec3 center,vec3 radius){
      vec3 v=(pos-center)/radius;return exp(-dot(v,v));
    }
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      if(life<.02)discard;
      float grain=hash(floor(gl_FragCoord.xy));
      if(grain>min(1.,life*1.15))discard;
      `+(kind==="face"?`
      vec3 n=normalize(normal+.00001);
      vec3 view=normalize(vec3(-camera.y*camera.w,camera.z,camera.x*camera.w)*154.-pos);
      n=faceforward(n,-view,n);
      vec3 ref=reflect(-view,n);
      float key=max(0.,dot(n,normalize(vec3(-.33,.84,.42))));
      float rim=pow(1.-max(0.,dot(n,view)),2.2);
      float reflection=exp(-pow((ref.y-.57)/.155,2.))*(.62+.38*cos(ref.x*4.+pos.x*.07));
      float value=dot(ink,vec3(.23,.61,.16)),warm=smoothstep(.035,.22,ink.r-ink.b);
      float light=.46+.48*key+.11*max(n.y,0.);
      float coating=surfaceKind,opacity=1.;
      float mirrorX=pos.x+ref.x*clamp((9.7-pos.y)/max(.17,ref.y),0.,34.);
      float ribDistance=abs(fract((mirrorX+22.2)/8.9+.5)-.5)*8.9;
      float rib=exp(-ribDistance*ribDistance/.11)*smoothstep(-.03,.39,ref.y);
      float brush=sin((pos.z+(1.-abs(n.y))*pos.y)*187.+.19*sin(pos.x*4.9));
      float age=sin(pos.x*1.62+.66*sin(pos.z*2.6))*.5+.5;
      float streak=pow(age,8.)*(.45+.55*pow(.5+.5*sin(pos.x*9.8+pos.y*.59),3.));
      vec3 color=ink*light,emission=vec3(0);
      if(coating<1.5){
        vec3 steel=mix(vec3(.022,.064,.093),vec3(.38,.51,.48),smoothstep(.13,.64,value));
        float seam=.5+.5*sin(pos.x*.59+pos.z*.76+sin(pos.y*1.52));
        steel=mix(steel,vec3(.17,.115,.084),.31*pow(seam,8.)*(1.-rim));
        color=mix(steel,ink,warm*.84)*(.46+.60*key)+vec3(.035,.14,.16)*(rim+.66*reflection);
        color+=vec3(.009,.023,.029)*sin(dot(pos,vec3(5.,14.,.87)));
        color*=.98+.022*brush-.13*streak;
        emission+=cyan*rim*.14*smoothstep(.2,.6,value);
      }else if(coating<2.5){
        float band=exp(-pow((ref.x+.1+.09*sin(pos.y*.8))/.21,2.));
        opacity=clamp(.34+rim*.48+.12*band,.20,.91);
        vec3 glassTint=layer>2.5?vec3(.045,.265,.25):vec3(.024,.099,.132);
        float pane=exp(-pow((ref.y+.105*sin(pos.x*.14)-.38)/.11,2.));
        color=glassTint+vec3(.30,.64,.67)*(.32*rim+.23*band)+vec3(.58,.62,.46)*pane*.42+vec3(.11,.13,.13)*reflection;
        color=color*(1.-.40*rib)+vec3(.19,.32,.28)*rib*rim;
        emission=cyan*(.013+.15*rim+.07*band);
      }else if(coating<3.5){
        vec3 hue=mix(cyan,amber,smoothstep(.0,.16,ink.r-ink.b));
        float energy=smoothstep(.29,.90,value);
        color=mix(hue*.58,min(vec3(1.),hue+vec3(.26,.26,.20)),energy);
        emission=hue*(.09+.81*energy*energy);
      }else if(coating<4.5){
        float red=smoothstep(.10,.30,ink.r-ink.g);
        vec3 body=mix(vec3(.024,.071,.10),vec3(.54,.60,.54),smoothstep(.32,.84,value));
        float flank=pow(1.-abs(n.y),2.);
        body=mix(body,body*vec3(.42,.61,.64),flank*.72);
        body=mix(body,vec3(.91,.19,.07)*(.51+.66*value),red);
        float roadDust=(1.-smoothstep(1.05,2.48,pos.y))*(.07+.14*age)+.095*streak;
        body=mix(body,vec3(.135,.109,.083),roadDust*(1.-.44*rim));
        color=body*light+vec3(.16,.235,.22)*reflection*(1.-.57*rib)+cyan*rim*.08;
        color+=vec3(.045,.078,.076)*rib*(1.-red)*max(.18,abs(n.y));
        color*=.99+.010*brush;
        emission=mix(cyan*rim*.035,vec3(.29,.038,.008)*(.15+.11*key),red);
      }else{
        color=mix(vec3(.037,.061,.071),vec3(.45,.43,.36),smoothstep(.11,.62,value))*light;
        vec2 tileUV=abs(n.y)>.5?pos.xz:vec2(pos.x,pos.y);
        tileUV*=vec2(1./1.48,1./.86);tileUV.x+=.5*mod(floor(tileUV.y),2.);
        vec2 edge=min(fract(tileUV),1.-fract(tileUV));
        float joint=1.-smoothstep(.012,.046,min(edge.x,edge.y));
        float tile=hash(floor(tileUV));
        color*=.88+.18*tile-.24*joint;
        color+=vec3(.013,.015,.014)*(hash(floor((pos.xz+pos.y)*33.))-.5);
        if(layer<.5&&pos.y>1.065&&abs(n.y)>.6){
          float gate=abs(fract((pos.x+24.)/5.65)-.5)*5.65;
          float lane=abs(pos.z-2.22);
          float chevron=(1.-smoothstep(.035,.085,abs(gate-.36+lane*.58)))*(1.-smoothstep(.36,.42,lane));
          float worn=step(.19,hash(floor(pos.xz*17.)))*chevron;
          color=mix(color,vec3(.61,.47,.26),.65*worn*smoothstep(-27.,-25.,pos.x)*(1.-smoothstep(.0,2.,pos.x)));
        }
      }
      // Each practical light has a local falloff on the objects beside it.
      float signLight=lampField(vec3(27.,5.34,-8.58),vec3(6.,3.8,4.1));
      float cabin=lampField(vec3(-18.4,2.55,7.15),vec3(4.2,2.4,3.8))
                  +.77*lampField(vec3(-10.4,2.55,7.15),vec3(3.8,2.4,3.8));
      float nose=lampField(vec3(-28.9,1.38,6.38),vec3(3.5,1.9,2.4));
      float warmLight=.59*signLight+.33*cabin+.32*nose;
      color+=amber*warmLight*(.30+.70*value);
      emission+=amber*warmLight*.18;
      color+=cyan*.09*lampField(vec3(-4.,6.0,-9.),vec3(13.,8.,8.));
      color*=1.+.021*(grain-.5);
      color=mix(color,cyan*.9+ink*.15,flash*.82);
      emission+=cyan*flash*.85;
      outColor=vec4(color,opacity);radiance=vec4(emission,opacity);
      `:kind==="line"?`
      float v=max(ink.r,max(ink.g,ink.b)),warm=smoothstep(.065,.23,ink.r-ink.b);
      vec3 hue=mix(cyan,amber,warm);
      float darkJoint=surfaceKind>4.5?.75:1.;
      float key=.78+.16*sin(pos.x*.26+.51*pos.z-pos.y*.34);
      vec3 color=mix(ink*vec3(.67,.93,.99)*key,ink*vec3(1.07,.88,.65),warm)*darkJoint;
      color=mix(color,hue+.17,flash*.70);
      outColor=vec4(color,1.);
      float lit=surfaceKind>2.5 && surfaceKind<3.5?1.:smoothstep(.62,1.,v)*(.25+.28*warm)*darkJoint;
      radiance=vec4(hue*(lit+.72*flash),1.);
      `:`
      vec2 uv=2.*gl_PointCoord-1.;if(dot(uv,uv)>1.)discard;
      outColor=vec4(ink*(1.-.35*dot(uv,uv)),1.);
      radiance=vec4(ink*(.61+.48*flash),1.);
      `)+`}`;
  const postVert=`#version 300 es
    out vec2 uv;
    void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(2.*p-1.,0,1);}
  `;
  const postFrag=`#version 300 es
    precision highp float;
    in vec2 uv;uniform sampler2D art,emitted;uniform vec2 dimension;out vec4 color;
    float noise(vec2 p){return fract(sin(dot(p,vec2(7.197,93.731)))*47318.337);}
    void main(){
      vec2 p=gl_FragCoord.xy; vec3 sharp=textureLod(art,uv,0.).rgb;
      vec3 core=textureLod(emitted,uv,0.).rgb;
      vec3 soft=textureLod(emitted,uv,1.65).rgb*.67+textureLod(emitted,uv,3.35).rgb*.75;
      vec3 broad=vec3(0.);
      for(int i=0;i<6;i++){
        float a=float(i)*1.047;
        broad+=textureLod(emitted,uv+vec2(cos(a),sin(a))*12./dimension,4.2).rgb/6.;
      }
      float grain=noise(floor(p));
      float glow=exp(-dot((uv-vec2(.52,.50))*vec2(2.,2.5),(uv-vec2(.52,.50))*vec2(2.,2.5)));
      vec3 dark=mix(vec3(.037,.045,.047),vec3(.061,.078,.081),glow)+(.7*grain+.22*sin(p.y*2.)-.46)/185.;
      vec3 fringe=textureLod(art,uv+vec2(.8,-1.)/dimension,0.).rgb;
      vec3 ink=sharp+.38*core+soft+.96*broad+vec3(0,.032,.048)*fringe;
      color=vec4(dark*(1.-max(sharp.r,max(sharp.g,sharp.b)))+ink,1.);
    }`;
  function makeProgram(gl,vs,fs){
    const program=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    const fields={};
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
      const name=gl.getActiveUniform(program,i).name;fields[name]=gl.getUniformLocation(program,name);
    }
    return {program,fields};
  }
  function realGL(gl,mesh){
    function pass(vertex,kind,values,columns,mode){
      const {program,fields}=makeProgram(gl,vertex,frag(kind)),vao=gl.createVertexArray(),buf=gl.createBuffer();
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
      const stride=columns.reduce((s,n)=>s+n,0);let offset=0;
      columns.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,offset*4);offset+=n;});
      return {program,fields,vao,buf,mode,count:values.length/stride};
    }
    const glazeData=new Float32Array(mesh.glazings.reduce((sum,g)=>sum+g.vertices.length,0));
    const glass=pass(faceVert,"face",glazeData,[3,3,3,1,1],gl.TRIANGLES);
    const passes=[pass(faceVert,"face",mesh.faces,[3,3,3,1,1],gl.TRIANGLES),
      pass(lineVert,"line",mesh.edges,[3,3,3,1,1,2,1],gl.TRIANGLES),glass,pass(dotVert,"dot",mesh.lights,[3,3,1,1],gl.POINTS)];
    const post=makeProgram(gl,postVert,postFrag),empty=gl.createVertexArray();
    const tones=[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1];
    const textures=tones.map(()=>{
      const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      return tex;
    });
    const samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
    const buffers=tones.map(()=>gl.createRenderbuffer()), depth=gl.createRenderbuffer();
    const fbo=gl.createFramebuffer(),resolve=gl.createFramebuffer();
    let width=0,height=0,previousOrder="";
    return function draw(s){
      const w=gl.canvas.width,h=gl.canvas.height, cam=s.camera, k=Math.min(w/1200,h/675);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      if(w!==width||h!==height){
        width=w;height=h;
        tones.forEach((attach,i)=>{
          gl.bindFramebuffer(gl.FRAMEBUFFER,resolve);
          gl.bindTexture(gl.TEXTURE_2D,textures[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,attach,gl.TEXTURE_2D,textures[i],0);
          gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.bindRenderbuffer(gl.RENDERBUFFER,buffers[i]);
          gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.RGBA8,w,h);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attach,gl.RENDERBUFFER,buffers[i]);
        });
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,gl.DEPTH_COMPONENT24,w,h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
        gl.drawBuffers(tones);
      }
      gl.viewport(0,0,w,h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
      if(s.build>.001)for(const pass of passes){
        const u=pass.fields;gl.useProgram(pass.program);gl.bindVertexArray(pass.vao);
        if(pass===glass){
          const order=cam.pitch.toFixed(3)+"/"+cam.yaw.toFixed(3);
          if(order!==previousOrder){
            previousOrder=order;
            const sorted=mesh.glazings.map(g=>({g,d:StationView.project(g.center,cam)[2]})).sort((a,b)=>a.d-b.d);
            let offset=0;for(const {g} of sorted){glazeData.set(g.vertices,offset);offset+=g.vertices.length;}
            gl.bindBuffer(gl.ARRAY_BUFFER,glass.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,glazeData);
          }
          gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
        }
        gl.uniform4f(u.camera,Math.cos(cam.yaw),Math.sin(cam.yaw),Math.sin(cam.pitch),Math.cos(cam.pitch));
        gl.uniform4f(u.frame,cam.cx,cam.cy,cam.scale,cam.targetY);
        gl.uniform4f(u.film,k*1200/w,k*675/h,cam.perspective,k);
        gl.uniform1f(u.build,s.build);gl.uniform1f(u.roof,cam.roof);
        if(u.pixel)gl.uniform2f(u.pixel,2/w,2/h);
        gl.drawArrays(pass.mode,0,pass.count);
        if(pass===glass){gl.disable(gl.BLEND);gl.depthMask(true);}
      }
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,resolve);
      tones.forEach((attach,i)=>{
        gl.readBuffer(attach);gl.drawBuffers(i===0?[attach]:[gl.NONE,attach]);
        gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(empty);
      textures.forEach((tex,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex);gl.generateMipmap(gl.TEXTURE_2D);});
      gl.useProgram(post.program);gl.uniform1i(post.fields.art,0);gl.uniform1i(post.fields.emitted,1);gl.uniform2f(post.fields.dimension,w,h);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }
  function fallback(canvas,mesh){
    const c=canvas.getContext("2d"),{smooth,project}=StationView;
    return function draw(s){
      const w=canvas.width,h=canvas.height,k=Math.min(w/1200,h/675);
      c.resetTransform();c.fillStyle="#0f1415";c.fillRect(0,0,w,h);if(!s.build)return;
      c.setTransform(k,0,0,k,(w-1200*k)/2,(h-675*k)/2);
      function item(obj,isLine){
        const start=[0,.12,.27,.43][obj.group]+.23*(obj.ps[0][0]+38)/78;
        const amount=smooth(start,start+.22,s.build)*(obj.group===3?s.camera.roof:1);
        if(amount<.02)return null;
        const ps=obj.ps.map(([x,y,z])=>project([x,y*amount,z],s.camera));
        const tag=obj.material||0;
        let color=obj.ink,opacity=amount;
        if(!isLine&&tag===2){
          color=[.10,.40,.43];opacity*=.53;
        }else if(!isLine&&tag===3){
          color=[1.,.66,.26];
        }else if(!isLine){
          const light=.62+.27*Math.abs(obj.n[1])+.07*Math.max(0,obj.n[2]);
          color=color.map(v=>v*light);
        }
        return {ps,depth:ps.reduce((n,p)=>n+p[2],0)/ps.length+(isLine?.03:0),color,amount:opacity,isLine};
      }
      const list=mesh.polygons.map(p=>item(p,false)).concat(mesh.paths.map(p=>item(p,true))).filter(Boolean).sort((a,b)=>a.depth-b.depth);
      for(const obj of list){c.beginPath();const [a,...b]=obj.ps;c.moveTo(a[0],a[1]);for(const p of b)c.lineTo(p[0],p[1]);
        const color="rgb("+obj.color.map(a=>Math.round(a*250)).join(",")+")";
        c.globalAlpha=obj.amount;if(obj.isLine){c.lineWidth=.8;c.strokeStyle=color;c.stroke();}else{c.closePath();c.fillStyle=color;c.fill();}}
      c.globalAlpha=1;
    };
  }
  window.createStationRenderer=(canvas,mesh)=>{
    const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:true,powerPreference:"high-performance"});
    if(!gl)return fallback(canvas,mesh);
    return realGL(gl,mesh);
  };
})();
