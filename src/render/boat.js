import * as THREE from 'three';
import { COMMON, flat, outline, rgb } from './materials.js';

const BEAM = 2.1, MAST = 17;

function hullGeometry() { // lofted: a deep V that lifts into a sharp bow at -z
  const S = 28, R = 12, pos = [], idx = [];
  for (let i = 0; i <= S; i++) {
    const t = i / S, z = 5 - t * 10.4, w = .48 * Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), .7) * (.78 + .22 * Math.min(1, t * 4)) + .012;
    const top = .72 + .5 * Math.pow(t, 2.4), keel = -.5 + .75 * Math.pow(t, 5);
    for (let j = 0; j <= R; j++) {
      const a = (j / R) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      pos.push(w * Math.sign(s) * Math.pow(Math.abs(s), .7), c > 0 ? top + c * .06 : top + (top - keel) * c, z);
      if (i < S && j < R) { const p = i * (R + 1) + j, q = p + R + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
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

function sailMaterial(style, shared, color, emblem) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: { MODE: style.mode },
    uniforms: { ...shared, uColor: { value: rgb(color) }, uCloth: { value: rgb(style.mode === 1 ? '#ffffff' : '#f6ecd2') }, uEmblem: { value: emblem }, uLuff: { value: 0 } },
    vertexShader: `uniform float uTime,uLuff; varying vec2 vU; varying vec3 vN,vW; void main(){ vU=uv; vec3 p=position;
      p.x+=sin(uv.x*9.-uTime*13.+uv.y*5.)*uv.x*uLuff*.5; vN=normalize(mat3(modelMatrix)*normal);
      vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `${COMMON} uniform vec3 uColor,uCloth; uniform float uEmblem; varying vec2 vU; varying vec3 vN,vW;
      void main(){ vec2 q=(vU-vec2(.47,.6))*vec2(1.,3.4);
        float m;
        if(uEmblem<.5) m=.33-length(q);                                                    // sun
        else if(uEmblem<1.5) m=min(.34-length(q),length(q-vec2(.14,.1))-.27);              // moon
        else if(uEmblem<2.5) m=min(min(q.y+.3,.34-q.y),.42-abs(q.x)-(q.y+.3)*.62);        // mountain
        else if(uEmblem<3.5){ float k=abs(q.y)*.55-.02; m=min(.105-abs(q.x+q.y*.3-.24*sign(q.y+.0)*smoothstep(.0,.05,abs(q.y))+ .16*sign(q.y)),.4-abs(q.y)); m=max(m,min(.05-abs(q.y),.24-abs(q.x))); } // lightning
        else if(uEmblem<4.5){ float an=atan(q.x,q.y); m=.2+.13*abs(cos(an*2.5))-length(q); m=min(m,length(q)-.06); }      // blossom
        else if(uEmblem<5.5){ float an=mod(atan(q.x,q.y)+.6283,1.2566)-.6283; m=.17-length(q)*cos(an)+ (.19*(1.-abs(an)/.6283)); } // star
        else m=-1.;
        float band=min(.32-vU.y+ .035*sin(vU.x*6.283),1.);
        vec3 c=mix(uCloth,uColor,max(aa(m),uEmblem>8.5?1.:aa(band)));
        if(uEmblem<8.5) c=mix(c,uCloth,aa(.012-abs(band-.045)));
        float bt=abs(fract(vU.y*7.+vU.x*.35)-.5); c=mix(c,c*.72,aa(.022-(.5-bt))*.8);       // battens
        float sh=smoothstep(.62,.66,vU.x+.06*sin(vU.y*20.)); c*=mix(vec3(1.),mix(uShade,vec3(1.),.62),sh*(MODE==1?.6:.8));
        if(MODE==2) c=mix(c,c*vec3(1.12,1.02,.86),smoothstep(.8,.1,vU.x)*.6);
        vec2 b=min(vU,1.-vU)*vec2(4.5,15.); c=mix(uInk,c,aa(min(b.x,b.y)-.09));
        vec3 V=vW-cameraPosition; float s=sunward(V), lit=smoothstep(-.05,.35,abs(dot(normalize(vN),SUN)));
        c=mix(c,c*vec3(1.08,1.02,.92),uGlow*(1.-s)*lit); c=mix(c,c*vec3(1.16,1.02,.74)+uTint*.14,s*(.55+.45*vU.y));   // the sun shines through the cloth
        gl_FragColor=vec4(haze(c,length(V),s),1.); }`,
  });
}

export function makeBoat(style, shared, color, emblem) {
  const root = new THREE.Group(), tilt = new THREE.Group(), ink = outline(shared, style.outline);
  root.add(tilt);
  const add = (geo, col, at = [0, 0, 0], parent = tilt, rot) => {
    const g = new THREE.Group(), m = flat(shared, col);
    g.add(new THREE.Mesh(geo, m), new THREE.Mesh(geo, ink));
    g.position.set(...at); if (rot) g.rotation.set(...rot);
    parent.add(g); return g;
  };
  const cream = style.mode === 1 ? '#ffffff' : '#f3e8cc', dark = style.mode === 1 ? '#34506b' : '#2a3950';
  const hull = hullGeometry(), tube = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 10);
  for (const s of [-1, 1]) {
    add(hull, color, [s * BEAM, 0, 0]);
    add(new THREE.BoxGeometry(.6, .05, 6.6), cream, [s * BEAM, .82, 1.6]);
    add(new THREE.BoxGeometry(.07, 1.5, .5), dark, [s * BEAM, .0, 5.2]);
  }
  for (const z of [-1.6, 3.4]) add(tube(.13, BEAM * 2 + .4), dark, [0, .92, z], tilt, [0, 0, Math.PI / 2]);
  add(new THREE.BoxGeometry(BEAM * 2 - .5, .04, 4.8), style.mode === 1 ? '#5b7d99' : '#51647a', [0, .88, .9]);
  add(tube(.17, MAST, .09), dark, [0, .9 + MAST / 2, -1.6]);
  add(tube(.07, 5.2), dark, [0, 1, -4.2], tilt, [Math.PI / 2 + .06, 0, 0]);

  const boom = new THREE.Group(); boom.position.set(0, 2.1, -1.45); tilt.add(boom);
  add(tube(.1, 5.1), dark, [0, -.12, 2.55], boom, [Math.PI / 2, 0, 0]);
  const main = sailMaterial(style, shared, color, emblem), jibMat = sailMaterial(style, shared, color, 9);
  boom.add(new THREE.Mesh(sailGeometry(MAST - 1.8, 4.9, 1.5, 1.0, .13), main));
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
    add(new THREE.CapsuleGeometry(.29, .6, 6, 12), i ? cream : color, [-.12, .55, 0], c);
    add(new THREE.SphereGeometry(.27, 16, 12), skin, [-.1, 1.32, 0], c);
    add(new THREE.SphereGeometry(.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), i ? color : cream, [-.1, 1.38, 0], c);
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
