import * as THREE from 'three';
import { COMMON, flat, outline, rgb } from './materials.js';
import { FLEET } from './fleet.js';
import { pot } from './scenery.js';

const BEAM = 2.1;

// Lofted: a deep V that lifts into a sharp bow at -z. bow, stern: how far the ends curl up.
// Three meshes from one loft: all of it (for the ink), the painted sides and the bottom.
function hullGeometry(bow, stern) {
  const S = 28, R = 16, pos = [], sides = [], bottom = [];
  for (let i = 0; i <= S; i++) {
    const t = i / S, z = 5 - t * 10.4, w = .48 * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), .7) * (.78 + .22 * Math.min(1, t * 4)) + .012, curl = bow * Math.pow(t, 9) + stern * Math.pow(1 - t, 9);
    const top = .72 + .5 * Math.pow(t, 2.4) + curl, keel = -.5 + .75 * Math.pow(t, 5) + curl * .75;
    for (let j = 0; j <= R; j++) {
      const a = (j / R) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      pos.push(w * Math.sign(s) * Math.pow(Math.abs(s), .7), c > 0 ? top + c * .06 : top + (top - keel) * c, z);
      if (i < S && j < R) { const p = i * (R + 1) + j, q = p + R + 1; (Math.cos((j + .5) / R * Math.PI * 2) < -.5 ? bottom : sides).push(p, p + 1, q, q, p + 1, q + 1); }
    }
  }
  const make = (idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }, all = make([...sides, ...bottom]);
  return [all, sides, bottom].map((g) => { if (g === all) return g; const part = make(g); part.setAttribute('normal', all.attributes.normal); return part; });
}

// u: mast to trailing edge, v: foot to head
function sailGeometry(height, foot, head, roach, belly) {
  const g = new THREE.PlaneGeometry(1, 1, 20, 40), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const chord = foot + (head - foot) * v + roach * Math.sin(Math.PI * v), twist = v * v * .28;
    const x = Math.sin(Math.PI * Math.pow(u, .75)) * belly * chord * (.6 + .4 * Math.sin(Math.PI * v)), z = u * chord;
    p.setXYZ(i, x * Math.cos(twist) + z * Math.sin(twist), v * height, z * Math.cos(twist) - x * Math.sin(twist));
  }
  g.computeVertexNormals();
  return g;
}

// A main sail in the cut of the place: see fleet.js.
function mainGeometry({ edge, y }) {
  const g = new THREE.PlaneGeometry(1, 1, 20, 84), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i), [a, b] = edge(v), twist = v * v * .22, z = a + (b - a) * u, x = Math.sin(Math.PI * Math.pow(u, .75)) * .13 * (b - a) * (.6 + .4 * Math.sin(Math.PI * v));
    p.setXYZ(i, x * Math.cos(twist) + z * Math.sin(twist), y(u, v), z * Math.cos(twist) - x * Math.sin(twist)); }
  g.computeVertexNormals(); return g;
}

function sailMaterial(style, shared, color, emblem) { // PRINT: the pattern of the place, on the main sail only
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: { MODE: style.mode, PRINT: emblem > 8 ? 0 : style.shape ?? 0 },
    uniforms: { ...shared, uColor: { value: rgb(color) }, uCloth: { value: rgb(style.mode === 1 ? '#ffffff' : '#f6ecd2') }, uEmblem: { value: emblem }, uLuff: { value: 0 } },
    vertexShader: `uniform float uTime,uLuff; varying vec2 vU; varying vec3 vN,vW; void main(){ vU=uv; vec3 p=position;
      p.x+=sin(uv.x*9.-uTime*13.+uv.y*5.)*uv.x*uLuff*.5; vN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} uniform vec3 uColor,uCloth; uniform float uEmblem; varying vec2 vU; varying vec3 vN,vW;
      void main(){ vec2 q=(vU-vec2(.47,.6))*vec2(1.,3.4);
        vec3 c;
      #if PRINT==0
        float m;
        if(uEmblem<.5) m=.33-length(q);                                                    // sun
        else if(uEmblem<1.5) m=min(.34-length(q),length(q-vec2(.14,.1))-.27);              // moon
        else if(uEmblem<2.5) m=min(min(q.y+.3,.34-q.y),.42-abs(q.x)-(q.y+.3)*.62);        // mountain
        else if(uEmblem<3.5){ float k=abs(q.y)*.55-.02; m=min(.105-abs(q.x+q.y*.3-.24*sign(q.y+.0)*smoothstep(.0,.05,abs(q.y))+ .16*sign(q.y)),.4-abs(q.y)); m=max(m,min(.05-abs(q.y),.24-abs(q.x))); } // lightning
        else if(uEmblem<4.5){ float an=atan(q.x,q.y); m=.2+.13*abs(cos(an*2.5))-length(q); m=min(m,length(q)-.06); }      // blossom
        else if(uEmblem<5.5){ float an=mod(atan(q.x,q.y)+.6283,1.2566)-.6283; m=.17-length(q)*cos(an)+ (.19*(1.-abs(an)/.6283)); } // star
        else m=-1.;
        float band=min(.32-vU.y+ .035*sin(vU.x*6.283),1.);
        c=mix(uCloth,uColor,max(aa(m),uEmblem>8.5?1.:aa(band)));
        if(uEmblem<8.5) c=mix(c,uCloth,aa(.012-abs(band-.045)));
        float bt=abs(fract(vU.y*7.+vU.x*.35)-.5); c=mix(c,c*.72,aa(.022-(.5-bt))*.8);       // battens
      #elif PRINT==1
        // a big hibiscus between rows of triangles
        q=(vU-vec2(.5,.52))*vec2(1.15,3.); float an=atan(q.x,q.y), r=length(q), pet=.2+.17*abs(cos(an*2.5));
        float t=abs(fract(vU.x*6.)-.5)*2., rows=max(aa(.075*t-abs(vU.y-.2)-.0+.0),aa(.05*(1.-t)-abs(vU.y-.8)));
        c=mix(uColor,uCloth,max(aa(pet-r),rows)); c=mix(c,mix(uColor,uInk,.25),aa(.022-abs(sin(an*2.5))*r)*aa(pet-r-.05)); c=mix(c,vec3(1.,.82,.25),aa(.075-r));
      #elif PRINT==2
        // wide stripes on white, and a Greek key along the foot
        c=mix(uCloth,uColor,aa(.27-abs(fract(vU.y*3.2+.12)-.5))*step(.2,vU.y));
        vec2 k=vec2(fract(vU.x*6.),(vU.y-.05)/.11); float key=max(max(step(k.x,.16),step(.84,k.y)*step(k.x,.84)),max(step(.68,k.x)*step(k.x,.84)*step(.32,k.y),step(.32,k.y)*step(k.y,.48)*step(.36,k.x)*step(k.x,.84)));
        c=mix(c,uColor,max(key,step(k.y,.12))*step(0.,k.y)*step(k.y,1.));
      #elif PRINT==3
        // longship stripes
        c=mix(uCloth,uColor,aa(.27-abs(fract(vU.x*4.+.25)-.5))); c=mix(c,c*.8,aa(.02-abs(vU.y-.33))+aa(.02-abs(vU.y-.66)));
      #elif PRINT==4
        // an anchor above two reef bands
        q=(vU-vec2(.5,.56))*vec2(1.,2.7);
        float an4=max(max(min(.03-abs(q.x),.3-abs(q.y)),.028-abs(length(q-vec2(0.,.36))-.07)),min(.03-abs(q.y-.2),.17-abs(q.x)));
        an4=max(an4,min(.035-abs(length(q-vec2(0.,-.02))-.28),-.1-q.y)); an4=max(an4,min(.1-abs(abs(q.x)-.26)-abs(q.y+.1),1.));
        c=mix(uColor,uCloth,aa(an4)); c=mix(c,uCloth,max(aa(.012-abs(vU.y-.13)),aa(.012-abs(vU.y-.2))));
      #else
        // skull and crossbones on patched cloth
        q=(vU-vec2(.46,.56))*vec2(1.,2.9); c=uColor;
        vec2 p1=abs(vU-vec2(.78,.27))-vec2(.1,.035),p2=abs(vU-vec2(.2,.83))-vec2(.11,.03); c=mix(c,c*.68,max(aa(-max(p1.x,p1.y*2.9)),aa(-max(p2.x,p2.y*2.9))));
        vec2 a1=vec2(q.x*.8+(q.y+.27)*.6,-q.x*.6+(q.y+.27)*.8),a2=vec2(q.x*.8-(q.y+.27)*.6,q.x*.6+(q.y+.27)*.8);
        float bone=max(min(.045-abs(a1.y),.32-abs(a1.x)),min(.045-abs(a2.y),.32-abs(a2.x))); a1.x=abs(a1.x); a2.x=abs(a2.x); a1.y=abs(a1.y); a2.y=abs(a2.y); bone=max(bone,.06-min(length(a1-vec2(.33,.045)),length(a2-vec2(.33,.045))));
        float skull=max(.25-length(q*vec2(1.,1.1)-vec2(0.,.12)),min(.13-abs(q.x),.13-abs(q.y+.1))); float hole=max(.068-length(vec2(abs(q.x)-.1,q.y-.1)),min(.035-abs(q.x),.04-abs(q.y+.02))); hole=max(hole,min(.012-abs(abs(q.x)-.045),.05-abs(q.y+.18)));
        c=mix(c,uCloth,aa(bone)); c=mix(c,uColor,aa(skull+.03)); c=mix(c,uCloth,aa(skull)); c=mix(c,uInk,aa(hole));
      #endif
        float sh=smoothstep(.62,.66,vU.x+.06*sin(vU.y*20.)); c*=mix(vec3(1.),mix(uShade,vec3(1.),.62),sh*(MODE==1?.6:.8));
        if(MODE==2) c=mix(c,c*vec3(1.12,1.02,.86),smoothstep(.8,.1,vU.x)*.6);
        vec2 b=min(vU,1.-vU)*vec2(4.5,15.); c=mix(uInk,c,aa(min(b.x,b.y)-.09));
        vec3 V=vW-cameraPosition; float s=sunward(V), lit=smoothstep(-.05,.35,abs(dot(normalize(vN),SUN)));
        c=mix(c,c*vec3(1.08,1.02,.92),uGlow*(1.-s)*lit); c=mix(c,c*vec3(1.16,1.02,.74)+uTint*.14,s*(.55+.45*vU.y));   // the sun shines through the cloth
        gl_FragColor=vec4(haze(c,length(V),s),1.); }`,
  });
}

export function makeBoat(style, shared, color, emblem) {
  const make = FLEET[style.shape ?? 0] ?? FLEET[0], MAST = make.mast;
  const root = new THREE.Group(), tilt = new THREE.Group(), ink = outline(shared, style.outline);
  root.add(tilt);
  const add = (geo, col, at = [0, 0, 0], parent = tilt, rot) => {
    const g = new THREE.Group(), m = flat(shared, col);
    g.add(new THREE.Mesh(geo, m), new THREE.Mesh(geo, ink));
    g.position.set(...at); if (rot) g.rotation.set(...rot);
    parent.add(g); return g;
  };
  const cream = '#f3e8cc', dark = '#2a3950', spar = make.spar, [hull, sides, bottom] = hullGeometry(make.bow, make.stern), tube = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 10);
  for (const s of [-1, 1]) {
    for (const [g, m] of [[sides, flat(shared, color)], [bottom, flat(shared, make.bottom)], [hull, ink]]) { const o = new THREE.Mesh(g, m); o.position.x = s * BEAM; tilt.add(o); }
    add(new THREE.BoxGeometry(.6, .05, 6.6), make.rim ?? cream, [s * BEAM, .82, 1.6]);
    add(new THREE.BoxGeometry(.07, 1.5, .5), dark, [s * BEAM, .0, 5.2]);
  }
  for (const z of [-1.6, 3.4]) add(tube(.13, BEAM * 2 + .4), spar, [0, .92, z], tilt, [0, 0, Math.PI / 2]);
  add(new THREE.BoxGeometry(BEAM * 2 - .5, .04, 4.8), make.deck, [0, .88, .9]);
  add(tube(.17, MAST, .09), spar, [0, .9 + MAST / 2, -1.6]);
  add(tube(.07, 5.2), spar, [0, 1, -4.2], tilt, [Math.PI / 2 + .06, 0, 0]);

  const boom = new THREE.Group(); boom.position.set(0, 2.1, -1.45); tilt.add(boom);
  if (make.boom !== false) add(tube(.1, 5.1), spar, [0, -.12, 2.55], boom, [Math.PI / 2, 0, 0]);
  for (const [[z0, y0], [z1, y1]] of make.spars) { const bend = (z, y) => { const a = Math.min(1, Math.max(0, y / 15)) ** 2 * .22; return new THREE.Vector3(z * Math.sin(a), y, z * Math.cos(a)); }, a = bend(z0, y0), b = bend(z1, y1), d = b.clone().sub(a); // the cloth twists towards the top, its spars with it
    const o = add(tube(.09, d.length()), spar, a.clone().add(b).multiplyScalar(.5).toArray(), boom); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
  const cargo = pot(); make.decor(cargo, color); tilt.add(cargo.pour(shared, style.outline * .7));
  const main = sailMaterial(style, shared, color, emblem), jibMat = sailMaterial(style, shared, color, 9);
  boom.add(new THREE.Mesh(mainGeometry(make.sail), main));
  const jib = new THREE.Mesh(sailGeometry(11.5, 3.9, .15, .1, .16), jibMat);
  jib.position.set(0, 1.35, -6.4); jib.rotation.order = 'YXZ'; tilt.add(jib);
  // The big front sail for downwind, and the thin roll it leaves when it is put away.
  const kite = new THREE.Mesh(sailGeometry(14.5, 6.4, .5, 1.9, .34), sailMaterial(style, shared, color, 9)), roll = new THREE.Group();
  kite.position.set(0, 1.3, -6.7); kite.rotation.order = 'YXZ'; tilt.add(kite);
  roll.position.set(0, 1.3, -6.7); roll.rotation.x = .34; tilt.add(roll); add(tube(.13, 14.2, .07), color, [0, 7.1, 0], roll);
  kite.visible = roll.visible = false;

  // Hydrofoils: a strut and a wing under each hull, a smaller pair at the rudders.
  const strut = new THREE.BoxGeometry(.09, 2.5, .62), wing = new THREE.BoxGeometry(1.9, .08, .5), tail = new THREE.BoxGeometry(1.2, .07, .34), foils = new THREE.Group();
  for (const s of [-1, 1]) { add(strut, dark, [s * BEAM, -1.3, -.4], foils); add(wing, dark, [s * (BEAM - .35), -2.5, -.4], foils); add(strut, dark, [s * BEAM, -1.3, 5.2], foils); add(tail, dark, [s * BEAM, -2.5, 5.2], foils); }
  tilt.add(foils); foils.visible = false;

  // Crew on the windward side: helm aft, sail master forward.
  const crew = [[3.4, '#e9b98e'], [1.3, '#c98d62']].map(([z, skin], i) => {
    const c = new THREE.Group(); c.position.set(-BEAM - .15, 1.1, z); tilt.add(c);
    add(new THREE.CapsuleGeometry(.29, .6, 6, 12), make.coat ?? (i ? cream : color), [-.12, .55, 0], c);
    add(new THREE.SphereGeometry(.27, 16, 12), skin, [-.1, 1.32, 0], c);
    make.hat((geo, col, y, x = 0, z = 0, roll = 0) => add(geo, col, [-.1 + x, y, z], c, [0, 0, roll]), i, color);
    add(new THREE.CapsuleGeometry(.1, .7, 4, 8), dark, [.4, .15, -.12], c, [0, 0, 1.25]);
    add(new THREE.CapsuleGeometry(.08, .6, 4, 8), skin, [.25, .75, -.2], c, [0, 0, 1.1]);
    return c;
  });
  const wires = crew.map((c) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 5), flat(shared, dark)); w.position.z = c.position.z; w.visible = false; tilt.add(w); return w; }); // trapeze
  return { root, tilt, boom, crew,
    // sheet: boom angle in radians; luff 0..1 makes the cloth flap; hike 0..1 leans the crew out
    // side: +1 sails to the right, -1 to the left; weight: -1 crew on the left hull .. 1 on the right
    pose({ heel = 0, pitch = 0, sheet = .3, luff = 0, hike = .5, side = 1, weight = -1, front = null, fill = 1, foil = 0, kiteLuff = 0 }) {
      const flip = Math.abs(side) < .12 ? .12 * (Math.sign(side) || 1) : side;
      tilt.rotation.set(pitch, 0, -heel); boom.rotation.y = sheet * side; jib.rotation.set(-.38, (sheet * .8 + .05) * side, 0);
      boom.scale.x = flip * (.35 + .75 * fill); jib.scale.x = flip;   // a well set sail is full, a badly set one hangs flat
      if (front !== null) { // the game: the front sail is either rolled up or set
        jib.visible = false; roll.visible = front < .97; kite.visible = front > .03;
        const open = .12 + .88 * front; kite.scale.set(flip * open, 1, open); kite.rotation.set(-.34, (.5 + sheet * .45) * side, 0);
        kite.material.uniforms.uLuff.value = kiteLuff; foils.visible = foil > .02;
      }
      main.uniforms.uLuff.value = jibMat.uniforms.uLuff.value = luff;
      crew.forEach((c, i) => {
        const w = Math.max(-1, Math.min(1, weight * (i ? 1 : .9)));
        const deck = Math.max(-1, Math.min(1, w / .6)), out = Math.max(0, Math.abs(w) - .6) / .4, s = Math.sign(w); // feet on the rail, then hanging outside it
        c.position.x = deck * (BEAM + .3); c.position.y = 1.1 - .15 * (1 - deck * deck); c.scale.x = w > 0 ? -1 : 1;
        c.rotation.z = -deck * (.1 + hike * .3) - s * out * (1.0 + i * .08);
        const wire = wires[i], lean = c.rotation.z, hx = c.position.x - Math.sin(lean) * 1.1, hy = c.position.y + Math.cos(lean) * 1.1, dx = -hx, dy = 13 - hy;
        wire.visible = out > .05; wire.position.set(hx + dx / 2, hy + dy / 2, c.position.z / 2 - .5); wire.scale.y = Math.hypot(dx, dy); wire.rotation.z = -Math.atan2(dx, dy);
      });
    } };
}

export function makeBuoy(style, shared, color) {
  const g = new THREE.Group(), ink = outline(shared, style.outline);
  const put = (geo, col, y) => { for (const m of [flat(shared, col), ink]) { const x = new THREE.Mesh(geo, m); x.position.y = y; g.add(x); } };
  put(new THREE.CylinderGeometry(.85, 1.25, 3.4, 20), color, 1.3);
  put(new THREE.CylinderGeometry(1.0, 1.08, .6, 20), style.mode === 1 ? '#ffffff' : '#f3e8cc', 1.6);
  put(new THREE.CylinderGeometry(.05, .05, 2.6, 8), '#2a3950', 4.1);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1, 8, 1).translate(.85, 0, 0), flat(shared, color, { side: THREE.DoubleSide }));
  flag.position.y = 4.9; g.add(flag);
  return g;
}
