// Always-listening "ears": detects when someone talks, records it, hands back the clip.
import { getCtx, isBusy } from './audio.js';

export class Ears {
  constructor({ onStart, onClip, onLevel }) {
    this.onStart = onStart; this.onClip = onClip; this.onLevel = onLevel;
    this.on = false; this.paused = false;
  }
  get supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }

  async start() {
    if (this.on) return true;
    const ctx = getCtx();
    if (!ctx || !this.supported) return false;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { return false; }
    if (ctx.state === 'suspended') await ctx.resume();
    this.sr = ctx.sampleRate;
    this.src = ctx.createMediaStreamSource(this.stream);
    this.proc = ctx.createScriptProcessor(2048, 1, 1);
    this.sink = ctx.createGain(); this.sink.gain.value = 0;
    this.src.connect(this.proc); this.proc.connect(this.sink); this.sink.connect(ctx.destination);
    this.floor = 0.006; this.pre = []; this.rec = null; this.silence = 0; this.voiced = 0;
    this.proc.onaudioprocess = e => this.process(e.inputBuffer.getChannelData(0));
    this.on = true;
    return true;
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    try { this.proc.disconnect(); this.src.disconnect(); this.sink.disconnect(); } catch (e) {}
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.rec = null;
  }

  process(input) {
    const chunk = new Float32Array(input);
    let sum = 0;
    for (let i = 0; i < chunk.length; i++) sum += chunk[i] * chunk[i];
    const rms = Math.sqrt(sum / chunk.length);
    const dt = chunk.length / this.sr;
    this.onLevel && this.onLevel(rms);
    // ignore the mic while the parrot itself is making noise (no echo loops)
    if (this.paused || isBusy()) { this.rec = null; this.pre = []; return; }
    if (!this.rec) this.floor = this.floor * 0.97 + Math.min(rms, 0.05) * 0.03;
    const thresh = Math.max(0.018, this.floor * 3.2);
    const loud = rms > thresh;
    if (!this.rec) {
      this.pre.push(chunk);
      if (this.pre.length > 6) this.pre.shift(); // ~0.25s pre-roll
      if (loud) {
        this.rec = [...this.pre]; this.pre = []; this.silence = 0; this.voiced = dt;
        this.onStart && this.onStart();
      }
      return;
    }
    this.rec.push(chunk);
    if (loud) { this.voiced += dt; this.silence = 0; } else this.silence += dt;
    const len = this.rec.length * dt;
    if (this.silence > 0.7 || len > 4.5) {
      const rec = this.rec; this.rec = null;
      if (this.voiced < 0.22) return; // just a bump or click
      // trim trailing silence (keep a little)
      const keep = Math.max(1, rec.length - Math.floor(Math.max(0, this.silence - 0.15) / dt));
      const n = keep * chunk.length;
      const out = new Float32Array(n);
      for (let i = 0; i < keep; i++) out.set(rec[i], i * chunk.length);
      this.onClip && this.onClip(out, this.sr);
    }
  }
}
