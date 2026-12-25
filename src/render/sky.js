import * as THREE from 'three';
import { COMMON, rgb } from './materials.js';

export function makeSky(style, shared, around = false) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, defines: { MODE: style.mode, SHAPE: style.shape ?? 0, ...(around && { AROUND: 1 }) },
    uniforms: { ...shared, uS: { value: style.sky.map(rgb) }, uLand: { value: rgb(style.land) }, uFoam: { value: rgb(style.sea4[3]) }, uSun: { value: rgb(style.sun ?? '#cf3f2a') }, uSunK: { value: style.sunK ?? .85 } },
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
    fragmentShader: `${COMMON} uniform vec3 uS[3],uLand,uFoam,uSun; uniform float uSunK; uniform float uTime; varying vec3 vD;
      float bars(vec2 p,float seed){ float f=0.;              // long rounded cloud bars
        for(int i=0;i<4;i++){ float k=float(i)+seed; vec2 c=vec2(mod(hash(vec2(k,3.))*3.+uTime*.004*(1.+hash(vec2(k,8.))),3.)-1.5,.09+hash(vec2(k,5.))*.42);
          float len=.12+hash(vec2(k,9.))*.28; vec2 q=abs(p-c)-vec2(len,.0); f=max(f,aa(.017-length(max(q,0.)))); } return f; }
      float puffs(vec2 p,float y,float s,float seed){ float m=-1.; float x=p.x*s+seed; float i0=floor(x);
        for(int i=-2;i<=2;i++){ float k=i0+float(i); float r=.35+.75*hash(vec2(k,seed))*smoothstep(.35,.7,noise(vec2(k*.21,seed)));
          m=max(m,r-length(vec2(x-k-hash(vec2(k,2.)),(p.y-y)*s))); } return m; }
      void main(){ vec3 D=normalize(vD); float e=asin(D.y), a=atan(D.x,-D.z); vec2 p=vec2(a,e);
        vec3 c=mix(uS[2],uS[1],smoothstep(.0,.3,e)); c=mix(c,uS[0],smoothstep(.3,.95,e));
        c=mix(uFog,c,smoothstep(-.01,.12,e));
      #if MODE==0
        c=mix(uS[2],uS[1],smoothstep(.02,.4,e+noise(p*5.)*.03)); c=mix(c,uS[0],smoothstep(.62,.86,e));
      #endif
      #if MODE==2
        vec2 sp=p-vec2(.27,.15); float sd=length(sp); c+=vec3(.35,.16,.02)*exp(-sd*5.); c=mix(c,vec3(1.,.95,.8),aa(.058-sd));
      #endif
      #if MODE==1
        for(int i=0;i<3;i++){ float fi=float(i); float m=puffs(p+vec2(uTime*.002*(3.-fi),0.),.10-.035*fi,7.+fi*3.,fi*13.+3.);
          c=mix(c,mix(vec3(.78,.91,.98),vec3(1.),smoothstep(.0,.14,p.y-.02+m*.08)),aa(m)*step(-.01,e)); }
        float g=.05*exp(-pow((a-.1)*5.,2.))+.075*exp(-pow((a+.02)*11.,2.))+.03*exp(-pow((a+.5)*5.,2.))+(noise(vec2(a*40.,1.))-.5)*.008;
        c=mix(c,mix(uLand,uLand*.78,aa(noise(vec2(a*30.,e*60.))-.55)),aa(g-e)*step(.012,g)); c=mix(c,vec3(.98,.93,.74),aa(.007-e)*step(.012,g));
      #else
        #ifdef AROUND
        // downwind, opposite the mountain: a big red sun over open water, and clouds of its own
        vec2 q=vec2(a-sign(a)*3.14159,e); float sd=length(q-vec2(0.,.17)), disc=aa(.115-sd);
        // a wide glow in soft printed steps, strongest along the horizon
        float g=exp(-length((q-vec2(0.,.1))*vec2(.75,1.5))*2.1)*uGlow; c=mix(c,uTint,mix(g,floor(g*7.+noise(p*6.)*.6)/7.,.45)*.95);
        c=mix(c,vec3(1.,.93,.78),aa(.135-sd)*uGlow*.55);
        c=mix(c,mix(uSun,uTint,smoothstep(-.1,.13,q.y-.17)*.55*uGlow),disc*uSunK);
        float cl=max(bars(p,1.),bars(q,31.))*.8;
        #else
        float cl=bars(p,1.)*.8;
        #endif
        vec3 cc=mix(uFoam,uS[2],.25);
        #ifdef AROUND
        cc=mix(cc,mix(uTint,vec3(1.),.35),g*.9);
        #endif
        #if SHAPE==3
        // northern lights
        for(int j=0;j<2;j++){ float fj=float(j),y0=.36+fj*.15+.05*sin(a*(3.+fj)+uTime*.09+fj*2.)+.025*sin(a*9.-uTime*.13),d=e-y0; float g0=smoothstep(-.012,.0,d)*exp(-max(d,0.)*(9.+fj*3.))*(.55+.45*noise(vec2(a*22.+uTime*.12,fj))); c=mix(c,mix(vec3(.5,.93,.72),vec3(.62,.55,.85),smoothstep(.03,.2,d)),floor(g0*6.+.5)/6.*.62); }
        #endif
        c=mix(c,cc,cl);
        // the mountain: concave slopes, small flat top, ragged snow line
        float x=abs(a-(.03)); float H=.205*pow(max(0.,1.-max(x-.02,0.)/.42),2.3);
        #if SHAPE==1
        // Diamond Head: a long crater rim with its peak at the seaward end, furrowed by rain
        H=.062*smoothstep(-.6,-.42,a)*smoothstep(.46,.2,a)+.07*pow(max(0.,1.-abs(a-.2)/.19),1.35)+.012*smoothstep(-.42,-.36,a)*smoothstep(-.28,-.34,a)+(noise(vec2(a*42.,3.))-.5)*.008*smoothstep(-.55,-.4,a)*smoothstep(.42,.3,a);
        #elif SHAPE==2
        // the rim of the caldera: a high broken edge with steep sides
        H=(.088+.022*noise(vec2(a*7.,5.))+.03*smoothstep(.0,.3,a))*smoothstep(-.62,-.5,a)*smoothstep(.6,.5,a)+(floor(noise(vec2(a*24.,8.))*4.)/4.-.5)*.012*step(abs(a),.5);
        #elif SHAPE==3
        // Lofoten: a wall of sharp peaks
        H=0.; for(int i=0;i<9;i++){ float k=float(i),c0=-.72+k*.18+(hash(vec2(k,4.))-.5)*.1,h0=.09+.13*hash(vec2(k,7.)),w0=.12+.1*hash(vec2(k,2.)); H=max(H,h0*pow(max(0.,1.-abs(a-c0)/w0),1.15)); } H+=(noise(vec2(a*55.,1.))-.5)*.014*step(.02,H);
        #elif SHAPE==4
        // flat land behind the dyke, with a church tower and wind turbines
        H=(.011+.003*noise(vec2(a*20.,2.)))*smoothstep(-1.,-.8,a)*smoothstep(1.,.8,a); H=max(H,.03*step(abs(a+.33),.012)); H=max(H,.062*max(0.,1.-abs(a+.33)/.014)*step(abs(a+.33),.014));
        #elif SHAPE==5
        // the two Pitons
        H=max(.205*pow(max(0.,1.-abs(a-.12)/.2),.92),.155*pow(max(0.,1.-abs(a+.17)/.17),.95)); H=max(H,.045*smoothstep(.62,.2,abs(a))+.014*noise(vec2(a*14.,3.))*smoothstep(.62,.4,abs(a))); H+=(noise(vec2(a*48.,6.))-.5)*.008*step(.02,H);
        #endif
        float hill=.03*noise(vec2(a*9.,4.))+.018*noise(vec2(a*31.,2.));
        #ifdef AROUND
        hill=(.008+.03*noise(vec2(cos(a),sin(a))*4.+9.)+.012*noise(vec2(cos(a),sin(a))*16.+20.))*smoothstep(.35,.9,cos(a)*.8+.35*sin(a*2.)+.25);
        #endif
        vec3 mc=mix(uFog,uLand,smoothstep(-.01,.17,e)); float snow=e-.125-.035*abs(fract(a*17.)-.5)*2.-.02*noise(vec2(a*60.,1.));
        
        #if SHAPE==0
        mc=mix(mc,uFoam,aa(snow));
        #elif SHAPE==1
        mc=mix(uFog,uLand,smoothstep(-.03,.08,e)); mc=mix(mc,mc*.74,aa(noise(vec2(a*36.+e*20.,1.))-.52)*step(e,H-.006)); mc=mix(mc,mix(uFog,vec3(.29,.5,.33),.8),aa(.018+.02*noise(vec2(a*26.,6.))-e));
        #elif SHAPE==2
        mc=mix(uFog,uLand,smoothstep(-.03,.07,e)); mc=mix(mc,mix(mc,uFoam,.32),aa(.5-abs(fract(e*52.+noise(vec2(a*9.,2.))*1.4)-.5)-.33)); mc=mix(mc,mc*.8,aa(noise(vec2(a*30.,e*8.))-.6));
        #elif SHAPE==3
        mc=mix(uFog,uLand,smoothstep(-.03,.12,e)); mc=mix(mc,uFoam,aa(noise(vec2(a*34.+e*24.,e*16.))-.62+smoothstep(.03,.19,e)*.3)); mc=mix(mc,mix(uFog,vec3(.38,.48,.32),.75),aa(.014+.014*noise(vec2(a*22.,6.))-e));
        #elif SHAPE==4
        mc=mix(uFog,uLand,.8);
        #else
        mc=mix(uFog,uLand,smoothstep(-.05,.1,e)); mc=mix(mc,mc*.76,aa(noise(vec2(a*30.-e*26.,e*14.))-.53)); mc=mix(mc,mix(mc,vec3(.6,.75,.45),.4),aa(noise(vec2(a*50.,e*50.))-.68));
        #endif
        float edge=aa(H-e); c=mix(c,uInk,aa(H+.0022-e)*(1.-edge)*.7*step(.02,H)); c=mix(c,mc,edge);
        #if SHAPE==2
        // the white village along the edge of the cliff
        for(int j=0;j<2;j++){ float fj=float(j),n=64.-fj*14.,k=floor(a*n),r=hash(vec2(k,fj+3.)); vec2 q0=vec2((fract(a*n)-.5)/n,e-H+fj*.009); float w=.34/n,h0=.005+.008*r,on=step(.2,r)*step(abs(a),.48);
          c=mix(c,vec3(.98,.96,.9),aa(max(w-abs(q0.x),0.)*step(abs(q0.x),w)-.0001)*step(-.003,q0.y)*step(q0.y,h0)*on);
          c=mix(c,vec3(.18,.42,.68),aa(.0052-length(q0-vec2(0.,h0)))*step(h0,q0.y)*step(.74,r)*on); }
        #endif
        #if SHAPE==4
        for(int j=0;j<5;j++){ float fj=float(j); vec2 o=p-vec2(-.16+fj*.15+.05*hash(vec2(fj,1.)),.062+.012*hash(vec2(fj,2.))); float m=step(abs(o.x),.0011)*step(o.y,0.)*step(0.,e);
          for(int i=0;i<3;i++){ float an=uTime*.7+fj*1.7+float(i)*2.0944; vec2 d=vec2(cos(an),sin(an)); float al=dot(o,d); m=max(m,step(0.,al)*step(al,.03)*step(abs(dot(o,vec2(-d.y,d.x))),.0013)); } c=mix(c,vec3(.97,.96,.92),m*.95); }
        #endif
        c=mix(c,mix(uFog,uLand,.45),aa(hill-e));
        c=mix(c,mix(uFoam,uFog,.35),bars(vec2(p.x*.9,p.y*2.2),11.)*.75*step(e,.2));
      #endif
        gl_FragColor=vec4(paper(c,gl_FragCoord.xy,uPaper),1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}
