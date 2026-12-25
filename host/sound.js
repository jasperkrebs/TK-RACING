// Small synthesised sounds, no files.
let ctx, out, windGain, windFilter;
export const sound = {
  muted: false,
  start() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination);
    const n = ctx.sampleRate * 3, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < n; i++) { last = last * .97 + (Math.random() * 2 - 1) * .03; d[i] = last * 6; }
    for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[n - 4000 + i] * (1 - i / 4000); // hide the loop point
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = 3 - 4000 / ctx.sampleRate;
    windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 400; windFilter.Q.value = .5;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(windFilter).connect(windGain).connect(out); src.start();
  },
  wind(k) { if (!ctx) return; windGain.gain.setTargetAtTime(.08 + k * .3, ctx.currentTime, .4); windFilter.frequency.setTargetAtTime(280 + k * 420, ctx.currentTime, .4); },
  tone(f, len = .15, type = 'triangle', vol = .3, at = 0, slide = 1) {
    if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * slide, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
  },
  tick() { this.tone(660, .1); },
  horn() { for (const f of [220, 277, 330]) this.tone(f, 1.3, 'sawtooth', .12); },
  gate() { this.tone(587, .18); this.tone(880, .3, 'triangle', .3, .12); },
  oops() { this.tone(300, .5, 'triangle', .35, 0, .4); },
  bump() { this.tone(110, .18, 'square', .15, 0, .5); },
  win() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, .5, 'triangle', .3, i * .13)); },
  mute() { this.muted = !this.muted; if (out) out.gain.value = this.muted ? 0 : .5; },
};
