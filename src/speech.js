// Text-to-speech in a squeaky parrot voice + optional speech recognition
import { markBusy } from './audio.js';
let voiceOn = true;
let voice = null;
const synth = window.speechSynthesis;

export function setVoice(v) { voiceOn = v; if (!v && synth) synth.cancel(); }
export const ttsSupported = !!synth;

function pickVoice() {
  if (!synth) return;
  const vs = synth.getVoices().filter(v => /^en/i.test(v.lang));
  const prefer = ['Samantha', 'Karen', 'Moira', 'Tessa', 'Google US English', 'Microsoft Aria', 'Microsoft Jenny', 'Microsoft Zira'];
  for (const p of prefer) { const v = vs.find(x => x.name.includes(p)); if (v) { voice = v; return; } }
  voice = vs.find(v => /en-US/i.test(v.lang)) || vs[0] || null;
}
if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }

function clean(text) {
  return text
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\*[^*]+\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// say(text, {onstart, onend}) — always calls onend eventually
export function say(text, { onstart, onend } = {}) {
  const spoken = clean(text);
  const fallbackMs = 900 + spoken.length * 55;
  let done = false;
  const finish = () => { if (done) return; done = true; onend && onend(); };
  if (!voiceOn || !synth || !spoken) {
    onstart && onstart();
    setTimeout(finish, Math.min(fallbackMs, 5000));
    return;
  }
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(spoken);
    if (voice) u.voice = voice;
    u.pitch = 2; u.rate = 1.12; u.volume = 1;
    markBusy(fallbackMs + 800);
    u.onstart = () => onstart && onstart();
    u.onend = () => { markBusy(600); finish(); }; u.onerror = finish;
    synth.speak(u);
    setTimeout(finish, fallbackMs + 4000); // safety net
    // some browsers never fire onstart
    setTimeout(() => { if (!done) onstart && onstart(); }, 150);
  } catch (e) {
    onstart && onstart();
    setTimeout(finish, fallbackMs);
  }
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const micSupported = !!SR;

export function listen(onResult, onEnd) {
  if (!SR) return null;
  const r = new SR();
  r.lang = 'en-US';
  r.interimResults = false;
  r.maxAlternatives = 1;
  r.onresult = e => { const t = e.results[0][0].transcript; onResult(t); };
  r.onend = () => onEnd && onEnd();
  r.onerror = () => onEnd && onEnd();
  try { if (synth) synth.cancel(); r.start(); } catch (e) { onEnd && onEnd(); return null; }
  return r;
}
