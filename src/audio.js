// Tiny synthesized sound effects (no audio files needed)
let ctx = null;
let on = true;
let noiseBuf = null;

export function setSound(v) { on = v; }
export function unlockAudio() { ac(); }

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
  levelup() { [392, 523, 659, 784, 1047].forEach((f, i) => tone({ f, t: 0.2, type: 'square', vol: 0.06, delay: i * 0.09 })); },
};
