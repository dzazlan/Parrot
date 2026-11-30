import * as THREE from 'three';
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js';
import { sfx, setSound, unlockAudio, parrotVoice } from './audio.js';
import { Ears } from './ears.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { say, setVoice, micSupported, listen } from './speech.js';
import { S, STATS, tick, save, add, mood, addXp, xpNeeded, ageDays, emit, ensureMissions, POOL, resetAll } from './state.js';
import { mimic, tidy, noise, NOISE } from './brain.js';
import { CartoonParrot, PALETTES, SWATCHES } from './cartoon.js';
import { World, THEMES, HATS, makeHat } from './world.js';
import { GAMES } from './games.js';

const $ = s => document.querySelector(s);
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const params = new URLSearchParams(location.search);

// ---------------- three.js setup ----------------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: params.has('test') });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.18; }
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 1000);
const world = new World(scene);
const target = new THREE.Vector3(0, 3.0, 1.5);
const camGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3(0, 3.0, 1.5), lookNow = new THREE.Vector3(0, 3.0, 1.5);
let camInit = false;
const camOff = new THREE.Vector3(); let tyRel = 3;
const followPt = new THREE.Vector3(0, 0, 2.4), _fp = new THREE.Vector3();
function followGoals() {
  lookGoal.set(followPt.x * 0.85, followPt.y + tyRel, followPt.z - 0.9);
  camGoal.copy(lookGoal).add(camOff);
}

function resize() {
  const w = window.innerWidth, hgt = window.innerHeight;
  renderer.setSize(w, hgt, false);
  camera.aspect = w / hgt;
  const tanH = Math.tan((camera.fov / 2) * Math.PI / 180) * 2;
  // fit the parrot (world y -2.5..10) between the top bar and the dock
  const topPx = 125, dock = document.getElementById('dock');
  const card = document.querySelector('#sheet:not(.hidden) .sheet-card');
  const botPx = card ? Math.min(card.offsetHeight, hgt * 0.62) : (dock && dock.offsetHeight ? dock.offsetHeight : 110) + 10;
  const band = Math.max(150, hgt - topPx - botPx);
  const V = Math.max(12.5 * hgt / band, 15 / camera.aspect);
  const d = V / tanH;
  const cb = (topPx + hgt - botPx) / 2;
  target.y = 3.75 - (hgt / 2 - cb) * (V / hgt);
  const ang = 22 * Math.PI / 180;
  camOff.set(Math.sin(ang) * d, d * 0.13, Math.cos(ang) * d);
  tyRel = target.y;
  followGoals();
  if (!camInit) { camInit = true; camera.position.copy(camGoal); lookNow.copy(lookGoal); }
  camera.lookAt(lookNow);
  camera.updateProjectionMatrix();
}
function easeCamera(dt) {
  if (parrot && !arOn) { _fp.copy(parrot.base); _fp.y -= 4.6 * parrot.p.flip; followPt.lerp(_fp, Math.min(1, dt * 2.2)); }
  followGoals();
  const k = Math.min(1, dt * 4);
  camera.position.lerp(camGoal, k); lookNow.lerp(lookGoal, k);
  camera.lookAt(lookNow);
}
window.addEventListener('resize', resize);
resize();

let parrot = null;
const holder = new THREE.Group();
scene.add(holder);
const clock = new THREE.Clock();

// ---------------- create the parrot ----------------
parrot = new CartoonParrot();
holder.add(parrot.obj);
parrot.world = world;
parrot.stats = S;
parrot.onEvent = name => {
  switch (name) {
    case 'takeoff': sfx.flap(); if (Math.random() < 0.4) sfx.squawk(); break;
    case 'land': sfx.tap(); break;
    case 'crunch': sfx.crunch(); add('food', 1.5); break;
    case 'sip': sfx.bubble(); break;
    case 'splash': {
      sfx.splash(); add('clean', 3);
      const q = headScreen(-1.5);
      for (let i = 0; i < 4; i++) fx('💦', q.x + (Math.random() - 0.5) * 90, q.y, { dx: (Math.random() - 0.5) * 120, dy: -60 - Math.random() * 60, size: 26, dur: 0.9 });
      break;
    }
    case 'giggle': sfx.giggle(); break;
    case 'whistle': sfx.whistle(); break;
    case 'music': sfx.win(); break;
    case 'ruffle': sfx.flap(); break;
    case 'ball': sfx.pop(); add('fun', 1.5); break;
  }
};
applyLooks();
parrot.sleeping = S.asleep;
world.setNight(S.asleep);
$('#loadbar i').style.width = '100%';
$('#loadtext').textContent = 'Ready!';
if (params.has('test')) setTimeout(() => startGame(true), 50);
else { const btn = $('#playbtn'); btn.classList.remove('hidden'); btn.onclick = () => startGame(false); }

function currentColors() { return Object.assign({}, PALETTES[S.palette] || PALETTES.sunny, S.custom || {}); }
function applyLooks() {
  world.setTheme(S.theme);
  parrot.setStyle(S.look);
  parrot.setColors(currentColors());
  parrot.setAccessory(makeHat(S.hat));
}

// ---------------- speech & bubble ----------------
const bubble = $('#bubble');
let bubbleUntil = 0;
const speakQ = [];
let speakingNow = false;

function speak(text, opts = {}) {
  speakQ.push({ text, ...opts });
  if (!speakingNow) nextSpeak();
}
function nextSpeak() {
  const item = speakQ.shift();
  if (!item) { speakingNow = false; return; }
  speakingNow = true;
  bubble.innerHTML = item.text;
  bubble.classList.add('show');
  bubbleUntil = Infinity;
  if (item.log !== false) logChat('pet', item.text);
  if (item.emote) {
    (sfx[item.sound || 'squawk'] || sfx.squawk)();
    if (parrot) parrot.speaking = true;
    setTimeout(() => { if (parrot) parrot.speaking = false; }, 450);
    setTimeout(() => { bubbleUntil = performance.now() + 1500; item.after && item.after(); nextSpeak(); }, 700);
    return;
  }
  if (!item.quiet) sfx.squawk();
  say(item.text, {
    onstart: () => { if (parrot) parrot.speaking = true; },
    onend: () => {
      if (parrot) parrot.speaking = false;
      bubbleUntil = performance.now() + 1800;
      item.after && item.after();
      setTimeout(nextSpeak, 250);
    },
  });
}
function hideBubbleSoon() { bubbleUntil = performance.now(); }
// parrot noises / emoji moods — never spoken like a person
function emote(text, sound = 'squawk', after) { speak(text, { emote: true, log: false, sound, after }); }

// ---------------- floating fx ----------------
const fxLayer = $('#fx');
const v3 = new THREE.Vector3();
function toScreen(v) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
}
function headScreen(up = 0) {
  if (!parrot) return { x: innerWidth / 2, y: innerHeight / 2 };
  parrot.headWorld(v3); v3.y += up;
  return toScreen(v3);
}
function fx(emoji, x, y, { dx = 0, dy = -120, dur = 1.4, size = 34, delay = 0 } = {}) {
  const e = h('div', 'fx', emoji);
  e.style.left = x + 'px'; e.style.top = y + 'px';
  e.style.fontSize = size + 'px';
  e.style.setProperty('--dx', dx + 'px'); e.style.setProperty('--dy', dy + 'px');
  e.style.animationDuration = dur + 's'; e.style.animationDelay = delay + 's';
  fxLayer.appendChild(e);
  setTimeout(() => e.remove(), (dur + delay) * 1000 + 100);
}
function hearts(n = 4, em = '❤️') {
  const p = headScreen(1);
  for (let i = 0; i < n; i++) fx(em, p.x + (Math.random() - 0.5) * 80, p.y, { dx: (Math.random() - 0.5) * 80, dy: -100 - Math.random() * 80, delay: i * 0.12 });
}
function confetti() {
  const em = ['🎉', '⭐', '✨', '🎊', '🪶', '💖'];
  for (let i = 0; i < 26; i++) fx(pick(em), Math.random() * innerWidth, -20, { dx: (Math.random() - 0.5) * 120, dy: innerHeight * (0.6 + Math.random() * 0.4), dur: 2 + Math.random(), delay: Math.random() * 0.6, size: 28 + Math.random() * 16 });
}
let toastTimer;
function toast(html) {
  const t = $('#toast');
  t.innerHTML = html; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------------- rewards ----------------
function reward({ coins = 0, xp = 0, why = '' } = {}) {
  if (coins) { S.coins += coins; sfx.coin(); }
  if (coins || why) toast(`${why}${coins ? ` <b>+${coins} 🪙</b>` : ''}`);
  if (xp && addXp(xp)) {
    setTimeout(() => {
      sfx.levelup(); confetti(); parrot && parrot.play('flap', 1.6);
      toast(`🎉 Level up! ${S.petName} is now level ${S.level}! <b>+10 🪙</b>`);
      emote('🎉 SQUAWK SQUAWK! 🎉');
    }, 900);
  }
  save(); renderHud();
}
function event(ev, value = 1) {
  const done = emit(ev, value);
  done.forEach((m, i) => setTimeout(() => {
    reward({ coins: 5, xp: 10, why: `${m.icon} Mission done!` });
    confetti();
    checkAllMissions();
  }, 600 + i * 1200));
  renderMissionsBadge();
}
function checkAllMissions() {
  if (S.missions.bonus || !S.missions.list.every(m => m.done)) return;
  S.missions.bonus = true;
  const yesterday = new Date(Date.now() - 864e5);
  const yk = `${yesterday.getFullYear()}-${yesterday.getMonth() + 1}-${yesterday.getDate()}`;
  S.streak = S.lastDone === yk ? S.streak + 1 : 1;
  S.lastDone = S.missions.day;
  setTimeout(() => {
    reward({ coins: 15, xp: 25, why: `🏆 All missions done! Streak: ${S.streak} day${S.streak > 1 ? 's' : ''}!` });
    sfx.win(); confetti();
    parrot && parrot.play('dance', 3);
    emote('🏆 SQUAWK!! 🏆');
  }, 1500);
}

// ---------------- HUD ----------------
const ICON = { food: '🍎', fun: '🎈', energy: '⚡', clean: '🫧' };
function renderHud() {
  $('#petName').textContent = S.petName || 'Parrot';
  $('#lvl').textContent = S.level;
  $('#xp').style.width = Math.round((S.xp / xpNeeded(S.level)) * 100) + '%';
  $('#coins').textContent = S.coins;
  for (const k of STATS) {
    const el = $(`#st-${k}`);
    el.querySelector('i').style.width = S[k] + '%';
    el.classList.toggle('low', S[k] < 25);
    el.querySelector('i').style.background = S[k] < 25 ? '#ff5b6e' : S[k] < 55 ? '#ffc23d' : '#48d67c';
  }
  $('#btnSleep').innerHTML = S.asleep ? '<span>☀️</span>Wake' : '<span>😴</span>Sleep';
}
function renderMissionsBadge() {
  ensureMissions();
  const left = S.missions.list.filter(m => !m.done).length;
  const b = $('#mbadge');
  b.textContent = left; b.classList.toggle('hidden', left === 0);
}

// ---------------- sheet (bottom panel) ----------------
const sheet = $('#sheet');
let sheetName = null;
function openSheet(name, title, build) {
  sheetName = name;
  sheet.querySelector('h2').innerHTML = title;
  const body = sheet.querySelector('.body');
  body.innerHTML = '';
  build(body);
  sheet.classList.remove('hidden');
  sfx.pop();
  requestAnimationFrame(resize);
}
function closeSheet() { sheet.classList.add('hidden'); sheetName = null; resize(); }
sheet.querySelector('.x').onclick = closeSheet;
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });

function needAwake() {
  if (!S.asleep) return true;
  toast(`😴 Shhh... ${esc(S.petName)} is sleeping. Tap ☀️ Wake first!`);
  sfx.snore();
  return false;
}

// ---------------- FEED ----------------
const FOODS = [
  { e: '🥭', name: 'Mango', food: 25, fun: 6, fav: true },
  { e: '🍌', name: 'Banana', food: 20, fun: 3 },
  { e: '🌻', name: 'Seeds', food: 15, energy: 4 },
  { e: '🥥', name: 'Coconut', food: 22, fun: 2 },
  { e: '🍓', name: 'Berries', food: 14, fun: 5 },
  { e: '🥕', name: 'Carrot', food: 12, energy: 6 },
  { e: '🍪', name: 'Treat', food: 8, fun: 14, cost: 3 },
  { e: '💧', name: 'Water', food: 5, energy: 3 },
];
function openFeed() {
  if (!needAwake()) return;
  openSheet('feed', '🍽️ Feed ' + S.petName, body => {
    const g = h('div', 'grid');
    for (const f of FOODS) {
      const b = h('button', 'tile', `<span class="em">${f.e}</span><span>${f.name}</span>${f.cost ? `<small>${f.cost} 🪙</small>` : ''}`);
      b.onclick = ev => feed(f, b);
      g.appendChild(b);
    }
    body.appendChild(g);
  });
}
let lastFeed = 0;
function feed(f, btn) {
  if (performance.now() - lastFeed < 1300) return;
  if (S.food >= 97 && f.name !== 'Water') {
    emote(noise('full')); toast(`${esc(S.petName)} is full!`);
    parrot.play('shake', 0.6);
    return;
  }
  if (f.cost) {
    if (S.coins < f.cost) { toast('Need more 🪙 for treats — play games to earn coins!'); return; }
    S.coins -= f.cost;
  }
  lastFeed = performance.now();
  parrot.attention(4);
  const r = btn.getBoundingClientRect();
  const end = headScreen(0);
  const e = h('div', 'fly', f.e);
  e.style.left = r.left + r.width / 2 + 'px'; e.style.top = r.top + r.height / 2 + 'px';
  document.body.appendChild(e);
  requestAnimationFrame(() => { e.style.transform = `translate(${end.x - r.left - r.width / 2}px, ${end.y - r.top - r.height / 2}px) scale(0.6)`; });
  setTimeout(() => {
    e.remove();
    parrot.play('eat', 1.4);
    sfx.crunch(); setTimeout(sfx.crunch, 350); setTimeout(sfx.crunch, 700);
    add('food', f.food); if (f.fun) add('fun', f.fun); if (f.energy) add('energy', f.energy);
    renderHud();
    setTimeout(() => {
      hearts(f.fav ? 5 : 3, f.fav ? '💖' : '❤️');
      emote(noise(f.fav ? 'fav' : 'yum'), 'chirp');
      event('feed');
      reward({ xp: 4 });
    }, 1400);
  }, 520);
}

// ---------------- TALK ----------------
const chatLog = [];
function logChat(who, text) {
  chatLog.push({ who, text });
  if (chatLog.length > 40) chatLog.shift();
  const box = $('#chatlog');
  if (box) { box.appendChild(chatLine(who, text)); box.scrollTop = box.scrollHeight; }
}
function chatLine(who, text) { return h('div', 'msg ' + who, text); }

function openTalk() {
  if (!needAwake()) return;
  openSheet('talk', `🗣️ Say something to ${esc(S.petName)}`, body => {
    const lc = h('button', 'listencard' + (ears.on ? ' on' : ''), ears.on
      ? `<span class="em">👂</span><span><b>${esc(S.petName)} is listening!</b><small>Just talk out loud — ${esc(S.petName)} copies your voice. Tap to stop.</small></span>`
      : `<span class="em">🎤</span><span><b>Turn on listening</b><small>Then just talk — ${esc(S.petName)} copies your voice like a real parrot!</small></span>`);
    lc.onclick = async () => { await toggleEars(); openTalk(); };
    body.appendChild(lc);
    body.appendChild(h('p', 'note', `Or type something below. Say the same thing <b>3 times</b> and ${esc(S.petName)} will remember it.`));
    const log = h('div', 'chatlog'); log.id = 'chatlog';
    chatLog.forEach(m => log.appendChild(chatLine(m.who, m.text)));
    const chips = h('div', 'chips');
    const quick = ['Hello!', 'Pretty bird!', 'I love you!', 'Ha ha ha!', `${S.petName}!`, 'Good morning!'];
    for (const text of quick) {
      const c = h('button', 'chip', esc(text));
      c.onclick = () => sendTalk(text);
      chips.appendChild(c);
    }
    const music = h('button', 'chip', '🎵 Play music');
    music.onclick = playMusic;
    chips.appendChild(music);
    const row = h('form', 'talkrow');
    row.innerHTML = `<input id="talkin" maxlength="80" autocomplete="off" placeholder="Type something..." enterkeyhint="send"><button class="send" type="submit">➤</button>`;
    if (micSupported) {
      const mic = h('button', 'mic', '🎤'); mic.type = 'button';
      mic.onclick = () => {
        mic.classList.add('on');
        const r = listen(t => { sendTalk(t); }, () => mic.classList.remove('on'));
        if (!r) mic.classList.remove('on');
      };
      row.prepend(mic);
    }
    row.onsubmit = e => {
      e.preventDefault();
      const inp = $('#talkin');
      const v = inp.value.trim(); inp.value = '';
      if (v) sendTalk(v);
    };
    body.append(log, chips, row);
    if (S.words.length) body.appendChild(h('div', 'words', `<b>${esc(S.petName)} can say:</b> ${S.words.map(w => `<span>${esc(w)}</span>`).join('')}`));
    setTimeout(() => { log.scrollTop = log.scrollHeight; }, 30);
  });
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function playMusic() {
  if (!needAwake()) return;
  sfx.win(); setTimeout(sfx.win, 700); setTimeout(sfx.win, 1400);
  parrot.play('dance', 3.5);
  emote('🎵 Squawk-a-doodle! 🎶', 'chirp');
  event('dance'); add('fun', 4); renderHud();
}

// emoji mood for the stat pills / idle (no human words)
function feeling() {
  const low = STATS.filter(k => S[k] < 35);
  if (!low.length) return noise('happy');
  const m = { food: NOISE.hungry, fun: NOISE.bored, energy: NOISE.sleepy, clean: NOISE.dirty };
  return m[low[0]];
}

let talkCount = 0;
function sendTalk(text) {
  if (!needAwake()) return;
  const said = tidy(text);
  if (!said) return;
  logChat('kid', esc(said));
  parrot.attention(3);
  event('talk');
  if (++talkCount % 3 === 0) add('fun', 3);
  const r = mimic(said);
  if (r.rude) { parrot.play('ruffle', 0.8); emote(noise('rude')); toast("🙈 Parrots copy everything — let's use kind words!"); return; }
  doAction(pick(['hop', 'tilt', 'ruffle', null]));
  speak(esc(r.text));
  // hearing the same thing 3 times teaches it
  const key = said.toLowerCase();
  S.heard = S.heard || {};
  S.heard[key] = (S.heard[key] || 0) + 1;
  const keys = Object.keys(S.heard);
  if (keys.length > 200) delete S.heard[keys[0]];
  if (S.heard[key] >= 3 && !S.words.some(w => w.toLowerCase() === key)) {
    S.words.push(said); if (S.words.length > 60) S.words.shift();
    setTimeout(() => {
      parrot.play('flap', 1.4); sfx.good(); hearts(5, '⭐');
      toast(`📖 ${esc(S.petName)} learned “${esc(said)}”!`);
      event('teach'); reward({ xp: 8 });
      if (sheetName === 'talk') openTalk();
    }, 1200);
  }
  save(); renderHud();
}
function doAction(a) {
  if (!a || !parrot) return;
  if (a === 'dance') { parrot.play('dance', 3.2); sfx.squawk(); }
  else if (a === 'flap') { parrot.play('flap', 1.4); sfx.flap(); }
  else if (a === 'hop') parrot.play('hop', 0.55);
  else if (a === 'tilt') parrot.play('tilt', 1.2);
  else if (a === 'ruffle') { parrot.play('ruffle', 0.8); sfx.squawk(); }
}

// ---------------- GAMES ----------------
function openGames() {
  if (!needAwake()) return;
  openSheet('games', '🎮 Play with ' + S.petName, body => {
    const list = h('div', 'gamelist');
    for (const [key, g] of Object.entries(GAMES)) {
      const b = h('button', 'gamecard', `<span class="em">${g.icon}</span><span class="t"><b>${g.name}</b><small>${g.desc}</small></span><span class="best">🏅 ${S.best[key] || 0}</span>`);
      b.onclick = () => startMini(key);
      list.appendChild(b);
    }
    body.appendChild(list);
    if (S.energy < 15) body.appendChild(h('p', 'note', `⚡ ${S.petName} is very tired. A nap would help!`));
  });
}
let cleanupGame = null;
function startMini(key) {
  if (S.energy < 8) { closeSheet(); emote(NOISE.sleepy, 'snore'); toast(`${esc(S.petName)} is too sleepy to play. Try a nap! 😴`); return; }
  closeSheet();
  const g = GAMES[key];
  const ov = $('#game');
  ov.classList.remove('hidden');
  ov.querySelector('.g-title').innerHTML = `${g.icon} ${g.name}`;
  const box = ov.querySelector('.g-box');
  box.innerHTML = '';
  const hud = ov.querySelector('.g-hud');
  let ended = false;
  const api = {
    petName: S.petName,
    hud: html => { hud.innerHTML = html; },
    say: () => {},
    event: ev => { if (ev === 'quizRight') addXp(1); },
    end: (score, coins, msg) => {
      if (ended) return; ended = true;
      const best = score > (S.best[key] || 0);
      if (best) S.best[key] = score;
      add('energy', -8); add('fun', 18); add('food', -4);
      event('play:' + key);
      event('score:' + key, score);
      showResult(box, g, score, coins, msg, best, key);
    },
  };
  sfx.pop();
  cleanupGame = g.run(box, api);
}
function showResult(box, g, score, coins, msg, best, key) {
  if (cleanupGame) { cleanupGame(); cleanupGame = null; }
  sfx.win();
  const r = h('div', 'result', `
    <div class="big">${score >= 5 ? '🏆' : score >= 2 ? '⭐' : '🌱'}</div>
    <h3>${msg}</h3>
    <p>Score: <b>${score}</b>${best ? ' &nbsp;🎉 New best!' : ''}</p>
    <p class="earn">+${coins} 🪙</p>
    <div class="rowbtns"><button class="btn again">Play again</button><button class="btn alt done">Done</button></div>`);
  box.innerHTML = ''; box.appendChild(r);
  r.querySelector('.again').onclick = () => startMini(key);
  r.querySelector('.done').onclick = closeGame;
  reward({ coins, xp: 6 + Math.min(14, score), why: `${g.icon} ${g.name}!` });
  parrot.play('dance', 2.5);
}
function closeGame() {
  if (cleanupGame) { cleanupGame(); cleanupGame = null; }
  $('#game').classList.add('hidden');
  window.speechSynthesis && window.speechSynthesis.cancel();
  setTimeout(() => emote(noise('happy')), 300);
}
$('#game .g-close').onclick = closeGame;

// ---------------- BATH ----------------
let bathing = false, bathProg = 0, lastScrub = 0;
function startBath() {
  if (!needAwake()) return;
  closeSheet();
  bathing = true; bathProg = 0;
  parrot.attention(60);
  document.body.classList.add('bathing');
  $('#bathbar i').style.width = '0%';
  emote(noise('bath'), 'bubble'); toast(`🧽 Rub ${esc(S.petName)} with the sponge!`);
}
function scrub(x, y) {
  const now = performance.now();
  if (now - lastScrub < 45) return;
  const c = headScreen(-3);
  const dist = Math.hypot(x - c.x, y - c.y);
  const reach = Math.min(innerWidth, innerHeight) * 0.28;
  $('#sponge').style.transform = `translate(${x - 30}px, ${y - 30}px)`;
  if (dist > reach) return;
  lastScrub = now;
  bathProg = Math.min(100, bathProg + 1.6);
  $('#bathbar i').style.width = bathProg + '%';
  if (Math.random() < 0.6) { fx('🫧', x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 40, { dy: -60 - Math.random() * 60, dx: (Math.random() - 0.5) * 60, size: 22 + Math.random() * 26, dur: 1.2 }); sfx.bubble(); }
  if (Math.random() < 0.05) { sfx.giggle(); parrot.play('ruffle', 0.5); }
  if (bathProg >= 100) rinse();
}
function rinse() {
  bathing = false;
  parrot.pauseUntil = parrot.t + 4;
  document.body.classList.remove('bathing');
  sfx.splash();
  for (let i = 0; i < 30; i++) fx('💧', innerWidth * 0.2 + Math.random() * innerWidth * 0.6, -30, { dy: innerHeight * 0.7, dur: 1 + Math.random() * 0.5, delay: Math.random() * 0.6, size: 24 });
  setTimeout(() => {
    parrot.play('shake', 1.5); sfx.flap();
    setTimeout(() => {
      S.clean = 100; save(); renderHud();
      hearts(6, '✨');
      emote(noise('clean'), 'chirp');
      event('bath'); reward({ xp: 8 });
    }, 1500);
  }, 900);
}
$('#bathdone').onclick = () => { bathing = false; parrot.pauseUntil = parrot.t + 1; document.body.classList.remove('bathing'); };

// ---------------- SLEEP ----------------
function toggleSleep() {
  closeSheet();
  if (!S.asleep) {
    if (S.energy > 85) { emote('🙅 Squawk!'); toast(`${esc(S.petName)} isn't sleepy yet!`); parrot.play('hop', 0.5); return; }
    S.asleep = true; parrot.sleeping = true; world.setNight(true);
    emote(noise('sleep'), 'snore');
    event('sleep');
  } else {
    wake(true);
  }
  save(); renderHud();
}
function wake(byKid) {
  S.asleep = false; parrot.sleeping = false; world.setNight(false);
  parrot.play('flap', 1.2); sfx.squawk();
  emote(noise('wake'));
  save(); renderHud();
}

// ---------------- MISSIONS ----------------
function openMissions() {
  ensureMissions();
  openSheet('missions', '⭐ Today’s Missions', body => {
    const list = h('div', 'missions');
    for (const m of S.missions.list) {
      const def = POOL.find(p => p.id === m.id);
      const pct = Math.min(100, (m.progress / def.goal) * 100);
      list.appendChild(h('div', 'mission' + (m.done ? ' done' : ''), `
        <span class="em">${m.done ? '✅' : def.icon}</span>
        <span class="t"><b>${def.text.replace('{pet}', esc(S.petName))}</b>
        <span class="bar"><i style="width:${pct}%"></i></span></span>
        <span class="p">${Math.min(m.progress, def.goal)}/${def.goal}</span>`));
    }
    body.appendChild(list);
    body.appendChild(h('p', 'note', `Each mission: <b>+5 🪙</b>. Finish all 4 for a <b>+15 🪙</b> bonus!<br>🔥 Streak: <b>${S.streak}</b> day${S.streak === 1 ? '' : 's'} &nbsp; New missions every day!`));
  });
}

// ---------------- SHOP ----------------
function openShop(tab = 'hats') {
  if (!needAwake()) return;
  openSheet('shop', `🛍️ Shop &nbsp; <span class="coinpill">🪙 ${S.coins}</span>`, body => {
    const tabs = h('div', 'tabs');
    for (const [k, label] of [['colors', '🎨 Colours'], ['hats', '🎩 Hats'], ['places', '🏝️ Places']]) {
      const t = h('button', 'tab' + (tab === k ? ' on' : ''), label);
      t.onclick = () => openShop(k);
      tabs.appendChild(t);
    }
    body.appendChild(tabs);
    if (tab === 'colors') { buildColors(body); return; }
    const g = h('div', 'grid');
    const items = tab === 'hats' ? HATS : THEMES;
    for (const [k, it] of Object.entries(items)) {
      const id = tab === 'hats' ? k : k;
      const owned = S.owned.includes(id) || it.price === 0;
      const wearing = tab === 'hats' ? S.hat === k : S.theme === k;
      const b = h('button', 'tile' + (wearing ? ' on' : ''), `<span class="em">${it.icon}</span><span>${it.name}</span><small>${wearing ? (tab === 'hats' ? 'Wearing' : 'Here now') : owned ? 'Tap to use' : it.price + ' 🪙'}</small>`);
      b.onclick = () => {
        if (!owned) {
          if (S.coins < it.price) { sfx.bad(); toast(`Need ${it.price - S.coins} more 🪙 — play games to earn coins!`); return; }
          S.coins -= it.price; S.owned.push(id); sfx.win(); confetti();
          toast(`You bought ${it.icon} ${it.name}!`);
        }
        if (tab === 'hats') { S.hat = k; parrot.setAccessory(makeHat(k)); if (k !== 'none') { hearts(4, '✨'); emote(noise('wow'), 'chirp'); parrot.play('hop', 0.6); } }
        else { S.theme = k; world.setTheme(k); emote(noise('wow'), 'chirp'); parrot.play('flap', 1.2); }
        save(); renderHud(); openShop(tab);
      };
      g.appendChild(b);
    }
    body.appendChild(g);
  });
}

function buildColors(body) {
  const g = h('div', 'grid');
  for (const [k, pal] of Object.entries(PALETTES)) {
    const id = 'pal:' + k;
    const owned = pal.price === 0 || S.owned.includes(id);
    const on = S.palette === k && !S.custom;
    const dots = ['body', 'face', 'wing2', 'wing3'].map(p => `<i style="background:${pal[p]}"></i>`).join('');
    const b = h('button', 'tile' + (on ? ' on' : ''), `<span class="dots">${dots}</span><span>${pal.icon} ${pal.name}</span><small>${on ? 'Wearing' : owned ? 'Tap to use' : pal.price + ' 🪙'}</small>`);
    b.onclick = () => {
      if (!owned) {
        if (S.coins < pal.price) { sfx.bad(); toast(`Need ${pal.price - S.coins} more 🪙 — play games to earn coins!`); return; }
        S.coins -= pal.price; S.owned.push(id); sfx.win(); confetti();
      }
      S.palette = k; S.custom = null; applyLooks(); save(); renderHud();
      hearts(4, '✨'); parrot.play('flap', 1.2); emote(noise('happy'), 'chirp');
      openShop('colors');
    };
    g.appendChild(b);
  }
  body.appendChild(g);
  body.appendChild(h('h3', 'mixtitle', '🖌️ Mix your own colours <small>(free!)</small>'));
  const parts = [['body', 'Body'], ['face', 'Face'], ['wing2', 'Wings'], ['wing3', 'Wing tips'], ['tail', 'Tail']];
  const cur = currentColors();
  for (const [part, label] of parts) {
    const row = h('div', 'swrow', `<b>${label}</b>`);
    const sw = h('div', 'sw');
    for (const c of SWATCHES) {
      const d = h('button', 'swatch' + (cur[part] === c ? ' on' : ''));
      d.style.background = c;
      d.setAttribute('aria-label', label + ' colour');
      d.onclick = () => {
        S.custom = Object.assign({}, S.custom || {}, { [part]: c });
        if (part === 'wing3') S.custom.tip = c;
        if (part === 'body') S.custom.wing1 = c;
        applyLooks(); save(); sfx.pop();
        parrot.play('ruffle', 0.6);
        openShop('colors');
      };
      sw.appendChild(d);
    }
    row.appendChild(sw);
    body.appendChild(row);
  }
}

// ---------------- SETTINGS ----------------
function openSettings() {
  openSheet('settings', '⚙️ Settings', body => {
    const mk = (label, on, fn) => {
      const b = h('button', 'toggle' + (on ? ' on' : ''), `${label}<span>${on ? 'ON' : 'OFF'}</span>`);
      b.onclick = () => { fn(); openSettings(); };
      return b;
    };
    body.append(
      mk('🗣️ Parrot voice', S.voice, () => { S.voice = !S.voice; setVoice(S.voice); save(); }),
      mk('🦜 Realistic bird (off = cartoon)', S.look === 'real', () => { S.look = S.look === 'real' ? 'cartoon' : 'real'; applyLooks(); save(); parrot.play('flap', 1.2); }),
      mk('🔊 Sound effects', S.sound, () => { S.sound = !S.sound; setSound(S.sound); save(); }),
      mk('👂 Always listening (microphone)', ears.on, () => { toggleEars(); }),
    );
    const rn = h('button', 'toggle', `✏️ Rename ${esc(S.petName)}<span>›</span>`);
    rn.onclick = () => { closeSheet(); showWelcome(true); };
    body.appendChild(rn);
    body.appendChild(h('div', 'about', `
      <p><b>${esc(S.petName)}</b> has been your parrot for ${ageDays()} day${ageDays() === 1 ? '' : 's'} and can say ${S.words.length} thing${S.words.length === 1 ? '' : 's'}.</p>
      <p class="small">Your progress is saved on this device only.</p>`));
    const rs = h('button', 'toggle danger', '🗑️ Start over<span>›</span>');
    let armed = false;
    rs.onclick = () => {
      if (!armed) { armed = true; rs.innerHTML = '⚠️ Tap again to erase everything<span>!</span>'; return; }
      resetAll(); try { indexedDB.deleteDatabase('parrotPalClips'); } catch (e) {} location.reload();
    };
    body.appendChild(rs);
  });
}

// ---------------- WELCOME ----------------
function showWelcome(rename = false) {
  const w = $('#welcome');
  w.classList.remove('hidden');
  w.querySelector('h1').textContent = rename ? 'New name?' : 'A parrot flew to your island!';
  const kid = $('#kidname'), pet = $('#petname');
  kid.value = S.kidName || ''; pet.value = S.petName || '';
  const chips = $('#namechips');
  chips.innerHTML = '';
  for (const n of ['Sunny', 'Mango', 'Kiwi', 'Coco', 'Rio', 'Pip', 'Captain']) {
    const c = h('button', 'chip', n); c.type = 'button';
    c.onclick = () => { pet.value = n; sfx.tap(); };
    chips.appendChild(c);
  }
  $('#welcomeform').onsubmit = e => {
    e.preventDefault();
    const pn = pet.value.trim().slice(0, 16) || 'Sunny';
    const kn = kid.value.trim().slice(0, 16);
    const first = !S.petName;
    S.petName = pn; S.kidName = kn;
    if (first) S.born = Date.now();
    save(true);
    w.classList.add('hidden');
    renderHud(); renderMissionsBadge();
    parrot.play('flap', 1.6); sfx.squawk();
    emote(noise('happy'));
    if (first) setTimeout(() => toast(`🦜 Tap ${esc(pn)} to tickle! Use 🗣️ Talk and ${esc(pn)} will copy you!`), 900);
  };
}

// ---------------- start ----------------
function startGame(test) {
  unlockAudio();
  setSound(S.sound); setVoice(S.voice && !test);
  $('#loading').classList.add('hidden');
  renderHud(); renderMissionsBadge();
  if (S.listen && !test) toggleEars(true);
  if (!S.petName && !test) { showWelcome(false); return; }
  if (test && !S.petName) { S.petName = 'Sunny'; }
  if (!S.asleep && !test) {
    parrot.play('flap', 1.4);
    const hello = S.words.find(w => /^(hi|hello|hey)/i.test(w));
    if (hello) speak(esc(mimic(hello).text), { log: false }); else emote(noise('happy'));
  }
  if (test) runTest();
}

$('#btnFeed').onclick = openFeed;
$('#btnTalk').onclick = openTalk;
$('#btnPlay').onclick = openGames;
$('#btnBath').onclick = startBath;
$('#btnSleep').onclick = toggleSleep;
$('#btnMissions').onclick = openMissions;
$('#btnShop').onclick = () => openShop('colors');
$('#btnSettings').onclick = openSettings;
$('#btnAR').onclick = openAR;
$('#btnEar').onclick = () => toggleEars();
for (const k of STATS) $(`#st-${k}`).onclick = () => { sfx.tap(); emote(feeling()); };

// ---------------- pointer on the 3D parrot ----------------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let lastTickle = 0, tickleFun = 0;
canvas.addEventListener('pointermove', e => {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (parrot && !parrot.sleeping) parrot.lookAtNdc(ndc.x, ndc.y);
  if (bathing) scrub(e.clientX, e.clientY);
});
canvas.addEventListener('pointerdown', e => {
  unlockAudio();
  if (!parrot || arOn) return;
  if (bathing) { scrub(e.clientX, e.clientY); return; }
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects([parrot.headHit, parrot.bodyHit], false)[0];
  if (!hit) { if (!parrot.sleeping) parrot.lookAtNdc(ndc.x, ndc.y); return; }
  if (parrot.sleeping) {
    sfx.snore(); fx('💤', e.clientX, e.clientY);
    if (Math.random() < 0.3) emote('💤 Zzz...', 'snore');
    return;
  }
  const now = performance.now();
  if (now - lastTickle < 500) return;
  lastTickle = now;
  parrot.attention(3);
  if (hit.object.userData.part === 'head') {
    parrot.play('pet', 1.3); sfx.chirp();
    hearts(3);
    if (Math.random() < 0.4) emote(noise('pet'), 'chirp');
  } else {
    parrot.play('tickle', 1.0); sfx.giggle();
    hearts(3, pick(['💛', '💚', '💙', '😂']));
    if (Math.random() < 0.4) emote(noise('tickle'), 'giggle');
    event('tickle');
  }
  if (tickleFun < 30) { add('fun', 3); tickleFun += 3; }
  renderHud();
});
setInterval(() => { tickleFun = Math.max(0, tickleFun - 3); }, 20000);

// ---------------- main loop ----------------
let statTimer = 0, idleTalk = 25, snoreT = 0, zT = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  world.update(dt, t);
  if (!params.has('zoom')) easeCamera(dt);
  if (parrot) {
    parrot.mood = mood();
    parrot.update(dt);
    // speech bubble follow
    if (bubble.classList.contains('show')) {
      if (performance.now() > bubbleUntil) bubble.classList.remove('show');
      const p = headScreen(3.2);
      const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
      const x = Math.max(10, Math.min(innerWidth - bw - 10, p.x - bw / 2));
      const y = Math.max(120, p.y - bh);
      bubble.style.transform = `translate(${x}px, ${y}px)`;
      bubble.style.setProperty('--tail', Math.max(20, Math.min(bw - 20, p.x - x)) + 'px');
    }
    if (parrot.sleeping) {
      zT -= dt; snoreT -= dt;
      if (zT <= 0) { zT = 1.4; const p = headScreen(1.5); fx(pick(['💤', 'z', 'Z']), p.x + 30, p.y, { dx: 40, dy: -90, size: 26, dur: 2.2 }); }
      if (snoreT <= 0) { snoreT = 3.2; sfx.snore(); }
    }
  }
  // stats
  statTimer += dt;
  if (statTimer > 2) {
    tick(S, statTimer); statTimer = 0;
    if (S.asleep && S.energy >= 100 && parrot) wake(false);
    save(); renderHud();
  }
  // idle chatter
  if (parrot && !params.has('test')) {
    idleTalk -= dt;
    if (idleTalk <= 0) {
      idleTalk = 25 + Math.random() * 30;
      const busy = !$('#game').classList.contains('hidden') || !$('#welcome').classList.contains('hidden') || speakingNow || bathing;
      if (!busy && !parrot.sleeping) {
        const low = STATS.filter(k => S[k] < 30);
        if (clips.length && Math.random() < 0.45) replayClip();
        else if (low.length) emote(feeling());
        else if (S.words.length && Math.random() < 0.7) { const w = pick(S.words); speak(esc(mimic(w).text), { log: false }); parrot.play('hop', 0.5); }
        else { parrot.play(pick(['hop', 'tilt', 'ruffle']), 0.8); emote(noise('happy'), pick(['squawk', 'chirp'])); }
      }
    }
  }
  renderer.render(scene, camera);
}
loop();

// ---------------- headless test hooks ----------------
function runTest() {
  const q = params.get('test');
  window.T = { parrot, S, world, openFeed, openTalk, openGames, openMissions, openShop, openSettings, startMini, speak, startBath, toggleSleep, makeHat, showWelcome, closeSheet };
  if (q === 'hat') { parrot.setAccessory(makeHat(params.get('hat'))); }
  if (params.get('look')) { S.look = params.get('look'); applyLooks(); }
  if (params.has('still')) parrot.auto = false;
  if (params.get('hat2')) parrot.setAccessory(makeHat(params.get('hat2')));
  if (params.has('zoom')) { document.body.classList.add('ar'); const zv = params.get('zoom') === 'side' ? [19, 7, 6] : [7, 8.5, 19]; camera.position.set(...zv); camera.lookAt(0, 6, 5); camera.updateProjectionMatrix(); window.removeEventListener('resize', resize); }
  if (q === 'sleep') { S.energy = 40; toggleSleep(); }
  if (q === 'theme') world.setTheme(params.get('theme'));
  if (q === 'pose') parrot.play(params.get('pose'), 100);
  if (q === 'talk') { openTalk(); sendTalk('Hello'); sendTalk('I like mangoes'); }
  if (q === 'feed') openFeed();
  if (q === 'games') openGames();
  if (q === 'missions') openMissions();
  if (q === 'shop') openShop(params.get('tab') || 'colors');
  if (q === 'mini') startMini(params.get('g'));
  if (q === 'welcome') showWelcome(false);
  if (q === 'ar') startMagicCam();
  if (q === 'act') { parrot.auto = true; parrot.pauseUntil = 0; const seq = params.get('a').split(','); parrot.start(seq[0]); for (const n of seq.slice(1)) parrot.seq(() => parrot.start(n)); }
  setTimeout(() => { window.INFO = { base: parrot.base.toArray(), act: !!parrot.act, move: parrot.move && parrot.move.type, cam: camera.position.toArray(), look: lookNow.toArray(), goal: camGoal.toArray(), tgt: target.toArray() }; window.DONE = true; }, +(params.get('wait') || 2500));
}

// ---------------- AR: magic camera + place-in-room ----------------
let arOn = false, arStream = null, arFacing = 'environment';
const vid = $('#camvid');
const canQuickLook = (() => { const a = document.createElement('a'); return !!(a.relList && a.relList.supports && a.relList.supports('ar')); })();
const isAndroid = /android/i.test(navigator.userAgent);

function openAR() {
  openSheet('ar', '📷 AR Fun', body => {
    const list = h('div', 'arpick');
    const magic = h('button', 'gamecard', `<span class="em">✨</span><span class="t"><b>Magic Camera</b><small>See ${esc(S.petName)} on your camera and take photos together!</small></span>`);
    magic.onclick = () => { closeSheet(); startMagicCam(); };
    const room = h('button', 'gamecard', `<span class="em">🏠</span><span class="t"><b>Put ${esc(S.petName)} in my room</b><small>${canQuickLook || isAndroid ? 'Place a life-size parrot on your floor or table. Walk around it!' : 'Works on iPhone, iPad and Android phones.'}</small></span>`);
    room.onclick = () => { closeSheet(); startRoomAR(); };
    if (!canQuickLook && !isAndroid) room.style.opacity = 0.55;
    list.append(magic, room);
    body.appendChild(list);
  });
}

async function startMagicCam() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('This device has no camera we can use 😢'); return; }
  try {
    arStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: arFacing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
  } catch (e) {
    toast('Camera not allowed. Ask a grown-up to allow the camera!');
    return;
  }
  vid.srcObject = arStream;
  vid.style.transform = arFacing === 'user' ? 'scaleX(-1)' : '';
  try { await vid.play(); } catch (e) {}
  arOn = true;
  parrot.setAuto(false);
  document.body.classList.add('ar');
  world.setAR(true);
  if (S.asleep) wake(true);
  holder.position.set(0, 0, 0); holder.scale.setScalar(1);
  setTimeout(() => emote(noise('wow')), 400);
  event('play:ar');
}
function stopMagicCam() {
  arOn = false;
  parrot.setAuto(true);
  document.body.classList.remove('ar');
  world.setAR(false);
  holder.position.set(0, 0, 0); holder.scale.setScalar(1);
  if (arStream) arStream.getTracks().forEach(t => t.stop());
  arStream = null; vid.srcObject = null;
}
$('#arexit').onclick = stopMagicCam;
$('#arflip').onclick = async () => {
  arFacing = arFacing === 'user' ? 'environment' : 'user';
  if (arStream) arStream.getTracks().forEach(t => t.stop());
  arOn = false; await startMagicCam();
};

// drag to move, pinch to resize, tap to tickle
const touches = new Map();
let gesture = null;
function worldPerPixel() {
  const d = camera.position.distanceTo(target);
  return (2 * d * Math.tan((camera.fov / 2) * Math.PI / 180)) / innerHeight;
}
canvas.addEventListener('pointerdown', e => {
  if (!arOn) return;
  canvas.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
  gesture = touches.size === 2 ? { pinch: dist2(), scale: holder.scale.x, moved: true } : { moved: false };
});
canvas.addEventListener('pointermove', e => {
  if (!arOn || !touches.has(e.pointerId)) return;
  const t = touches.get(e.pointerId);
  const dx = e.clientX - t.x, dy = e.clientY - t.y;
  t.x = e.clientX; t.y = e.clientY;
  if (touches.size === 2 && gesture && gesture.pinch) {
    holder.scale.setScalar(Math.max(0.35, Math.min(2.5, gesture.scale * dist2() / gesture.pinch)));
    return;
  }
  if (Math.hypot(e.clientX - t.sx, e.clientY - t.sy) > 8) gesture.moved = true;
  if (gesture.moved) {
    const k = worldPerPixel();
    // move in the camera's screen plane
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    holder.position.addScaledVector(right, dx * k).addScaledVector(up, -dy * k);
  }
});
function endTouch(e) {
  if (!arOn || !touches.has(e.pointerId)) return;
  touches.delete(e.pointerId);
  if (touches.size === 0 && gesture && !gesture.moved) arTap(e.clientX, e.clientY);
  if (touches.size === 0) gesture = null;
}
canvas.addEventListener('pointerup', endTouch);
canvas.addEventListener('pointercancel', endTouch);
canvas.addEventListener('wheel', e => { if (arOn) holder.scale.setScalar(Math.max(0.35, Math.min(2.5, holder.scale.x * (e.deltaY < 0 ? 1.08 : 0.92)))); }, { passive: true });
function dist2() { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
function arTap(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects([parrot.headHit, parrot.bodyHit], false)[0];
  if (!hit) { parrot.lookAtNdc(ndc.x, ndc.y); parrot.play('hop', 0.5); return; }
  parrot.play('tickle', 1); sfx.giggle(); hearts(3);
  if (Math.random() < 0.4) emote(noise('tickle'), 'giggle');
  event('tickle');
}

$('#arshot').onclick = () => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  // video with object-fit: cover
  const vw = vid.videoWidth || W, vh = vid.videoHeight || H;
  const s = Math.max(W / vw, H / vh);
  x.save();
  if (arFacing === 'user') { x.translate(W, 0); x.scale(-1, 1); }
  x.drawImage(vid, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s);
  x.restore();
  renderer.render(scene, camera);
  x.drawImage(renderer.domElement, 0, 0, W, H);
  // little caption sticker
  const fs = Math.round(26 * dpr);
  x.font = `800 ${fs}px ui-rounded, system-ui, sans-serif`;
  const label = `🦜 Me & ${S.petName}`;
  const tw = x.measureText(label).width;
  x.fillStyle = 'rgba(255,255,255,0.92)';
  roundRect(x, 16 * dpr, H - fs * 2.6 - 120 * dpr, tw + 32 * dpr, fs * 1.9, 18 * dpr);
  x.fillStyle = '#2b1d4e';
  x.fillText(label, 32 * dpr, H - fs * 1.35 - 120 * dpr);
  const url = c.toDataURL('image/jpeg', 0.9);
  $('#flash').style.transition = 'none'; $('#flash').style.opacity = 1;
  requestAnimationFrame(() => { $('#flash').style.transition = 'opacity .5s'; $('#flash').style.opacity = 0; });
  sfx.pop();
  $('#photoimg').src = url;
  $('#photo').classList.remove('hidden');
  c.toBlob(b => { lastPhoto = b; }, 'image/jpeg', 0.9);
  reward({ xp: 3 });
};
let lastPhoto = null;
function roundRect(x, l, t, w, hh, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + hh, r); x.arcTo(l + w, t + hh, l, t + hh, r); x.arcTo(l, t + hh, l, t, r); x.arcTo(l, t, l + w, t, r); x.fill(); }
$('#photoclose').onclick = () => $('#photo').classList.add('hidden');
$('#photoshare').onclick = async () => {
  const name = `${S.petName}-photo.jpg`;
  if (lastPhoto && navigator.canShare) {
    const file = new File([lastPhoto], name, { type: 'image/jpeg' });
    if (navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: `Me & ${S.petName}` }); return; } catch (e) { return; } }
  }
  const a = document.createElement('a'); a.href = $('#photoimg').src; a.download = name; a.click();
};

async function startRoomAR() {
  if (canQuickLook) {
    toast('Getting your parrot ready for AR... ✨');
    let href = 'parrot.usdz';
    try {
      const scn = new THREE.Scene();
      scn.add(parrot.exportModel());
      const data = await new USDZExporter().parseAsync(scn, { quickLookCompatible: true });
      href = URL.createObjectURL(new Blob([data], { type: 'model/vnd.usdz+zip' }));
    } catch (e) { console.warn('USDZ export failed, using default', e); }
    const a = document.createElement('a');
    a.rel = 'ar';
    a.href = href + '#allowsContentScaling=1';
    a.appendChild(document.createElement('img'));
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 1000);
    event('play:ar');
    return;
  }
  if (isAndroid) {
    const file = new URL('parrot-ar.glb', location.href).href;
    const fallback = location.href.split('#')[0];
    location.href = `intent://arvr.google.com/scene-viewer/1.2?file=${encodeURIComponent(file)}&mode=ar_preferred&title=${encodeURIComponent(S.petName)}&resizable=true#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(fallback)};end;`;
    event('play:ar');
    return;
  }
  toast('Room AR needs an iPhone, iPad or Android phone. Try Magic Camera! ✨');
}


// ---------------- Always-listening ears + voice copying ----------------
const ears = new Ears({
  onStart: () => {
    if (!parrot || S.asleep || gameOpen()) return;
    parrot.attention(5);
    parrot.play('listen', 3);
    $('#btnEar').classList.add('hearing');
  },
  onClip: (data, sr) => heardClip(data, sr),
  onLevel: rms => { const b = $('#btnEar'); b.style.setProperty('--lvl', Math.min(1, rms * 12).toFixed(2)); },
});
function gameOpen() { return !$('#game').classList.contains('hidden') || !$('#welcome').classList.contains('hidden') || !$('#loading').classList.contains('hidden'); }

async function toggleEars(forceOn) {
  const b = $('#btnEar');
  if (ears.on && !forceOn) {
    ears.stop(); S.listen = false; save();
    b.classList.remove('on', 'hearing');
    toast('👂 Listening is off');
    return;
  }
  if (ears.on) return;
  unlockAudio();
  const ok = await ears.start();
  if (!ok) { S.listen = false; save(); toast('🎤 Microphone not allowed. Ask a grown-up to allow it in the browser settings.'); return; }
  S.listen = true; save();
  b.classList.add('on');
  if (!forceOn) { toast(`👂 ${esc(S.petName)} is listening! Say something!`); parrot.play('listen', 2); }
}

let jawTimer = null;
function talkJaw(sec) {
  parrot.speaking = true;
  bubble.innerHTML = '🔊 ♪ ~ ♪';
  bubble.classList.add('show');
  bubbleUntil = performance.now() + sec * 1000 + 400;
  clearTimeout(jawTimer);
  jawTimer = setTimeout(() => { parrot.speaking = false; }, sec * 1000);
}

function heardClip(data, sr) {
  $('#btnEar').classList.remove('hearing');
  if (!parrot || gameOpen() || bathing) return;
  if (S.asleep) { parrot.play('ruffle', 0.6); emote('💤 Zzz...', 'snore'); return; }
  parrot.attention(4);
  // keep at most 3 seconds
  if (data.length > sr * 3) data = data.slice(0, sr * 3);
  const twice = Math.random() < 0.35 && data.length / sr < 1.8;
  setTimeout(() => {
    const d = parrotVoice(data, sr);
    talkJaw(d);
    parrot.play(pick(['hop', 'tilt', 'ruffle']), 0.6);
    if (twice) setTimeout(() => { const d2 = parrotVoice(data, sr); talkJaw(d2); }, d * 1000 + 250);
  }, 300);
  rememberClip(data, sr);
  event('talk');
  if (++talkCount % 3 === 0) add('fun', 3);
  renderHud();
}

// remembered voice clips (kept on this device only)
let clips = [];
let clipSeq = 0;
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('parrotPalClips', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('clips', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
function rememberClip(data, sr) {
  const c = { id: clipSeq++ % 8, data, sr, t: Date.now() };
  clips = clips.filter(x => x.id !== c.id); clips.push(c);
  idb().then(db => db.transaction('clips', 'readwrite').objectStore('clips').put(c)).catch(() => {});
}
idb().then(db => {
  const q = db.transaction('clips').objectStore('clips').getAll();
  q.onsuccess = () => { clips = (q.result || []).sort((a, b) => a.t - b.t); clipSeq = clips.length ? Math.max(...clips.map(c => c.id)) + 1 : 0; };
}).catch(() => {});
let replays = 0;
function replayClip() {
  const c = pick(clips);
  if (!c) return;
  parrot.attention(3);
  parrot.play('hop', 0.5);
  setTimeout(() => {
    const d = parrotVoice(c.data, c.sr);
    talkJaw(d);
    if (++replays === 1) { toast(`🦜 ${esc(S.petName)} remembered something you said!`); event('teach'); }
  }, 250);
}
