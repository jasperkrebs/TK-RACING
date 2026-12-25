// Small synthesised sounds, no files.
let ctx, out, windGain, windFilter, noise, voices = [];
const CHORD = [220, 277.2, 329.6, 440, 554.4, 659.3];   // one note per boat; together they sound like one chord
export const sound = {
  muted: false,
  start() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .5; const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 12; out.connect(limit).connect(ctx.destination);
    const n = ctx.sampleRate * 3, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < n; i++) { last = last * .97 + (Math.random() * 2 - 1) * .03; d[i] = last * 6; }
    for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[n - 4000 + i] * (1 - i / 4000); // hide the loop point
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopEnd = 3 - 4000 / ctx.sampleRate;
    windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 400; windFilter.Q.value = .5;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    src.connect(windFilter).connect(windGain).connect(out); src.start(); noise = src;
  },
  wind(k) { if (!ctx) return; windGain.gain.setTargetAtTime(.08 + k * .3, ctx.currentTime, .4); windFilter.frequency.setTargetAtTime(280 + k * 420, ctx.currentTime, .4); },
  // One voice per boat, placed left to right like the screens: water, flapping cloth, the hum of a well set sail, foils.
  boats(list) {
    if (!ctx) return;
    const n = list.length, now = ctx.currentTime, vol = 1 / Math.sqrt(n);
    if (voices.length !== n) {
      voices.forEach((v) => { v.osc.forEach((o) => o.stop()); v.pan.disconnect(); noise.disconnect(v.low); noise.disconnect(v.hiss); noise.disconnect(v.cloth); });
      voices = list.map((_, i) => {
        const gain = (to, g = 0) => { const x = ctx.createGain(); x.gain.value = g; x.connect(to); return x; }, filter = (type, f, q, to) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(to); noise.connect(x); return x; };
        const osc = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
        const pan = ctx.createStereoPanner(); pan.pan.value = n > 1 ? (i / (n - 1) * 2 - 1) * .8 : 0; pan.connect(out);
        const water = gain(pan), rush = gain(pan), flap = gain(pan), beat = gain(flap, .5), hum = gain(pan), foil = gain(pan);
        const f = CHORD[i], whip = gain(beat.gain, .5), fan = osc('square', 7.5 + i * .4, whip);
        const oscs = [fan, osc('sine', f, hum), osc('triangle', f * 1.5, gain(hum, .35)), osc('sine', f * 2.005, gain(hum, .4))], whistle = osc('sine', 500, foil);
        return { tuned: oscs.slice(1), pan, water, rush, flap, hum, foil, fan, whistle, osc: [...oscs, whistle], low: filter('lowpass', 500, .4, water), hiss: filter('highpass', 1500, .5, rush), cloth: filter('bandpass', 750, .8, beat), sweet: false, last: -9 };
      });
    }
    list.forEach((b, i) => {
      const v = voices[i], to = (p, x, t = .12) => p.setTargetAtTime(x, now, t), k = Math.min(1, b.speed / 20);
      to(v.water.gain, (.05 + k * .5) * vol * (1 - Math.min(1, b.foil) * .86)); // in the air the water falls silent to(v.low.frequency, 260 + k * 1500);
      to(v.rush.gain, Math.min(1.6, b.turn * k * 3 + k * k * .5 * (1 - Math.min(1, b.foil) * .7) + (b.gust ? .55 : 0) + (b.edge > .2 ? b.edge * 1.3 : 0)) * vol, .12);
      to(v.flap.gain, b.flap * 2.2 * vol, .06); to(v.fan.frequency, 6 + b.flap * 5 + b.wind * .2);
      to(v.hum.gain, Math.pow(Math.max(0, (b.drive - .4) / .6), 2) * (.14 + k * .14) * vol, .12); for (const o of v.tuned) to(o.detune, -350 * (1 - Math.min(1, b.drive)), .08); // the hum rises to its note as the sail finds its angle
      to(v.foil.gain, b.foil * (.02 + k * .045) * vol, .3); to(v.whistle.frequency, 420 + b.speed * 24, .2);
      const sweet = b.drive > .9; // the moment the wind catches the sail
      if (sweet && !v.sweet && now - v.last > 3 && b.speed > 2) { v.last = now; this.tone(CHORD[i], .5, 'sine', .16); this.tone(CHORD[i] * 1.5, .7, 'sine', .14, .09); this.tone(CHORD[i] * 2, 1, 'sine', .12, .18); }
      if (b.drive < .7) v.sweet = false; else if (sweet) v.sweet = true;
    });
  },
  quiet() { this.boats([]); if (windGain) windGain.gain.setTargetAtTime(.05, ctx.currentTime, .4); },
  whoosh(len = 1, up = 1) { // big cloth filling, or a hull lifting or landing
    if (!ctx) return; const t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = .9;
    f.frequency.setValueAtTime(up > 0 ? 250 : 1600, t); f.frequency.exponentialRampToValueAtTime(up > 0 ? 1600 : 200, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.3, t + len * .4); g.gain.linearRampToValueAtTime(0, t + len);
    noise.connect(f).connect(g).connect(out); setTimeout(() => { noise.disconnect(f); g.disconnect(); }, len * 1000 + 200);
  },
  // a short burst of water or cloth from the side of the boat it belongs to
  burst(i, n, { f0, f1, len, vol, type = 'lowpass', q = .7, rise = .012 }) {
    if (!ctx) return; const t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); f.type = type; f.Q.value = q; p.pan.value = n > 1 ? (i / (n - 1) * 2 - 1) * .8 : 0;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.001, t + len);
    noise.connect(f).connect(g).connect(p).connect(out); setTimeout(() => { noise.disconnect(f); p.disconnect(); }, len * 1000 + 200);
  },
  fill(i, n) { this.burst(i, n, { f0: 900, f1: 120, len: .38, vol: 1.5, type: 'bandpass' }); this.tone(105, .32, 'sine', .38, 0, .5); }, // whump
  slam(k, i, n) { this.burst(i, n, { f0: 1100 + k * 900, f1: 180, len: .3 + k * .45, vol: .6 + k * 1.3 }); this.burst(i, n, { f0: 5200, f1: 1800, len: .5 + k * .6, vol: .25 + k * .5, type: 'highpass', rise: .09 }); this.tone(80, .28, 'sine', .2 + k * .3, 0, .5); },
  tone(f, len = .15, type = 'triangle', vol = .3, at = 0, slide = 1) {
    if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * slide, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
  },
  wheel(pick) { this.tone([523, 494, 440, 330, 220][pick], .5, pick > 3 ? 'sawtooth' : 'triangle', .28); this.tone([784, 740, 660, 392, 208][pick], .8, 'triangle', .28, .12); }, // friendly for calm, ominous for extreme
  tick() { this.tone(660, .1); },
  beep(high) { this.tone(high ? 988 : 740, high ? .35 : .14, 'square', .12); },
  horn() { for (const f of [220, 277, 330]) this.tone(f, 1.3, 'sawtooth', .12); },
  gate(flying) { this.tone(587, .18); this.tone(880, .3, 'triangle', .3, .12); if (flying) { this.tone(1175, .45, 'triangle', .24, .22); this.whoosh(.8, 1); } },
  takeoff(i, n) { this.whoosh(1.5, 1); [CHORD[i], CHORD[i] * 1.5, CHORD[i] * 2].forEach((f, k) => this.tone(f, 1.1, 'sine', .1, .12 + k * .16, 1.02)); }, // the hull lets go of the water
  clean() { this.tone(659, .2, 'triangle', .26); this.tone(988, .4, 'triangle', .26, .09); this.whoosh(.7, 1); },
  oops() { this.tone(300, .5, 'triangle', .35, 0, .4); },
  smash() { this.tone(70, .7, 'sine', .5, 0, .35); this.tone(190, .35, 'sawtooth', .16, 0, .4); this.whoosh(.9, -1); [520, 660, 440].forEach((f, k) => this.tone(f, .16, 'triangle', .12, .18 + k * .13, .7)); }, // timber, a splash and a clatter
  bump() { this.tone(110, .18, 'square', .15, 0, .5); },
  win() { [392, 494, 587, 784].forEach((f, i) => this.tone(f, .5, 'triangle', .3, i * .13)); },
  mute() { this.muted = !this.muted; if (out) out.gain.value = this.muted ? 0 : .5; },
};
