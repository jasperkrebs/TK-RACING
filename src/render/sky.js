import * as THREE from 'three';
import { COMMON, rgb } from './materials.js';

export function makeSky(style, shared, around = false) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, defines: { MODE: style.mode, ...(around && { AROUND: 1 }) },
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
        c=mix(c,cc,cl);
        // the mountain: concave slopes, small flat top, ragged snow line
        float x=abs(a-(.03)); float H=.205*pow(max(0.,1.-max(x-.02,0.)/.42),2.3);
        float hill=.03*noise(vec2(a*9.,4.))+.018*noise(vec2(a*31.,2.));
        #ifdef AROUND
        hill=(.008+.03*noise(vec2(cos(a),sin(a))*4.+9.)+.012*noise(vec2(cos(a),sin(a))*16.+20.))*smoothstep(.35,.9,cos(a)*.8+.35*sin(a*2.)+.25);
        #endif
        vec3 mc=mix(uFog,uLand,smoothstep(-.01,.17,e)); float snow=e-.125-.035*abs(fract(a*17.)-.5)*2.-.02*noise(vec2(a*60.,1.));
        mc=mix(mc,uFoam,aa(snow)); float edge=aa(H-e); c=mix(c,uInk,aa(H+.0022-e)*(1.-edge)*.7*step(.02,H)); c=mix(c,mc,edge);
        c=mix(c,mix(uFog,uLand,.45),aa(hill-e)); 
        c=mix(c,mix(uFoam,uFog,.35),bars(vec2(p.x*.9,p.y*2.2),11.)*.75*step(e,.2));
      #endif
        gl_FragColor=vec4(paper(c,gl_FragCoord.xy,uPaper),1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}
