// Phone tilt as two plain angles. The "up" direction seen from the phone comes from the
// orientation event and is the same on iPhone and Android (raw motion signs are not).
const DEG = Math.PI / 180;
export const tilt = { up: null, shakes: 0, allowed: null };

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
      tilt.up = [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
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
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
// Turning the phone like a steering wheel, clockwise is +. null while it lies too flat to tell.
export const wheelAngle = () => (tilt.up && Math.hypot(tilt.up[0], tilt.up[1]) > .3 ? -Math.atan2(tilt.up[0], tilt.up[1]) : null);
// Tipping the phone's right edge down is +.
export const leanAngle = () => (tilt.up ? Math.asin(Math.max(-1, Math.min(1, -tilt.up[0]))) : null);
// Angle from the centre, in -1..1, with a small dead zone and finer control in the middle.
export function shape(angle, centre, full) {
  const x = Math.max(-1, Math.min(1, wrap(angle - centre) / (full * DEG))), m = Math.max(0, Math.abs(x) - .05) / .95;
  return Math.sign(x) * Math.pow(m, 1.25);
}
