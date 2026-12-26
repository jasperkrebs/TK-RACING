// Phone tilt as two plain angles. The "up" direction seen from the phone comes from the
// orientation event and is the same on iPhone and Android (raw motion signs are not).
// Both angles are measured against gravity: an upright phone always steers straight, there is no centre that could be set wrongly.
const DEG = Math.PI / 180;
export const tilt = { up: null, at: 0, shakes: 0, allowed: null };
export const mustAsk = () => typeof window.DeviceOrientationEvent?.requestPermission === 'function';

// Must run directly inside a tap: iPhones only ask then.
export async function askTilt() {
  const ask = (E) => (typeof E?.requestPermission === 'function' ? E.requestPermission().catch(() => 'denied') : 'granted');
  const [a] = await Promise.all([ask(window.DeviceOrientationEvent), ask(window.DeviceMotionEvent)]);
  tilt.allowed = a === 'granted' && 'DeviceOrientationEvent' in window;
  if (tilt.allowed && !tilt.on) {
    tilt.on = true;
    addEventListener('deviceorientation', (e) => {
      if (e.beta === null || e.gamma === null) return;
      const b = e.beta * DEG, g = e.gamma * DEG;
      tilt.up = [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)]; tilt.at = performance.now();
    });
    let last = 0;
    addEventListener('devicemotion', (e) => {
      const a = e.acceleration?.x != null ? e.acceleration : null, g = e.accelerationIncludingGravity;
      const m = a ? Math.hypot(a.x, a.y, a.z) : g?.x != null ? Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81) : 0;
      if (m > 11 && e.timeStamp - last > 130) { last = e.timeStamp; tilt.shakes++; }
    });
  }
  return tilt.allowed;
}
// Tipping the phone's right edge down is +.
export const leanAngle = (up = tilt.up) => (up ? Math.asin(Math.max(-1, Math.min(1, -up[0]))) : null);
// Turning the phone like a steering wheel, clockwise is +. The flatter it is held, the less a turn can be told
// from noise; there, tipping it to the side takes over, without a jump in between.
export function wheelAngle(up = tilt.up) {
  if (!up) return null;
  const t = Math.max(0, Math.min(1, (Math.hypot(up[0], up[1]) - .35) / .35)), k = t * t * (3 - 2 * t), lean = leanAngle(up);
  return k ? lean + (Math.atan2(-up[0], Math.max(up[1], 0)) - lean) * k : lean;
}
// An angle as -1..1, with a small dead zone. bend above 1 gives finer control in the middle.
export const STEERING = { direct: [50, 1, .025], calm: [58, 1.2, .04] }; // direct answers every small turn of the phone, calm forgives them
export function shape(angle, full, bend = 1.35, dead = .05) {
  const x = Math.max(-1, Math.min(1, angle / (full * DEG))), m = Math.max(0, Math.abs(x) - dead) / (1 - dead);
  return Math.sign(x) * Math.pow(m, bend);
}
