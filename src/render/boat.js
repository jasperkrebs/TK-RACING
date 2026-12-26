import * as THREE from 'three';
import { COMMON, flat, outline, rgb } from './materials.js';
import { ACCENT, CARBON, LOOKS, WHITE } from './fleet.js';
import { pot } from './scenery.js';

// A body lofted from stern to bow, see fleet.js. Four meshes: all of it (for the ink), the painted sides, the bottom and the deck.
function hullGeometry({ z: [z0, z1], half, deck, keel, rake }) {
  const S = 36, R = 24, pos = [], parts = [[], [], []];
  for (let i = 0; i <= S; i++) {
    const t = i / S, w = half(t) + .012, top = deck(t), low = Math.min(top - .04, keel(t));
    for (let j = 0; j <= R; j++) {
      const a = (j / R) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = c > 0 ? top + c * .07 : top + (top - low) * c;
      pos.push(w * Math.sign(s) * Math.pow(Math.abs(s), .55), y, z0 + (z1 - z0) * t - rake * Math.pow(t, 7) * (c > 0 ? 0 : -c));
      if (i < S && j < R) { const p = i * (R + 1) + j, q = p + R + 1, m = Math.cos((j + .5) / R * Math.PI * 2); parts[m > 0 ? 2 : m < -.72 ? 1 : 0].push(p, p + 1, q, q, p + 1, q + 1); }
    }
  }
  const stern = pos.length / 3; pos.push(0, (deck(0) + keel(0)) / 2, z0); for (let j = 0; j < R; j++) parts[0].push(stern, j + 1, j); // the transom
  const make = (idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  return [make(parts.flat()), ...parts.map(make)];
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

// A main sail in the cut of the class: see fleet.js.
function mainGeometry({ edge, y }) {
  const g = new THREE.PlaneGeometry(1, 1, 20, 84), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i), [a, b] = edge(v), twist = v * v * .22, z = a + (b - a) * u, x = Math.sin(Math.PI * Math.pow(u, .75)) * .13 * (b - a) * (.6 + .4 * Math.sin(Math.PI * v));
    p.setXYZ(i, x * Math.cos(twist) + z * Math.sin(twist), y(u, v), z * Math.cos(twist) - x * Math.sin(twist)); }
  g.computeVertexNormals(); return g;
}

function sailMaterial(style, shared, color, emblem, print = 1) { // PRINT: the cloth of the class. emblem 0..5: the team's sign, 9: front sail, 10: jib
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: { MODE: style.mode, PRINT: print },
    uniforms: { ...shared, uColor: { value: rgb(color) }, uCloth: { value: rgb(style.mode === 1 ? '#ffffff' : '#f6ecd2') }, uAccent: { value: rgb(ACCENT[style.shape ?? 0]) }, uEmblem: { value: emblem }, uLuff: { value: 0 } },
    vertexShader: `uniform float uTime,uLuff; varying vec2 vU; varying vec3 vN,vW; void main(){ vU=uv; vec3 p=position;
      p.x+=sin(uv.x*9.-uTime*13.+uv.y*5.)*uv.x*uLuff*.5; vN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} uniform vec3 uColor,uCloth,uAccent; uniform float uEmblem; varying vec2 vU; varying vec3 vN,vW;
      void main(){ vec2 q=(vU-vec2(.47,.6))*vec2(1.,3.4);
        vec3 c;
        float m;
        if(uEmblem<.5) m=.33-length(q);                                                    // sun
        else if(uEmblem<1.5) m=min(.34-length(q),length(q-vec2(.14,.1))-.27);              // moon
        else if(uEmblem<2.5) m=min(min(q.y+.3,.34-q.y),.42-abs(q.x)-(q.y+.3)*.62);        // mountain
        else if(uEmblem<3.5){ float k=abs(q.y)*.55-.02; m=min(.105-abs(q.x+q.y*.3-.24*sign(q.y+.0)*smoothstep(.0,.05,abs(q.y))+ .16*sign(q.y)),.4-abs(q.y)); m=max(m,min(.05-abs(q.y),.24-abs(q.x))); } // lightning
        else if(uEmblem<4.5){ float an=atan(q.x,q.y); m=.2+.13*abs(cos(an*2.5))-length(q); m=min(m,length(q)-.06); }      // blossom
        else if(uEmblem<5.5){ float an=mod(atan(q.x,q.y)+.6283,1.2566)-.6283; m=.17-length(q)*cos(an)+ (.19*(1.-abs(an)/.6283)); } // star
        else m=-1.;
        // panels: thin seams that fan out from the corners, as on moulded racing sails
        float fan=atan(vU.y+.12,1.08-vU.x), seam=aa(.035-abs(fract(fan*9.)-.5))*.5+aa(.03-abs(fract(vU.y*6.+vU.x*.5)-.5))*.5, slope=vU.y+vU.x*.42;
      #if PRINT==0
        c=mix(vec3(.25,.29,.35),vec3(.42,.47,.54),seam); float team=max(aa(.52-slope),aa(vU.y-.87)), line=aa(.018-abs(slope-.56));   // black sail, America's Cup
      #elif PRINT==1
        c=mix(uCloth,uCloth*.8,seam); float team=aa(slope-.98), line=aa(.016-abs(slope-.93));                                          // white with the team's colour on top
      #elif PRINT==2
        c=mix(vec3(.80,.88,.91),vec3(.6,.71,.78),seam); float zig=vU.y+abs(vU.x-.5)*.5, team=aa(.42-zig), line=aa(.017-abs(zig-.46)); // clear film with a chevron
      #else
        c=mix(uColor,uColor*.8,seam); float team=0., line=aa(.02-abs(slope-.4))+aa(.012-abs(slope-.45)); c=mix(c,vec3(.23,.27,.33),aa(.38-slope)); // all in the team's colour over a black foot
      #endif
        if(uEmblem<8.5){ c=mix(mix(c,uColor,team),uAccent,min(1.,line));
          float ground=aa(m+.045); vec3 sign=PRINT==3||PRINT==0?uCloth:uColor; if(PRINT==1||PRINT==2) c=mix(c,uCloth,ground); else c=mix(c,PRINT==3?uColor:vec3(.25,.29,.35),ground); c=mix(c,sign,aa(m)); }
        else if(uEmblem<9.5){ c=mix(uColor,uColor*.82,seam); c=mix(c,uCloth,aa(.09-abs(slope-.72))); c=mix(c,uAccent,aa(.02-abs(slope-.86))); }
        float sh=smoothstep(.62,.66,vU.x+.06*sin(vU.y*20.)); c*=mix(vec3(1.),mix(uShade,vec3(1.),.62),sh*(MODE==1?.6:.8));
        if(MODE==2) c=mix(c,c*vec3(1.12,1.02,.86),smoothstep(.8,.1,vU.x)*.6);
        vec2 b=min(vU,1.-vU)*vec2(4.5,15.); c=mix(uInk,c,aa(min(b.x,b.y)-.09));
        vec3 V=vW-cameraPosition; float s=sunward(V), lit=smoothstep(-.05,.35,abs(dot(normalize(vN),SUN)));
        c=mix(c,c*vec3(1.08,1.02,.92),uGlow*(1.-s)*lit); c=mix(c,c*vec3(1.16,1.02,.74)+uTint*.14,s*(.55+.45*vU.y));   // the sun shines through the cloth
        gl_FragColor=vec4(haze(c,length(V),s),1.); }`,
  });
}

export function makeBoat(style, shared, color, emblem, kind = 'nacra17') {
  const make = LOOKS[kind], MAST = make.mast, accent = ACCENT[style.shape ?? 0];
  const root = new THREE.Group(), tilt = new THREE.Group(), ink = outline(shared, style.outline);
  root.add(tilt);
  const add = (geo, col, at = [0, 0, 0], parent = tilt, rot) => {
    const g = new THREE.Group(), m = flat(shared, col);
    g.add(new THREE.Mesh(geo, m), new THREE.Mesh(geo, ink));
    g.position.set(...at); if (rot) g.rotation.set(...rot);
    parent.add(g); return g;
  };
  const dark = '#2a3950', tube = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 10), box = (...a) => new THREE.BoxGeometry(...a);
  for (const h of make.hulls) { const [all, sides, bottom, deck] = hullGeometry(h);
    for (const [g, m] of [[sides, flat(shared, color)], [bottom, flat(shared, make.bottom)], [deck, flat(shared, make.deck)], [all, ink]]) { const o = new THREE.Mesh(g, m); o.position.x = h.x; tilt.add(o); } }
  const cargo = pot(); make.decor(cargo, color, accent); tilt.add(cargo.pour(shared, style.outline * .7));
  add(tube(.17, MAST, .09), CARBON, [0, .9 + MAST / 2, -1.6]);

  const boom = new THREE.Group(); boom.position.set(0, make.foot, -1.45); tilt.add(boom);
  if (kind !== 'ac40') { const l = make.sail.edge(0)[1] + .1; add(tube(.1, l), CARBON, [0, -.12, l / 2], boom, [Math.PI / 2, 0, 0]); }
  const main = sailMaterial(style, shared, color, emblem, make.print), jibMat = sailMaterial(style, shared, color, 10, make.print);
  boom.add(new THREE.Mesh(mainGeometry(make.sail), main));
  const stay = (s) => -Math.atan2(-1.7 - s.z, s.h); // leans back to the mast
  const jib = new THREE.Mesh(sailGeometry(make.jib.h, make.jib.foot, .25, .1, .14), jibMat);
  jib.position.set(0, make.jib.y, make.jib.z); jib.rotation.order = 'YXZ'; tilt.add(jib);
  // The big front sail for downwind, and the thin roll it leaves when it is put away. The AC40 has none.
  const k = make.kite ?? { y: 1.3, z: -6.7, h: 14.5, foot: 6.4 }, kite = new THREE.Mesh(k.round ? sailGeometry(k.h, k.foot, .9, 2.6, .5) : sailGeometry(k.h, k.foot, .5, 1.9, .34), sailMaterial(style, shared, color, 9, make.print)), roll = new THREE.Group();
  kite.position.set(0, k.y, k.z); kite.rotation.order = 'YXZ'; tilt.add(kite);
  roll.position.set(0, k.y, k.z); roll.rotation.x = -stay(k); tilt.add(roll); add(tube(.13, k.h, .07), color, [0, k.h / 2, 0], roll);
  kite.visible = roll.visible = false;

  // What is under the water, or just above it.
  const foils = new THREE.Group(), arms = []; let keel = null; tilt.add(foils);
  if (kind === 'nacra17') for (const s of [-1, 1]) { // curved boards that turn inwards, and T-shaped rudders
    add(box(.09, 1.9, .6), dark, [s * 2.1, -1, -.4], foils); add(box(.09, 1.3, .55), dark, [s * 1.78, -2.15, -.4], foils, [0, 0, -s * .6]); add(box(1.1, .08, .5), dark, [s * .95, -2.62, -.4], foils);
    add(box(.08, 2.6, .5), dark, [s * 2.1, -1.2, 5.1], foils); add(box(1.3, .07, .34), dark, [s * 2.1, -2.5, 5.1], foils); }
  else if (kind === 'ac40') {
    for (const s of [-1, 1]) { const arm = new THREE.Group(); arm.position.set(s * 1.25, .45, -.7); tilt.add(arm); arms.push([s, arm]);
      add(new THREE.SphereGeometry(.34, 14, 10), CARBON, [0, 0, 0], arm); add(box(.2, 3.1, .62), CARBON, [0, -1.55, 0], arm); add(new THREE.SphereGeometry(1, 12, 8).scale(.2, .2, 1), color, [0, -3.1, 0], arm); add(box(2.5, .1, .5), accent, [0, -3.1, 0], arm); }
    add(box(.1, 3, .5), dark, [0, -1.3, 5.3], foils); add(box(1.7, .08, .36), dark, [0, -2.75, 5.3], foils);
  } else if (kind === '49er' || kind === '470') { add(box(.09, 2.2, .75), WHITE, [0, -1.3, -.5], foils); add(box(.08, 1.5, .5), WHITE, [0, -.6, 5.05], foils); }
  else {
    for (const s of [-1, 1]) { // long foils that swing out and up again, like a moustache
      const arc = new THREE.CatmullRomCurve3([[1.9, .55], [2.9, -.15], [3.9, -.45], [4.7, .15], [5, 1.35]].map(([x, y]) => new THREE.Vector3(s * x, y, -.9)));
      const g = new THREE.TubeGeometry(arc, 22, .13, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -.9 + (p.getZ(i) + .9) * 3); g.computeVertexNormals(); add(g, accent, [0, 0, 0]);
      add(box(.09, 1.7, .5), dark, [s * 1.45, -.8, 5.7], foils, [0, 0, s * .2]); }
    keel = new THREE.Group(); keel.position.set(0, -.2, .3); tilt.add(keel); add(box(.14, 2.8, .7), dark, [0, -1.4, 0], keel); add(new THREE.SphereGeometry(1, 12, 8).scale(.34, .3, 1.3), CARBON, [0, -2.9, 0], keel); // the keel swings to the windward side
  }

  // Crew on the windward side: helm aft, sail master forward. On the AC40 four helmets look out of the cockpits.
  const pod = make.crew === 'pod', crew = (pod ? [[-1, 3.2], [-1, 1.4], [1, 3.2], [1, 1.4]] : [[-1, 3.4], [-1, 1.3]]).map(([x, z], i) => {
    const c = new THREE.Group(), skin = ['#e9b98e', '#c98d62'][i % 2], kit = make.crew === 'rail' ? '#f0632f' : i % 2 ? WHITE : color; c.position.set(x * make.rail, 1.1, z); tilt.add(c);
    if (!pod) { add(new THREE.CapsuleGeometry(.29, .6, 6, 12), kit, [-.12, .55, 0], c); add(box(.5, .5, .44), CARBON, [-.12, .62, 0], c); // a buoyancy vest over the suit
      add(new THREE.CapsuleGeometry(.1, .7, 4, 8), dark, [.4, .15, -.12], c, [0, 0, 1.25]); add(new THREE.CapsuleGeometry(.08, .6, 4, 8), kit, [.25, .75, -.2], c, [0, 0, 1.1]); }
    const y = pod ? .42 : 1.32, at = pod ? 0 : -.1;
    add(new THREE.SphereGeometry(.26, 16, 12), skin, [at, y, 0], c); add(new THREE.SphereGeometry(.33, 16, 9, 0, Math.PI * 2, 0, Math.PI * .56), pod || i % 2 === 0 ? color : WHITE, [at, y + .03, .02], c); add(box(.5, .1, .1), CARBON, [at, y + .02, -.27], c); // helmet and visor
    if (pod) add(new THREE.CapsuleGeometry(.27, .2, 4, 10), CARBON, [0, .02, 0], c);
    return c;
  });
  const wires = make.crew !== 'wire' && make.crew !== 'one' ? [] : crew.map((c, i) => { if (make.crew === 'one' && i === 0) return null; const w = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 5), flat(shared, dark)); w.position.z = c.position.z; w.visible = false; tilt.add(w); return w; }); // trapeze
  return { root, tilt, boom, crew,
    // sheet: boom angle in radians; luff 0..1 makes the cloth flap; hike 0..1 leans the crew out
    // side: +1 sails to the right, -1 to the left; weight: -1 crew on the left hull .. 1 on the right
    pose({ heel = 0, pitch = 0, sheet = .3, luff = 0, hike = .5, side = 1, weight = -1, front = null, fill = 1, foil = 0, kiteLuff = 0 }) {
      const flip = Math.abs(side) < .12 ? .12 * (Math.sign(side) || 1) : side;
      tilt.rotation.set(pitch, 0, -heel); boom.rotation.y = sheet * side; jib.rotation.set(stay(make.jib), (sheet * .8 + .05) * side, 0);
      boom.scale.x = flip * (.35 + .75 * fill); jib.scale.x = flip;   // a well set sail is full, a badly set one hangs flat
      if (front !== null) { // the game: the front sail is either rolled up or set
        jib.visible = front < .5; roll.visible = !!make.kite && front < .97; kite.visible = front > .03;
        const open = .12 + .88 * front; kite.scale.set(flip * open, 1, open); kite.rotation.set(stay(k), (.5 + sheet * .45) * side, 0);
        kite.material.uniforms.uLuff.value = kiteLuff; foils.visible = foil > .02 || Math.abs(heel) > .5;
      }
      main.uniforms.uLuff.value = jibMat.uniforms.uLuff.value = luff;
      for (const [s, arm] of arms) { const up = Math.max(0, Math.min(1, (1 - s * side) / 2)); arm.rotation.z = s * (.3 + up * (1.45 - .55 * Math.max(0, weight * s))); } // the windward foil is lifted; leaning out lowers it to the side as a counterweight
      if (keel) keel.rotation.z = weight * .6;
      if (pod) { crew.forEach((c, i) => { const s = i < 2 ? -1 : 1; c.position.y = 1.1 + .14 * Math.max(-1, Math.min(1, weight * s * 2)); c.rotation.z = -weight * .25; }); return; }
      crew.forEach((c, i) => {
        const w = Math.max(-1, Math.min(1, weight * (i ? 1 : .9)));
        const deck = Math.max(-1, Math.min(1, w / .6)), out = Math.max(0, Math.abs(w) - .6) / .4, s = Math.sign(w); // feet on the rail, then hanging outside it
        c.position.x = deck * make.rail; c.position.y = (make.crew === 'rail' ? 1.5 : 1.1) - .15 * (1 - deck * deck); c.scale.x = w > 0 ? -1 : 1;
        c.rotation.z = -deck * (.1 + hike * .3) - s * out * (wires[i] ? 1.0 + i * .08 : .45);
        const wire = wires[i]; if (!wire) return; const lean = c.rotation.z, hx = c.position.x - Math.sin(lean) * 1.1, hy = c.position.y + Math.cos(lean) * 1.1, dx = -hx, dy = 13 - hy;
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
