// Saved game state (localStorage) + stat decay + missions + levels
const KEY = 'parrotPal.v1';

const DEFAULT = {
  petName: '', kidName: '',
  food: 80, fun: 80, energy: 85, clean: 80,
  coins: 15, xp: 0, level: 1,
  asleep: false,
  words: [], heard: {},
  owned: ['none', 'island'],
  hat: 'none', theme: 'island', palette: 'sunny', custom: null, look: 'real',
  born: Date.now(), last: Date.now(),
  missions: { day: '', list: [], bonus: false },
  streak: 0, lastDone: '',
  best: { catch: 0, simon: 0, quiz: 0, cups: 0 },
  voice: true, sound: true, listen: false,
};

export const STATS = ['food', 'fun', 'energy', 'clean'];

// points lost per hour while awake
const DECAY = { food: 10, fun: 9, energy: 6, clean: 5 };

let store = null;
try { store = window.localStorage; store.setItem('__t', '1'); store.removeItem('__t'); } catch (e) { store = null; }
let memory = null;

export const S = load();

function load() {
  let data = null;
  try { data = JSON.parse((store ? store.getItem(KEY) : memory) || 'null'); } catch (e) { data = null; }
  const s = Object.assign(structuredClone(DEFAULT), data || {});
  s.best = Object.assign({}, DEFAULT.best, s.best || {});
  // offline time: decay gently, never below 10, max 12h counted
  const hours = Math.min(12, Math.max(0, (Date.now() - (s.last || Date.now())) / 3.6e6));
  if (hours > 0.01) tick(s, hours * 3600, true);
  s.last = Date.now();
  return s;
}

export function tick(s, seconds, offline = false) {
  const h = seconds / 3600;
  for (const k of STATS) {
    let d = -DECAY[k] * h;
    if (s.asleep) {
      if (k === 'energy') d = 30 * h;
      else d *= 0.4;
    }
    let v = Math.max(0, Math.min(100, s[k] + d));
    if (offline && d < 0) v = Math.max(v, Math.min(s[k], 10)); // coming back is never too sad
    s[k] = v;
  }
}

let saveTimer = null;
export function save(now = false) {
  S.last = Date.now();
  const write = () => {
    const json = JSON.stringify(S);
    try { if (store) store.setItem(KEY, json); else memory = json; } catch (e) { memory = json; }
  };
  clearTimeout(saveTimer);
  if (now) write(); else saveTimer = setTimeout(write, 400);
}

export function resetAll() {
  try { if (store) store.removeItem(KEY); } catch (e) {}
  memory = null;
}

export function add(stat, n) {
  S[stat] = Math.max(0, Math.min(100, S[stat] + n));
  save();
}

export function mood() {
  return (S.food + S.fun + S.energy + S.clean) / 400;
}

export function xpNeeded(level) { return 40 + level * 30; }

// returns true if levelled up
export function addXp(n) {
  S.xp += n;
  let up = false;
  while (S.xp >= xpNeeded(S.level)) {
    S.xp -= xpNeeded(S.level);
    S.level++;
    S.coins += 10;
    up = true;
  }
  save();
  return up;
}

export function ageDays() {
  return Math.max(0, Math.floor((Date.now() - S.born) / 864e5));
}

// ---------- Daily missions ----------
export const POOL = [
  { id: 'feed3', text: 'Feed {pet} 3 times', ev: 'feed', goal: 3, icon: '🥭' },
  { id: 'bath', text: 'Give {pet} a bubble bath', ev: 'bath', goal: 1, icon: '🛁' },
  { id: 'catch', text: 'Play Fruit Catch', ev: 'play:catch', goal: 1, icon: '🧺' },
  { id: 'catch15', text: 'Catch 15 fruits in one game', ev: 'score:catch', goal: 15, max: true, icon: '🍓' },
  { id: 'simon5', text: 'Reach round 5 in Feather Memory', ev: 'score:simon', goal: 5, max: true, icon: '🪶' },
  { id: 'quiz7', text: 'Get 7 right in Brainy Quiz', ev: 'score:quiz', goal: 7, max: true, icon: '🧠' },
  { id: 'cups3', text: 'Find the seed 3 times in a row', ev: 'score:cups', goal: 3, max: true, icon: '🥥' },
  { id: 'teach', text: 'Teach {pet} something new (say it 3 times)', ev: 'teach', goal: 1, icon: '📖' },
  { id: 'tickle', text: 'Tickle {pet} 5 times', ev: 'tickle', goal: 5, icon: '🤭' },
  { id: 'talk5', text: 'Say 5 things for {pet} to copy', ev: 'talk', goal: 5, icon: '🗣️' },
  { id: 'dance', text: 'Play music so {pet} can dance', ev: 'dance', goal: 1, icon: '💃' },
  { id: 'sleep', text: 'Put {pet} to bed', ev: 'sleep', goal: 1, icon: '😴' },
  { id: 'play2', text: 'Play 2 different games', ev: 'play', goal: 2, icon: '🎮' },
];

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function seeded(seed) {
  let x = 0;
  for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
}

export function ensureMissions() {
  const day = today();
  if (S.missions.day === day && S.missions.list.length) return;
  const rnd = seeded(day + S.petName);
  const pool = [...POOL];
  const list = [];
  while (list.length < 4) {
    const i = Math.floor(rnd() * pool.length);
    const m = pool.splice(i, 1)[0];
    list.push({ id: m.id, progress: 0, done: false, played: [] });
  }
  S.missions = { day, list, bonus: false };
  save();
}

// fire a game event; returns list of newly completed missions
export function emit(ev, value = 1, extra = null) {
  ensureMissions();
  const done = [];
  for (const m of S.missions.list) {
    if (m.done) continue;
    const def = POOL.find(p => p.id === m.id);
    if (!def) continue;
    if (def.id === 'play2' && ev.startsWith('play:')) {
      const g = ev.slice(5);
      if (!m.played.includes(g)) { m.played.push(g); m.progress = m.played.length; }
    } else if (def.ev === ev) {
      if (def.max) m.progress = Math.max(m.progress, value);
      else m.progress += value;
    } else continue;
    if (m.progress >= def.goal) { m.done = true; done.push(def); }
  }
  save();
  return done;
}
