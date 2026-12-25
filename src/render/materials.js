import * as THREE from 'three';
import { NOISE_GLSL } from './waves.js';

export const rgb = (h) => new THREE.Color(h); // colour management is off: hex goes to screen as is

export function sharedUniforms(style) {
  return {
    uTime: { value: 0 }, uFog: { value: rgb(style.fog) }, uFogDist: { value: style.fogDist },
    uInk: { value: rgb(style.ink) }, uShade: { value: rgb(style.shade) }, uPaper: { value: style.paper },
    uLight: { value: new THREE.Vector3(...style.light).normalize() },
  };
}
export const COMMON = /* glsl */`
uniform vec3 uFog,uInk,uShade,uLight; uniform float uFogDist,uPaper;
${NOISE_GLSL}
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
      gl_FragColor=vec4(finish(c,distance(vW,cameraPosition)),1.); }`,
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
