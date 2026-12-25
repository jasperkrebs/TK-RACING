import * as THREE from 'three';
import { WAVES_GLSL, TRAVEL } from './waves.js';
import { COMMON, rgb } from './materials.js';

// Rings that get wider with distance: fine detail near the boat, horizon for free.
function ringGrid(rings, spokes, r0, r1) {
  const pos = [0, 0, 0], idx = [];
  for (let r = 0; r < rings; r++) {
    const rad = r0 * Math.pow(r1 / r0, r / (rings - 1));
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * Math.PI * 2;
      pos.push(Math.cos(a) * rad, 0, Math.sin(a) * rad);
      const n = (s + 1) % spokes, at = 1 + r * spokes;
      if (r === 0) idx.push(0, 1 + n, 1 + s);
      else idx.push(at - spokes + s, at + n, at + s, at - spokes + s, at - spokes + n, at + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function makeOcean(style, shared, waves, opts = {}) {
  const gusts = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 1, 0)); // x, z, radius, strength; the race fills these
  const boats = Array.from({ length: opts.boats ?? 3 }, () => new THREE.Vector4()); // x, z, heading, speed 0..1
  const rings = boats.map(() => new THREE.Vector4()); // a splash that runs outwards: x, z, age, strength
  // what is painted on the water; the race view sets this for every boat
  const paint = { uBox: { value: new THREE.Vector4() }, uStart: { value: new THREE.Vector4() }, uAfter: { value: new THREE.Vector4() }, uGate: { value: new THREE.Vector4() }, uGateInfo: { value: new THREE.Vector2() },
    uPath: { value: new THREE.Vector4() }, uEnd: { value: new THREE.Vector2() }, uPaint: { value: ['#cf3f2a', '#e0a030', '#4d9a68'].map(rgb) } };
  const mat = new THREE.ShaderMaterial({
    defines: { MODE: style.mode, BOATS: boats.length, ...(opts.gusts && { GUSTS: 1 }) },
    uniforms: { ...shared, uWaves: waves.uniform, uTotal: waves.total, uBoats: { value: boats }, uRings: { value: rings }, uWakeLen: { value: opts.wake ?? 75 }, uGusts: { value: gusts }, ...paint,
      uC: { value: style.sea4.map(rgb) }, uSky: { value: rgb(style.sky[1]) }, uCenter: { value: new THREE.Vector2() },
      uTravel: { value: new THREE.Vector2(Math.cos(TRAVEL), Math.sin(TRAVEL)) } },
    vertexShader: `${WAVES_GLSL} uniform vec2 uCenter; varying vec2 vP; varying vec3 vW;
      void main(){ vP=position.xz+uCenter; float far=1.-smoothstep(350.,1100.,length(position.xz));
      vW=vec3(vP.x,0.,vP.y)+waveOffset(vP)*far; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `${COMMON} ${WAVES_GLSL}
      uniform vec3 uC[4],uSky; uniform vec4 uBoats[BOATS],uRings[BOATS],uGusts[10]; uniform float uWakeLen; uniform vec2 uTravel; varying vec2 vP; varying vec3 vW;

      float wake(vec2 p){ float f=0.;
        for(int i=0;i<BOATS;i++){ vec4 b=uBoats[i]; vec2 d=p-b.xy; float c=cos(b.z),s=sin(b.z);
          vec2 l=vec2(c*d.x-s*d.y, s*d.x+c*d.y); float back=l.y+4.5; if(back<0.||back>uWakeLen) continue;
          float hull=abs(abs(l.x)-2.1), fade=(1.-back/uWakeLen)*b.w;
          f=max(f,(1.-smoothstep(.0,.55+back*.045,hull))*fade*1.25);
          f=max(f,(1.-smoothstep(0.,.35+back*.03,abs(abs(l.x)-2.4-back*.3)))*fade*.8); }
        for(int i=0;i<BOATS;i++){ vec4 r=uRings[i]; if(r.w<=0.) continue; float l=length(p-r.xy), R=2.5+r.z*7.5-r.z*r.z*1.6, left=1.-r.z/1.7;
          f=max(f,(1.-smoothstep(.2,.9+r.z*1.1,abs(l-R)))*r.w*left*1.25); f=max(f,(1.-smoothstep(R*.4,R,l))*r.w*left*left*.75); }
        return f; }

    #ifdef GUSTS
      uniform vec4 uBox,uGate,uPath,uStart,uAfter; uniform vec2 uEnd,uGateInfo; uniform vec3 uPaint[3];
      // one leg of the guide line: chevrons running towards the goal
      float chevrons(vec2 p,vec2 a,vec2 b,float skip){ vec2 d=b-a; float L=length(d); if(L<4.) return 0.; d/=L; vec2 q=p-a; float s=dot(q,d),l=abs(q.x*d.y-q.y*d.x);
        float f=fract((s+l*.95)/13.-uTime*1.1), w=fwidth((s+l)/13.)+.01; if(w>.6) return 0.;
        return smoothstep(-w,w,f-.05)*smoothstep(-w,w,.42-f)*aa(3.1-l)*step(skip,s)*step(s,L)*smoothstep(skip,skip+8.,s); }
      // broadcast graphics painted on the sea: start box, lines, course edge
      vec3 painted(vec3 col,vec2 p,float d){
        vec2 up=-uTravel, rt=vec2(-up.y,up.x), k=vec2(dot(p,up),dot(p,rt));
        vec3 red=uPaint[0],gold=uPaint[1],go=uPaint[2],cream=uC[3];
        float out1=max(max(uBox.x-k.x,k.x-uBox.y),max(uBox.z-k.y,k.y-uBox.w));
        float hatch=aa(abs(fract((k.x+k.y)/9.)-.5)-.25);
        col=mix(col,mix(col,uInk,.55),aa(out1)*(.35+.4*hatch));
        col=mix(col,gold,aa(1.1-abs(out1))*.95);
        if(uStart.x>.5){ // before and just after the start; n = across the line, m = along it
          float n=dot(p,uStart.zw), m=dot(p,vec2(-uStart.w,uStart.z)), line=aa(1.5-abs(n))*aa(uStart.y-abs(m)); vec3 lc=uStart.x<1.5?red:go;
          if(uStart.x<1.5){ float box=step(n,0.)*step(out1,0.);
            col=mix(col,mix(col,cream,.55),box*aa(abs(fract((n-abs(m))/22.-uTime*.25)-.5)-.38)*.9); col=mix(col,go,box*.42);
            float side=step(0.,n)*step(n,26.)*aa(uStart.y-abs(m)); col=mix(col,red,side*(.3+.35*hatch)); }
          col=mix(col,cream,aa(2.6-abs(n))*aa(uStart.y+1.-abs(m))); col=mix(col,lc,line);
        }
        if(uGateInfo.y>.5){ vec2 q=p-uGate.xy; float a=dot(q,uGate.zw), b=dot(q,vec2(-uGate.w,uGate.z)); float in1=aa(uGateInfo.x-abs(a));
          if(uGateInfo.y>1.5){ float ch=mod(floor(a/2.5)+floor(b/2.5),2.); col=mix(col,mix(uInk,cream,ch),aa(5.-abs(b))*in1); }
          else { col=mix(col,cream,aa(2.4-abs(b))*in1); col=mix(col,red,aa(1.5-abs(b))*in1); } }
        float g=max(chevrons(p,uPath.xy,uPath.zw,9.),chevrons(p,uPath.zw,uEnd,0.));
        col=mix(col,cream,chevrons(p,uAfter.xy,uAfter.zw,12.)*.42);   // and on to the gate after that
        return mix(col,cream,g*.88);
      }
    #endif
      void main(){
        vec4 wn=waveNormal(vP); vec3 N=wn.xyz, V=cameraPosition-vW; float d=length(V); V/=d;
        float near=1.-smoothstep(60.,260.,d);
        float h=vW.y/uTotal;                       // -1 trough .. 1 peak
        float face=dot(N.xz,uTravel);              // + on the front of a wave
        float across=dot(vec2(-uTravel.y,uTravel.x),vP), along=dot(uTravel,vP);
        float warp=fbm(vP*.07+uTime*.02);
        float gust=smoothstep(.56,.72,fbm(vP*.014-uTravel*uTime*.09));
      #ifdef GUSTS
        gust=0.; for(int i=0;i<10;i++){ vec4 g=uGusts[i]; if(g.w>0.){ vec2 e=vW.xz-g.xy; gust=max(gust,g.w*(1.-smoothstep(.72,1.,length(vec2(dot(e,uTravel)/1.6,dot(e,vec2(-uTravel.y,uTravel.x))))/g.z+(warp-.5)*.4))); } }
      #endif
        vec2 ce=cells(vP*.75+warp*2.,uTime*.7), cb=cells(vP*.2+warp,uTime*.4);
        float crest=h*1.15+(1.-wn.w)*.55;
        float wk=wake(vW.xz+(warp-.5)*1.2);
        float foam=max(crest-.62-ce.x*.42-cb.x*.2+warp*.25, wk-.35-ce.x*.55);
        vec3 col;

      #if MODE==0
        // Flat plates of blue; lines run up the face of each wave as in the old prints.
        float tone=h*.75+dot(N,uLight)*.5-.18+(warp-.5)*.35;
        col=mix(uC[0],uC[1],aa(tone-.05)); col=mix(col,uC[2],aa(tone-.52));
        float u=(across+warp*9.+sin(along*.12)*1.2)/2.7, l=abs(fract(u)-.5)*2., fw=fwidth(u);
        float on=smoothstep(-.03,.07,face+.03)*(1.-smoothstep(.25,.7,fw));
        float wd=.34+.3*smoothstep(-.5,.7,h);
        float aw=fw*2.+.02;
        float st=smoothstep(-aw,aw,wd-l), inner=smoothstep(-aw,aw,wd-.2-l);
        col=mix(col,mix(uC[2],uC[3],.35),st*on*.95); col=mix(col,uC[1],inner*on*.8);
        float thin=abs(fract(along/3.4+warp*3.)-.5)*2.;
        col=mix(col,uC[0],(1.-smoothstep(.0,.1,thin-.02))*(1.-on)*near*.55);
        float sun=sunward(-V);
        if(uGlow>0.){
          vec3 n=normalize(N+vec3(noise(vP*.8+uTime*.7)-.5,0.,noise(vP*.8-uTime*.6+9.)-.5)*.4*near), R=reflect(-V,n);
          float fres=pow(1.-max(dot(n,V),0.),3.); col=mix(col,mix(uSky,uTint,sun*.7),floor(clamp(fres,0.,1.)*5.+.5)/5.*.42);  // sky in the water, in flat steps
          col=mix(col,mix(uC[2],vec3(.45,.85,.72),.6),smoothstep(.12,.85,h+face*.3)*(.18+.6*sun)*near*uGlow);               // light through the crests
          // the road of light towards the sun, and its sparks
          float road=pow(max(dot(normalize(vec3(R.x*1.5,max(R.y,0.)*.35,R.z)),normalize(vec3(0.,.06,1.))),0.),26.)*uGlow;
          col=mix(col,uTint,floor(road*4.+.5)/4.*.42);
          float dash=noise(vec2(vP.x*.55+warp*3.,vP.y*1.9-uTime*.8))*.7+noise(vP*vec2(1.3,3.1)+uTime*.9)*.3;
          col=mix(col,vec3(1.,.95,.8),aa(dash+road*.5-.93)*(1.-smoothstep(300.,700.,d)));
          // boats throw the shadow of their sails away from the sun
          float shade=0.; for(int i=0;i<BOATS;i++){ vec2 q=vW.xz-uBoats[i].xy; float b=-q.y+2.+(warp-.5)*3.; if(b>0.&&b<30.) shade=max(shade,aa((1.-b/30.)*3.4+.2-abs(q.x+b*.1+(warp-.5)*2.))); }
          col=mix(col,col*vec3(.5,.6,.78),shade*.75);
        }
        col=mix(col,uC[0]*.62,gust*.78*(1.-sun*.35));
        // cat's paws: fine ripples running across the wind
        float rp=abs(fract(along*1.1+noise(vP*vec2(.5,.5))*2.)-.5)*2.;
        col=mix(col,uC[2],(1.-smoothstep(.1,.2+fwidth(along)*2.,rp))*gust*near*.8);
      #ifdef GUSTS
        // rushes: long white strokes racing downwind through the patch
        float ru=noise(vec2(across*2.4,along*.075-uTime*1.5)); col=mix(col,uC[3],aa(ru-.79)*gust*(1.-smoothstep(160.,420.,d))*.85);
      #endif
        col=mix(col,uInk,aa(foam+.075)*(1.-aa(foam))*near);
        vec3 fc=mix(uC[3],uC[2],aa(ce.x-.47)*aa(.16-foam)*near*.8);
        col=mix(col,fc,aa(foam));
      #elif MODE==1
        // Clean bright water with a drifting web of white foam.
        float tone=h*.55+.5+(warp-.5)*.3;
        col=mix(uC[0],uC[1],smoothstep(.2,.6,tone)); col=mix(col,uC[2],aa(tone-.82)*.75);
        col=mix(col,uC[0]*.92,(1.-aa(dot(N,uLight)-.7))*.5);
        vec2 w1=cells(vP*.17+vec2(warp*1.2,uTime*.05),uTime*.5);
        float web=w1.y-w1.x, wide=.035+.05*noise(vP*.09+uTime*.1);
        float lines=(1.-smoothstep(wide,wide+.02+fwidth(web),web))*smoothstep(.42,.55,noise(vP*.045+7.));
        vec2 w2=cells(vP*.17+vec2(warp*1.2+.12,uTime*.05+.16),uTime*.5);
        float sh=(1.-smoothstep(wide,wide+.04,w2.y-w2.x))*smoothstep(.42,.55,noise(vP*.045+7.));
        col=mix(col,uC[0],sh*.55*near); col=mix(col,uC[3],lines*.92*(1.-smoothstep(120.,380.,d)));
        col=mix(col,uC[0],gust*.45);
        float gl=aa(noise(vP*vec2(1.3,.5)+uTime*.9)-.86)*near; col=mix(col,uC[3],gl*.8);
        foam+=.12; col=mix(col,uC[2],aa(foam+.09)); col=mix(col,uC[3],aa(foam));
      #else
        // Real light on the water, drawn with the print's palette, lines and foam.
        vec3 n=normalize(N+vec3(noise(vP*.9+uTime*.8)-.5,0.,noise(vP*.9-uTime*.7+9.)-.5)*.35*near);
        float fres=pow(1.-max(dot(n,V),0.),4.);
        float thinw=smoothstep(.05,.95,h+.25)*max(0.,.35+face*1.6);   // light through the crest
        col=mix(uC[0],uC[1],smoothstep(-.5,.75,h+(warp-.5)*.4));
        col=mix(col,uC[2],clamp(thinw,0.,1.)*.85);
        col=mix(col,uSky,floor(clamp(fres,0.,1.)*6.+.5)/6.*.62);
        float u=(across+warp*8.+sin(along*.12)*1.1)/2.3, l=abs(fract(u)-.5)*2., fw=fwidth(u);
        float on=smoothstep(.02,.14,face)*(1.-smoothstep(.2,.6,fw));
        float st=smoothstep(-.03-fw*2.,.03+fw*2.,.2+.22*h-l);
        col=mix(col,mix(uC[2],uC[3],.3),st*on*.6);
        vec3 H=normalize(V+uLight); float sp=pow(max(dot(n,H),0.),90.);
        col=mix(col,vec3(1.,.93,.74),aa(sp-.32)*.95);
        col=mix(col,vec3(1.,.8,.5),smoothstep(.02,.4,pow(max(dot(n,H),0.),22.))*.2);
        col=mix(col,uC[0],gust*.4);
        col=mix(col,uC[0],aa(foam+.05)*(1.-aa(foam))*near*.75);
        float lit=.5+.5*dot(N,uLight);
        vec3 fc=mix(vec3(.62,.76,.83),uC[3],smoothstep(.35,.62,lit+foam*.6));
        fc=mix(fc,uC[2],aa(ce.x-.5)*aa(.14-foam)*near*.6);
        col=mix(col,fc,aa(foam));
      #endif
      #ifdef GUSTS
        col=painted(col,vW.xz,d);
      #endif
        gl_FragColor=vec4(haze(col,d,sunward(-V)),1.);
      }`,
  });
  const mesh = new THREE.Mesh(ringGrid(210, 300, .6, 2600), mat);
  mesh.frustumCulled = false;
  return { mesh, boats, rings, gusts, paint, center: (x, z) => mat.uniforms.uCenter.value.set(x, z) };
}

// A single towering breaker: scenery here, a course hazard in the game.
export function makeGreatWave(style, shared) {
  const P = [[-3, -.1], [-2, .14], [-1.2, .42], [-.5, .8], [0, 1], [.42, 1.02], [.78, .86], [.98, .6], // over the top to the tip
    [.8, .72], [.5, .8], [.2, .66], [.05, .4], [.18, .14], [.7, -.02], [1.6, -.1]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const curve = new THREE.CatmullRomCurve3(P), U = 90, V = 420, pos = [], uv = [], idx = [];
  const TIP = 7 / 14;
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const v = j / V, u = i / U, p = curve.getPoint(u);
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, v * .98 + .01)), .8) * (1 - .35 * v), curl = Math.min(1, env * 1.25);
    const near = Math.exp(-Math.pow((u - TIP) / .05, 2));
    const f = Math.pow(Math.abs(Math.sin(v * 71 + 2 * Math.sin(v * 23))), .6) * .16 + Math.abs(Math.sin(v * 190)) * .06;
    let x = p.x * curl + near * f * curl * .9, y = p.y * env - near * f * env * 1.3;
    pos.push(x, y, (v - .5) * 5 + near * Math.sin(v * 140) * .015); uv.push(u, v);
    if (i < U && j < V) { const a = j * (U + 1) + i, b = a + U + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: { MODE: style.mode },
    uniforms: { ...shared, uC: { value: style.sea4.map(rgb) } },
    vertexShader: `varying vec2 vU; varying vec3 vW,vN; varying float vY; void main(){ vU=uv; vY=position.y; vN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} uniform float uTime; uniform vec3 uC[4]; varying vec2 vU; varying vec3 vW,vN; varying float vY;
      void main(){ float d=distance(vW,cameraPosition), side=vU.x-.5;
        float warp=noise(vec2(vU.v*0.+vU.y*14.,vU.x*5.));
        float s=vU.y*46.+warp*1.6, l=abs(fract(s)-.5)*2., fw=fwidth(s)*2.+.02;
        vec3 col=mix(uC[0],uC[1],smoothstep(.0,.9,vY));
        float st=smoothstep(-fw,fw,.52-l), in2=smoothstep(-fw,fw,.2-l);
        col=mix(col,mix(uC[2],uC[3],MODE==0?.45:.1),st*(MODE==0?1.:.7)); col=mix(col,uC[1],in2*(MODE==0?.9:.5));
        vec2 q=vec2(vU.y*60.,vU.x*26.-uTime*.25); vec2 ce=cells(q,uTime*.6), cb=cells(q*.35,uTime*.3);
        float f=(side<0.?.13:.1)-abs(side+.015)-ce.x*.06-cb.x*.06;
        col=mix(col,uC[0],aa(f+.017)*(1.-aa(f)));
        vec3 fc=mix(uC[3],uC[2],aa(ce.x-.46)*.75); if(MODE==2) fc*=mix(vec3(.78,.86,.95),vec3(1.),smoothstep(-.2,.3,dot(normalize(vN),vec3(-.4,.8,.3))));
        col=mix(col,fc,aa(f));
        float base=.1-vY-ce.x*.12; col=mix(col,uC[3],aa(base));
        gl_FragColor=vec4(finish(col,d*.8),1.); }`.replace('vU.v*0.+', ''),
  });
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}
