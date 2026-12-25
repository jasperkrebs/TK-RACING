// Alle Zeichnungen: Zahnräder, Waren, Rollen, Manometer. Reines SVG, keine Bilddateien.
const n = x => +x.toFixed(1), INK = '#2a1a10';
const polar = (r, a) => `${n(r * Math.cos(a))} ${n(r * Math.sin(a))}`;

// Zahnrad um den Nullpunkt, mit Speichen als Aussparungen (fill-rule evenodd)
export function gear(teeth, r, spokes = 5) {
  const inner = r * (1 - 2.6 / teeth), step = 2 * Math.PI / teeth;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    d += `${i ? 'L' : 'M'}${polar(inner, a - step * .3)}L${polar(r, a - step * .17)}L${polar(r, a + step * .17)}L${polar(inner, a + step * .3)}`;
  }
  d += 'Z';
  const o = inner * .8, h = inner * .36, w = Math.PI / spokes;
  for (let i = 0; i < spokes; i++) {
    const a = i * 2 * w, p = w * .72, q = w * .45;
    d += `M${polar(o, a - p)}A${n(o)} ${n(o)} 0 0 1 ${polar(o, a + p)}L${polar(h, a + q)}A${n(h)} ${n(h)} 0 0 0 ${polar(h, a - q)}Z`;
  }
  const c = inner * .13;
  return `${d}M${n(c)} 0A${n(c)} ${n(c)} 0 1 0 ${n(-c)} 0A${n(c)} ${n(c)} 0 1 0 ${n(c)} 0Z`;
}
const wheel = (x, y, teeth, r, fill, extra = '') => `<g transform="translate(${x} ${y})"><path d="${gear(teeth, r)}" fill="${fill}" fill-rule="evenodd" ${extra}/></g>`;
const rivet = (x, y, r = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f3d48c" stroke="${INK}" stroke-width="1"/>`;

// Farbverläufe, einmal pro Seite
const metal = (id, a, b, c, d) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset=".38" stop-color="${b}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient>`;
const DEFS = metal('brass', '#f6dc98', '#cf9a45', '#e3b863', '#8a5a22') + metal('copper', '#f0b48c', '#b9663c', '#d08256', '#74371d')
  + metal('steel', '#d5d9d4', '#8c9692', '#aab3ae', '#4d5855') + metal('gold', '#fff0b0', '#f2bd3c', '#ffd968', '#b97a14')
  + '<linearGradient id="silk"><stop stop-color="#6f1d40"/><stop offset=".3" stop-color="#c2456f"/><stop offset=".5" stop-color="#8f2a52"/><stop offset=".75" stop-color="#d9628a"/><stop offset="1" stop-color="#6f1d40"/></linearGradient>';

const art = body => `<svg viewBox="0 0 96 96" aria-hidden="true"><g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
export const GOODS = {
  // Barren mit eingeprägtem Zahnrad
  Gold: art(`<path d="M50 20h28l8 20H44z" fill="url(#gold)"/><path d="M10 78l10-34h46l10 34z" fill="url(#gold)"/><path d="M20 44l8-10h44l-6 10z" fill="#ffe9a0"/><path d="M66 44l6-10 14 32-10 12z" fill="#b97a14"/>${wheel(43, 62, 10, 13, '#a86c12', 'stroke="none"')}${rivet(20, 71)}${rivet(66, 71)}`),
  // Stoffballen auf Messingspule
  Seide: art(`<path d="M48 6v84" stroke-width="7"/><path d="M48 7v82" stroke="#e3b863" stroke-width="3"/><path d="M24 24h48v42q-6 6-12 0t-12 0-12 0-12 0z" fill="url(#silk)"/><path d="M60 66q8 8 24 8-3 8-12 10-14 0-18-12z" fill="#d9628a"/><path d="M34 28v34M44 28v36M58 28v35" stroke="#f3a5be" stroke-width="1.6" opacity=".7"/><rect x="16" y="13" width="64" height="11" rx="4" fill="url(#brass)"/>${rivet(25, 18.5)}${rivet(48, 18.5)}${rivet(71, 18.5)}<rect x="20" y="78" width="30" height="8" rx="3" fill="url(#brass)"/>`),
  // Glas mit Ventil und Messingdeckel
  'Gewürze': art(`<path d="M22 34q-6 6-6 16v24q0 14 14 14h36q14 0 14-14V50q0-10-6-16z" fill="#dcebe2"/><path d="M18 58q10-9 20-2t20-3 20 3v18q0 12-12 12H30q-12 0-12-12z" fill="#c4481f"/><path d="M18 71q12-6 24 0t36-2v5q0 12-12 12H30q-12 0-12-12z" fill="#e08a24" stroke="none"/><rect x="20" y="22" width="56" height="13" rx="4" fill="url(#brass)"/><path d="M48 22V11" stroke-width="6"/><path d="M34 9h28" stroke="${INK}" stroke-width="8"/><path d="M34 9h28" stroke="#d08256" stroke-width="4"/>${rivet(29, 28.5)}${rivet(48, 28.5)}${rivet(67, 28.5)}<path d="M25 46v24" stroke="#fff" stroke-width="4" opacity=".75"/><g fill="#5b1c0c" stroke="none"><circle cx="40" cy="64" r="2.4"/><circle cx="54" cy="61" r="2.4"/><circle cx="66" cy="66" r="2.4"/><circle cx="48" cy="78" r="2.4"/></g>`),
  // Zerbrochenes Rad, Sprungfeder, krummes Rohr
  'Gerümpel': art(`<path d="M12 84V62q0-10 10-10h14" fill="none" stroke-width="13"/><path d="M12 84V62q0-10 10-10h14" fill="none" stroke="#b9663c" stroke-width="8"/>${wheel(56, 40, 11, 32, 'url(#steel)')}<path d="M88 12L66 30l6 7-18 10" stroke="#ead9b5" stroke-width="6" fill="none"/><path d="M88 12L66 30l6 7-18 10" stroke-width="1.8" fill="none"/><path d="M42 88l6-14 5 14 6-14 5 14 6-14 5 14 8-12" fill="none" stroke-width="3.4"/>`),
};
export const EMBLEM = {
  'Zöllner': art(`<circle cx="42" cy="42" r="29" fill="url(#brass)"/><circle cx="42" cy="42" r="20" fill="#9fd0c4"/><path d="M30 42q12-14 24 0-12 14-24 0z" fill="#f6ead2"/><circle cx="42" cy="42" r="5" fill="${INK}"/><path d="M64 64l20 20" stroke-width="12"/><path d="M65 65l18 18" stroke="#b9663c" stroke-width="7"/>`),
  'Fälscherin': art(`<path d="M8 32q20-10 40 4 20-14 40-4 2 32-20 34-14 0-20-14-6 14-20 14Q6 64 8 32z" fill="url(#copper)"/><path d="M20 44q10-7 18 2-10 8-18-2zM76 44q-10-7-18 2 10 8 18-2z" fill="${INK}"/>${rivet(48, 42, 3)}<path d="M84 34q10-12 2-26M80 32q4-10-2-20" fill="none" stroke="#e3b863"/>`),
  Diplomat: art(`<path d="M26 14h44l-4 48H30z" fill="#3d2b3f"/><path d="M28.500 46h39l-1.200 14H29.700z" fill="url(#copper)"/><path d="M8 62q40 16 80 0 0 16-40 16T8 62z" fill="#3d2b3f"/>${wheel(60, 51, 10, 14, 'url(#brass)')}`),
  'Händlerin': art(`<path d="M48 12v66M30 84h36" stroke-width="6"/><path d="M48 13v65" stroke="#e3b863" stroke-width="2.500"/><path d="M14 26h68" stroke-width="6"/><path d="M15 26h66" stroke="#e3b863" stroke-width="2.500"/><path d="M18 28L8 56h20zM78 28L68 56h20z" fill="none"/><path d="M4 56h28q-2 13-14 13T4 56zM64 56h28q-2 13-14 13T64 56z" fill="url(#brass)"/>${wheel(48, 26, 9, 12, 'url(#copper)')}`),
  Sammler: art(`<rect x="12" y="40" width="72" height="44" rx="4" fill="#7a4a28"/><path d="M12 42q0-24 24-24h24q24 0 24 24z" fill="#95602f"/><path d="M12 42h72M28 20v64M68 20v64" stroke="#e3b863" stroke-width="5"/><path d="M12 42h72" stroke-width="1.500"/><rect x="38" y="36" width="20" height="20" rx="4" fill="url(#brass)"/><circle cx="48" cy="44" r="3" fill="${INK}"/><path d="M48 45v6"/>`),
  Bankier: art(`<rect x="10" y="12" width="76" height="68" rx="7" fill="url(#steel)"/><path d="M18 80v8M78 80v8" stroke-width="7"/><circle cx="48" cy="46" r="25" fill="url(#brass)"/>${wheel(48, 46, 12, 18, 'url(#copper)')}${rivet(18, 20)}${rivet(78, 20)}${rivet(18, 72)}${rivet(78, 72)}`),
};
export const BACK = `<svg viewBox="0 0 100 148" aria-hidden="true" preserveAspectRatio="none"><rect width="100" height="148" fill="#5e2a1c"/><rect x="7" y="7" width="86" height="134" rx="5" fill="none" stroke="#d5a24d" stroke-width="2"/><rect x="11" y="11" width="78" height="126" rx="3" fill="none" stroke="#d5a24d" stroke-width=".8"/>${wheel(50, 74, 16, 32, 'url(#brass)', `stroke="${INK}"`)}${wheel(50, 26, 10, 14.500, 'url(#copper)', `stroke="${INK}"`)}${wheel(50, 122, 10, 14.500, 'url(#copper)', `stroke="${INK}"`)}</svg>`;
export const COIN = `<svg class="coin" viewBox="-24 -24 48 48" aria-hidden="true"><circle r="22" fill="url(#brass)" stroke="${INK}" stroke-width="2"/><circle r="17" fill="none" stroke="#7c4f1c" stroke-width="1.500" stroke-dasharray="2 2"/><path d="${gear(9, 13)}" fill="#7c4f1c" fill-rule="evenodd"/></svg>`;

// Manometer: Zeiger von -120° bis 120°, rotes Feld am Ende
const arc = (r, a, b) => { const p = d => polar(r, (d - 90) * Math.PI / 180); return `M${p(a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${p(b)}`; };
export const GAUGE = `<svg class="gauge" viewBox="-60 -60 120 120" aria-hidden="true"><circle r="58" fill="url(#brass)" stroke="${INK}" stroke-width="2"/><circle r="47" fill="#f0e2c0" stroke="${INK}" stroke-width="2"/><path d="${arc(38, -120, 79)}" fill="none" stroke="#3d7d70" stroke-width="5"/><path d="${arc(38, 80, 120)}" fill="none" stroke="#b03a22" stroke-width="7"/>`
  + Array.from({ length: 7 }, (_, i) => `<path d="M0-43V-34" stroke="${INK}" stroke-width="2" transform="rotate(${-120 + i * 40})"/>`).join('')
  + Array.from({ length: 8 }, (_, i) => `<circle cy="-52.500" r="2" fill="#7c4f1c" transform="rotate(${i * 45})"/>`).join('')
  + `<g class="needle"><path d="M-3 9L0-36 3 9Z" fill="${INK}"/></g><circle r="6" fill="url(#copper)" stroke="${INK}" stroke-width="1.500"/></svg>`;

// Räderwerk im Hintergrund. Die Räder greifen ineinander: Drehzahl umgekehrt zur Zähnezahl.
const turning = (x, y, teeth, r, fill, dir, phase = 0) => `<g transform="translate(${x} ${y}) rotate(${phase})"><path class="turn" style="animation-duration:${teeth * 2.5}s;animation-direction:${dir > 0 ? 'normal' : 'reverse'}" d="${gear(teeth, r, 6)}" fill="url(#${fill})" fill-rule="evenodd"/></g>`;
const WORKS = `<svg class="works" viewBox="0 0 400 400" aria-hidden="true">${turning(262, 268, 28, 150, 'brass', 1)}${turning(97, 160, 14, 57, 'copper', -1, 5)}${turning(160, 70, 12, 55, 'steel', 1, 9)}</svg>`;
export function decorate(works = true) {
  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS}</defs></svg>${works ? WORKS : ''}`);
}
