// Tiny synthesized sound effects (no audio files needed)
let ctx = null;
let on = true;
let noiseBuf = null;

export function setSound(v) { on = v; }
export function unlockAudio() { ac(); }
export function getCtx() { return ac(); }

// "busy" = the parrot is making a sound, so the ears should ignore the mic
let busyUntil = 0;
export function markBusy(ms) { busyUntil = Math.max(busyUntil, performance.now() + ms); }
export function isBusy() { return performance.now() < busyUntil; }

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noise() {
  const c = ac();
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.6, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}

function tone({ f = 440, f2 = null, t = 0.15, type = 'sine', vol = 0.18, delay = 0, filter = null, q = 1 }) {
  if (!on) return;
  const c = ac(); if (!c) return;
  markBusy((delay + t) * 1000 + 250);
  const now = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, now);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, now + t);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(vol, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + t);
  let node = o;
  if (filter) {
    const bq = c.createBiquadFilter();
    bq.type = 'bandpass'; bq.frequency.value = filter; bq.Q.value = q;
    o.connect(bq); node = bq;
  }
  node.connect(g); g.connect(c.destination);
  o.start(now); o.stop(now + t + 0.05);
}

function burst({ t = 0.1, vol = 0.3, freq = 2000, q = 1, delay = 0, type = 'bandpass' }) {
  if (!on) return;
  const c = ac(); if (!c) return;
  markBusy((delay + t) * 1000 + 250);
  const now = c.currentTime + delay;
  const s = noise();
  const bq = c.createBiquadFilter();
  bq.type = type; bq.frequency.value = freq; bq.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + t);
  s.connect(bq); bq.connect(g); g.connect(c.destination);
  s.start(now); s.stop(now + t + 0.05);
}

export const sfx = {
  squawk() {
    const base = 700 + Math.random() * 300;
    tone({ f: base, f2: base * 1.9, t: 0.12, type: 'sawtooth', vol: 0.12, filter: 1800, q: 2 });
    tone({ f: base * 1.9, f2: base * 0.8, t: 0.22, type: 'sawtooth', vol: 0.12, filter: 1600, q: 2, delay: 0.11 });
  },
  chirp() {
    const b = 1800 + Math.random() * 600;
    tone({ f: b, f2: b * 1.5, t: 0.07, type: 'sine', vol: 0.12 });
    tone({ f: b * 1.2, f2: b * 1.8, t: 0.07, type: 'sine', vol: 0.12, delay: 0.09 });
  },
  giggle() {
    for (let i = 0; i < 4; i++) tone({ f: 1400 + i * 120, f2: 1900 + i * 100, t: 0.06, type: 'triangle', vol: 0.12, delay: i * 0.08 });
  },
  pop() { tone({ f: 500, f2: 1200, t: 0.08, type: 'sine', vol: 0.15 }); },
  tap() { tone({ f: 800, f2: 600, t: 0.05, type: 'triangle', vol: 0.1 }); },
  coin() {
    tone({ f: 988, t: 0.08, type: 'square', vol: 0.07 });
    tone({ f: 1319, t: 0.2, type: 'square', vol: 0.07, delay: 0.08 });
  },
  good() { [523, 659, 784].forEach((f, i) => tone({ f, t: 0.14, type: 'triangle', vol: 0.15, delay: i * 0.08 })); },
  bad() { tone({ f: 300, f2: 180, t: 0.3, type: 'sawtooth', vol: 0.08, filter: 600 }); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ f, t: 0.16, type: 'triangle', vol: 0.15, delay: i * 0.1 })); },
  crunch() { burst({ t: 0.08, vol: 0.25, freq: 3000, q: 0.8 }); burst({ t: 0.06, vol: 0.2, freq: 2200, q: 0.8, delay: 0.07 }); },
  splash() { burst({ t: 0.5, vol: 0.25, freq: 1200, q: 0.5, type: 'lowpass' }); },
  bubble() { tone({ f: 300 + Math.random() * 500, f2: 900 + Math.random() * 600, t: 0.06, type: 'sine', vol: 0.08 }); },
  flap() { for (let i = 0; i < 3; i++) burst({ t: 0.07, vol: 0.18, freq: 600, q: 0.7, delay: i * 0.1, type: 'lowpass' }); },
  note(i) { const fs = [330, 415, 494, 659]; tone({ f: fs[i % 4], t: 0.35, type: 'triangle', vol: 0.18 }); },
  snore() { tone({ f: 120, f2: 90, t: 0.6, type: 'sawtooth', vol: 0.04, filter: 400 }); },
  whistle() {
    const tunes = [[1568, 1976, 2349, 1976], [2093, 1568, 2093, 2637], [1760, 2349, 1760, 1319, 1760]];
    const tune = tunes[Math.floor(Math.random() * tunes.length)];
    tune.forEach((f, i) => tone({ f: f * 0.97, f2: f, t: 0.16, type: 'sine', vol: 0.11, delay: i * 0.17 }));
  },
  levelup() { [392, 523, 659, 784, 1047].forEach((f, i) => tone({ f, t: 0.2, type: 'square', vol: 0.06, delay: i * 0.09 })); },
};

// ---------- Parrot voice: play a recorded clip back squeaky and croaky ----------
let curve = null;
function crunchCurve() {
  if (curve) return curve;
  const n = 1024; curve = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; curve[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); }
  return curve;
}
// returns how long it plays, in seconds
export function parrotVoice(data, sampleRate, { rate = 1.55 + Math.random() * 0.15, delay = 0 } = {}) {
  const c = ac(); if (!c || !data || !data.length) return 0;
  let peak = 0.0001;
  for (let i = 0; i < data.length; i++) { const v = Math.abs(data[i]); if (v > peak) peak = v; }
  const buf = c.createBuffer(1, data.length, sampleRate);
  const ch = buf.getChannelData(0);
  const fade = Math.min(400, data.length >> 3);
  for (let i = 0; i < data.length; i++) {
    let v = data[i];
    if (i < fade) v *= i / fade; else if (i > data.length - fade) v *= (data.length - i) / fade;
    ch[i] = v;
  }
  const src = c.createBufferSource();
  src.buffer = buf; src.playbackRate.value = rate;
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 450;
  const pre = c.createGain(); pre.gain.value = Math.min(8, 0.9 / peak);
  const ws = c.createWaveShaper(); ws.curve = crunchCurve();
  const nasal = c.createBiquadFilter(); nasal.type = 'peaking'; nasal.frequency.value = 2400; nasal.Q.value = 1.4; nasal.gain.value = 9;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
  // fast tremolo = the raspy parrot "rattle"
  const trem = c.createGain(); trem.gain.value = 0.7;
  const lfo = c.createOscillator(); lfo.frequency.value = 32 + Math.random() * 8;
  const depth = c.createGain(); depth.gain.value = 0.3;
  lfo.connect(depth); depth.connect(trem.gain);
  const out = c.createGain(); out.gain.value = on ? 0.55 : 0;
  src.connect(hp); hp.connect(pre); pre.connect(ws); ws.connect(nasal); nasal.connect(lp); lp.connect(trem); trem.connect(out); out.connect(c.destination);
  const start = c.currentTime + delay;
  const dur = data.length / sampleRate / rate;
  src.start(start); lfo.start(start); lfo.stop(start + dur + 0.1);
  markBusy((delay + dur) * 1000 + 600);
  return dur;
}
