// Two wheels of fortune before every race: one for the wind, one for the sea.
import { L, WIND_TEXT, SEA_TEXT } from '../src/text.js';

const FIELDS = 5, STEP = 360 / FIELDS, NS = 'viewBox="-110 -110 220 220"';
const COLORS = ['#9fc0bd', '#5f9aa6', '#e0a030', '#d9702f', '#a82a1c'], INK = ['#14243d', '#14243d', '#14243d', '#fff', '#fff'];
const at = (deg, r) => [Math.sin(deg * Math.PI / 180) * r, -Math.cos(deg * Math.PI / 180) * r].map((v) => v.toFixed(1)).join(' ');
const face = (words) => words.map((w, i) => `<path d="M0 0L${at(i * STEP - STEP / 2, 100)}A100 100 0 0 1 ${at(i * STEP + STEP / 2, 100)}Z" fill="${COLORS[i]}"/><text transform="rotate(${i * STEP}) translate(0 -68)" fill="${INK[i]}">${w}</text>`).join('');
const wheel = (id, title, words) => `<figure><figcaption>${title}</figcaption><svg ${NS} class="wheel" data-wheel="${id === 'wheelWind' ? 0 : 1}" role="img" aria-label="${title}"><g id="${id}">${face(words)}<circle r="17" class="hub"/></g><path class="pin" d="M-11 -109H11L0 -84Z"/></svg><b id="${id}Is"></b></figure>`;
export const wheelsHtml = () => wheel('wheelWind', L('Wind', 'Wind'), WIND_TEXT) + wheel('wheelSea', L('Waves', 'Wellen'), SEA_TEXT);

// The angle is worked out from the time, so the page around the wheels may be redrawn while they spin.
export class Spin {
  constructor(now, random = Math.random) {
    this.t0 = now; this.picks = [0, 1].map(() => Math.floor(random() * FIELDS));
    this.secs = [3.6, 5]; this.ends = this.picks.map((p, i) => 360 * (5 + i * 2) - p * STEP + (random() - .5) * STEP * .7); this.fields = [0, 0];
  }
  angle(i, now) { const k = Math.min(1, Math.max(0, (now - this.t0) / 1000 / this.secs[i])); return this.ends[i] * (1 - (1 - k) ** 3); }
  stopped(i, now) { return now - this.t0 >= this.secs[i] * 1000; }
  // how many field borders went past the pin since the last call
  ticks(now) { let n = 0; this.ends.forEach((_, i) => { const f = Math.floor(this.angle(i, now) / STEP + .5); if (f !== this.fields[i]) n++; this.fields[i] = f; }); return n; }
}
// Turning a wheel by hand: angle(): how far it is turned now, field(): what would be under the pin.
export const fieldAt = (angle) => ((Math.round(-angle / STEP) % FIELDS) + FIELDS) % FIELDS;
// The finger's direction seen from the middle of the wheel, in degrees clockwise.
export const fingerAt = (svg, e) => { const r = svg.getBoundingClientRect(); return Math.atan2(e.clientY - r.y - r.height / 2, e.clientX - r.x - r.width / 2) * 180 / Math.PI; };
// spin: the wheels in motion, or null; picks: where each stands when it is still (null = not set yet); hand: { i, angle } while someone turns one
export function drawWheels(spin, picks, now, hand = null) {
  ['wheelWind', 'wheelSea'].forEach((id, i) => {
    const g = document.getElementById(id); if (!g) return;
    const held = hand?.i === i, still = picks[i];
    g.setAttribute('transform', `rotate(${spin ? spin.angle(i, now) : held ? hand.angle : still !== null ? -still * STEP : 0})`);
    const is = document.getElementById(`${id}Is`), pick = spin ? (spin.stopped(i, now) ? spin.picks[i] : null) : held ? fieldAt(hand.angle) : still, text = pick === null ? '?' : [WIND_TEXT, SEA_TEXT][i][pick];
    if (is.textContent !== text) is.textContent = text;
  });
}
