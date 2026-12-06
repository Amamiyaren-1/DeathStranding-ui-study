/* Coordinates use the complete overscanned Blender frame, top edge at v=0. */
(() => {
  "use strict";
  const header = `
    precision highp float;
    varying vec2 uv;
    uniform vec2 plate;
    uniform float focal;
    vec2 cameraXY(){ return (uv-0.5)*plate*vec2(1.,-1.)/focal; }
  `;
  const clouds = header + `
    uniform sampler2D baseSky, atlas;
    uniform float longitude, phase, opacity;
    const float PI=3.14159265359;
    vec4 advect(vec2 st,vec2 wind,float p){
      return texture2D(atlas,st-wind*(p-.5));
    }
    void main(){
      vec2 xy=cameraXY();
      vec2 st=vec2(.5+atan(xy.x)/(2.*PI)-longitude,
                   .5-atan(xy.y,length(vec2(xy.x,1.)))/(.5*PI));
      // This field bends the photograph's UVs only. Both the colour and matte
      // come from the real cloud panorama. Its longitude and the field are periodic.
      float a=2.*PI*st.x;
      vec2 wind=vec2(.00065*sin(3.*a+4.*st.y)+.00032*cos(a-8.*st.y),
                     .0016*sin(2.*a-3.*st.y)+.0007*cos(4.*a+7.*st.y));
      float p=fract(phase), weight=1.-abs(2.*p-1.);
      vec4 c=mix(advect(st,wind,fract(p+.5)),advect(st,wind,p),weight);
      vec3 base=texture2D(baseSky,uv).rgb;
      // Atlas RGB is premultiplied before filtering. Move cloud contrast under
      // the local sunlight, keeping the solar core and its broad glow stationary.
      vec3 delta=c.rgb-.55*c.a;
      float core=smoothstep(.965,.986,dot(base,vec3(.2126,.7152,.0722)));
      delta*=1.-core;
      vec3 light=mix(base/.55,(1.-base)/.45,step(vec3(0.),delta));
      gl_FragColor=vec4(clamp(base*c.a+delta*light,0.,c.a)*opacity,c.a*opacity);
    }
  `;
  const fog = header + `
    uniform sampler2D depthMap, clean, daylight, windField;
    uniform vec3 eye, cameraRight, cameraUp, cameraForward;
    uniform vec2 zRange;
    uniform vec3 centres[4], radii[4];
    uniform vec4 bankDensity, windGrid;
    uniform vec3 referenceAir;
    uniform float surfaceWeight;
    uniform bool referenceSurface, overcast;
    uniform float density, fogHeight, depthFalloff, pocketDensity, wispStrength, wispTravel, wispAge;
    uniform vec3 cool, warm;
    float heightPrimitive(float h,float base){
      float v=h-base;
      return v<0. ? v : 390.*(1.-exp(-v/390.));
    }
    float airColumn(vec3 ray,float distanceM,vec3 atmosphere){
      float start=min(650.,distanceM), path=distanceM-start;
      float a=eye.z+start*ray.z, b=eye.z+distanceM*ray.z;
      float mean=abs(b-a)<.5 ? exp(-max(0.,(a+b)*.5-atmosphere.y)/390.)
                 : (heightPrimitive(b,atmosphere.y)-heightPrimitive(a,atmosphere.y))/(b-a);
      float lengthM=atmosphere.z*(1.-exp(-path/atmosphere.z));
      float foothills=1.-1900.*(1.-exp(-path/1900.))/max(1.,path);
      return atmosphere.x*lengthM*max(0.,foothills)*mix(.40,1.,mean);
    }
    vec2 windSlice(vec2 cell,float bank,float slice){
      float columns=windGrid.w, slices=windGrid.z;
      vec2 tile=vec2(mod(slice,columns),floor(slice/columns)+bank*slices/columns);
      return texture2D(windField,(tile+cell)/vec2(columns,4.*slices/columns)).rg;
    }
    vec2 windAt(vec3 coord,float bank){
      // R is the Blender density ramp, G is its vertical gust. Interpolate
      // inside each XY tile before interpolating between height slices.
      vec2 halfTexel=.5/windGrid.xy;
      vec2 cell=clamp(vec2(fract(coord.x),coord.y),halfTexel,1.-halfTexel);
      float z=clamp(coord.z*windGrid.z-.5,0.,windGrid.z-1.), slice=floor(z);
      return mix(windSlice(cell,bank,slice),windSlice(cell,bank,min(slice+1.,windGrid.z-1.)),fract(z));
    }
    float valley(vec3 dir,float distanceM,vec3 centre,vec3 radius,float bank){
      float motion=1.-smoothstep(fogHeight+300.,fogHeight+900.,centre.z);
      centre.z+=(fogHeight-referenceAir.y)*.25;
      vec3 ro=(eye-centre)/radius, rd=dir/radius;
      vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),rd))/max(abs(rd),vec3(1.e-10));
      vec3 a=(-1.-ro)*inv, b=(1.-ro)*inv;
      vec3 nearFace=min(a,b), farFace=max(a,b);
      float lo=max(0.,max(nearFace.x,max(nearFace.y,nearFace.z)));
      float hi=min(distanceM,min(farFace.x,min(farFace.y,farFace.z)));
      if(overcast) lo=max(lo,3850./max(.4,dir.y));
      if(hi<=lo) return 0.;
      float stride=(hi-lo)/16., sum=0.;
      vec3 q=ro+rd*(lo+.5*stride);
      for(int s=0;s<16;s++){
        vec3 pos=centre+q*radius;
        vec3 coord=.5+q*vec3(.25,.5,.5);
        coord.x-=wispTravel*motion/(4.*radius.x);
        vec2 bendPhase=pos.xy*vec2(.0008,.0012);
        coord.yz+=(sin(wispAge+bendPhase)-sin(bendPhase))*motion*vec2(11.,5.)/radius.yz;
        vec2 field=windAt(coord,bank);
        vec3 shape=q*vec3(1.075,1.12,1.20);
        shape.z-=(field.g-.5)*2.256*wispStrength;
        float envelope=.86*clamp((.94-length(shape))/.57,0.,1.);
        sum+=envelope*max(0.,mix(.30,field.r,wispStrength));
        q+=rd*stride;
      }
      // The original daylight reaches the more distant, open passes more strongly.
      float light=mix(1.5,2.25,smoothstep(3400.,8800.,centre.y));
      return sum*stride*light;
    }
    float hash2(vec2 p) {
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float smoothNoise(vec2 pos) {
      vec2 i=floor(pos), f=fract(pos);
      f=f*f*(3.-2.*f);
      return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),
                 mix(hash2(i+vec2(0.,1.)),hash2(i+1.),f.x),f.y);
    }
    float rainSheet(vec3 ray,float limitY,vec3 centre,vec2 span,float offset) {
      vec3 p=eye+ray*((centre.y-eye.y)/ray.y);
      float visible=smoothstep(centre.y-260.,centre.y+240.,limitY);
      vec2 q=(p.xz-centre.xz)/span;
      float edge=1.-smoothstep(.42,1.06,length(q));
      // Wind carries the falling column horizontally. Vertical structure is
      // long compared with its width; nearby ridge depth cuts it off.
      vec2 s=vec2((p.x+p.z*.43-wispTravel*.72)/320.+offset,p.z/1480.);
      float shafts=smoothNoise(s)*.68+smoothNoise(s*vec2(3.7,2.4)+17.)*.32;
      return visible*edge*smoothstep(.20,.78,shafts);
    }
    float summitCloud(vec3 ray,float limitY) {
      const float depth=6020.;
      vec3 p=eye+ray*((depth-eye.y)/ray.y);
      float x=(p.x-1250.)/655.;
      float windX=p.x-wispTravel*.82;
      float lift=125.*(smoothNoise(vec2(windX/420.,1.7))-.52);
      float height=1080.+315.*exp(-x*x)+lift;
      vec2 q=vec2((p.x-1240.)/1890.,(p.z-height)/165.);
      float body=1.-smoothstep(.30,1.12,length(q));
      float tufts=.63*smoothNoise(vec2(windX/360.,p.z/145.))+
                  .37*smoothNoise(vec2(windX/112.,p.z/63.)+13.);
      return smoothstep(depth-240.,depth+180.,limitY)*body*smoothstep(.24,.73,tufts);
    }
    void main(){
      vec4 z=texture2D(depthMap,uv);
      float code=dot(floor(z.rg*255.+.5),vec2(256.,1.));
      if((code<.5 && !overcast) || density<=0.) {gl_FragColor=vec4(0.);return;}
      float axial=code<.5 ? zRange.y : zRange.x*exp(log(zRange.y/zRange.x)*(1.-code/65535.));
      if(overcast && axial<=3850.) {gl_FragColor=vec4(0.);return;}
      vec2 xy=cameraXY();
      vec3 ray=cameraForward+xy.x*cameraRight+xy.y*cameraUp;
      float distanceM=axial*length(ray);
      vec3 dir=normalize(ray);
      float local=0.;
      if(code>=.5) {
        for(int i=0;i<4;i++) local+=bankDensity[i]*valley(dir,distanceM,centres[i],radii[i],float(i));
      }
      float scatter=1.-exp(-local*pocketDensity*density/referenceAir.x);
      float sunlight=1.-smoothstep(.18,.73,uv.x);
      vec3 tint=mix(cool,warm,sunlight);
      if(overcast){
        // Rain hangs in the open clefts and across the far snow face. Its
        // thickness is integrated only up to the first mountain surface.
        float endY=eye.y+dir.y*distanceM;
        float sheet=.37*rainSheet(dir,endY,vec3(830.,4750.,405.),vec2(1570.,540.),7.)+
                    .28*rainSheet(dir,endY,vec3(-2230.,5600.,505.),vec2(2010.,570.),23.);
        float cap=.64*summitCloud(dir,endY);
        float valleyAlpha=scatter*smoothstep(3850.,4340.,axial)*z.b;
        float air=1.-(1.-sheet)*(1.-cap);
        vec3 airTint=mix(tint,vec3(.274,.309,.335),.75);
        gl_FragColor=vec4(airTint*air+tint*valleyAlpha*(1.-air),air+valleyAlpha*(1.-air));
        return;
      }
      // At neutral daylight only the integrated volume contributes. Neither
      // the density nor its colour contains a sample of a pine or a rock.
      if(referenceSurface){
        gl_FragColor=vec4(tint,1.)*(scatter*z.b);
        return;
      }
      // Other weather changes the distance response of the original surface
      // materials. Zero density selects the clear render exactly.
      vec3 clearLand=texture2D(clean,uv).rgb, litLand=texture2D(daylight,uv).rgb;
      float neutral=airColumn(dir,distanceM,referenceAir);
      float current=airColumn(dir,distanceM,vec3(density,fogHeight,depthFalloff));
      float weight=clamp((1.-exp(-current))/max(.00001,1.-exp(-neutral)),0.,1.);
      vec3 before=mix(clearLand,litLand,surfaceWeight);
      vec3 land=mix(clearLand,litLand,weight);
      float extra=1.-exp(-max(0.,current-neutral));
      vec3 after=mix(mix(land,tint,extra),tint,scatter);
      vec3 delta=after-before;
      vec3 minimum=max(delta/max(vec3(.004),1.-before),-delta/max(vec3(.004),before));
      float alpha=1.-(1.-extra)*(1.-scatter);
      alpha=clamp(max(alpha,max(minimum.r,max(minimum.g,minimum.b))),0.,1.);
      gl_FragColor=vec4(clamp(delta+alpha*before,0.,alpha),alpha)*z.b;
    }
  `;
  window.GrayridgeWeatherShaders={clouds,fog};
})();
