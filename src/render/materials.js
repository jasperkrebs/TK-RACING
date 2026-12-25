import * as THREE from 'three';
import { NOISE_GLSL } from './waves.js';

export const rgb = (h) => new THREE.Color(h); // colour management is off: hex goes to screen as is

export function sharedUniforms(style) {
  return {
    uTime: { value: 0 }, uFog: { value: rgb(style.fog) }, uFogDist: { value: style.fogDist },
    uInk: { value: rgb(style.ink) }, uShade: { value: rgb(style.shade) }, uPaper: { value: style.paper },
    uGlow: { value: style.glow ?? 0 }, uTint: { value: rgb(style.tint ?? '#ffffff') },
    uLight: { value: new THREE.Vector3(...style.light).normalize() },
  };
}
export const COMMON = /* glsl */`
uniform vec3 uFog,uInk,uShade,uLight,uTint; uniform float uFogDist,uPaper,uGlow;
const vec3 SUN=vec3(0.,.169,.986);   // where the sky draws the sun
${NOISE_GLSL}
float sunward(vec3 toPoint){ return pow(max(dot(normalize(toPoint*vec3(1.,.5,1.)),SUN),0.),5.)*uGlow; }
vec3 haze(vec3 c,float d,float s){ c=mix(mix(uFog,uTint,s*.55),c,exp(-pow(d/uFogDist,2.)*1.4)); return paper(c,gl_FragCoord.xy,uPaper); }
vec3 finish(vec3 c,float d){ c=mix(uFog,c,exp(-pow(d/uFogDist,2.)*1.4)); return paper(c,gl_FragCoord.xy,uPaper); }`;

// Flat two-tone shading for everything that is not water.
export function flat(shared, color, opts = {}) {
  return new THREE.ShaderMaterial({
    side: opts.side ?? THREE.FrontSide,
    uniforms: { ...shared, uColor: { value: rgb(color) } },
    vertexShader: `varying vec3 vN,vW; void main(){ vN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} uniform vec3 uColor; varying vec3 vN,vW;
      void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float l=dot(n,uLight);
      vec3 c=uColor*mix(uShade,vec3(1.),smoothstep(-.03,.03,l+.05)); c=mix(c,vec3(1.),smoothstep(.93,.95,l)*.25);
      vec3 V=vW-cameraPosition; float s=sunward(V);
      c*=mix(vec3(1.),mix(vec3(.93,.97,1.06),vec3(1.09,1.02,.9),smoothstep(-.1,.4,l)),uGlow);          // warm light, cool shade
      c=mix(c,uTint*1.05,smoothstep(.45,.62,(1.-abs(dot(n,normalize(V))))*.75+.1)*s*.6);                 // a rim of light against the sun
      gl_FragColor=vec4(haze(c,length(V),s),1.); }`,
  });
}
// Ink contour: the same mesh, pushed out along its normals and drawn inside out.
export function outline(shared, width) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { ...shared, uWidth: { value: width } },
    vertexShader: `uniform float uWidth; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.);
      vec3 n=normalize(mat3(modelMatrix)*normal); w.xyz+=n*uWidth*(.6+distance(w.xyz,cameraPosition)*.025);
      vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} varying vec3 vW; void main(){ gl_FragColor=vec4(finish(uInk,distance(vW,cameraPosition)),1.); }`,
  });
}
