// Four mini-games. Each gets a container + api and calls api.end(score, coins).
import { sfx } from './audio.js';

export const GAMES = {
  catch: { name: 'Fruit Catch', icon: '🧺', desc: 'Catch the fruit, dodge the rocks!', run: fruitCatch },
  simon: { name: 'Feather Memory', icon: '🪶', desc: 'Copy the colour pattern!', run: simon },
  quiz: { name: 'Brainy Quiz', icon: '🧠', desc: 'Sums, spelling and counting!', run: quiz },
  cups: { name: 'Find the Seed', icon: '🥥', desc: 'Watch the coconuts shuffle!', run: cups },
};

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// ---------------- Fruit Catch ----------------
function fruitCatch(box, api) {
  const cv = h('canvas', 'g-canvas');
  box.appendChild(cv);
  const ctx = cv.getContext('2d');
  let W, H, dpr;
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = box.clientWidth; H = box.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  const ro = new ResizeObserver(size); ro.observe(box);
  const FRUITS = ['🍎', '🍌', '🥭', '🍇', '🍓', '🍊', '🍉', '🍍'];
  let basketX = W / 2, score = 0, lives = 3, time = 40, items = [], spawn = 0, last = performance.now(), running = true, pops = [];
  const move = e => { const r = cv.getBoundingClientRect(); basketX = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; };
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerdown', move);
  cv.addEventListener('touchmove', e => { e.preventDefault(); move(e); }, { passive: false });
  api.hud(`🍓 0 &nbsp; ❤️❤️❤️ &nbsp; ⏱ 40`);
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    time -= dt;
    const speed = 1 + (40 - time) / 40;
    spawn -= dt;
    if (spawn <= 0) {
      const bad = Math.random() < 0.18 + (40 - time) * 0.003;
      const gold = !bad && Math.random() < 0.06;
      items.push({ x: 30 + Math.random() * (W - 60), y: -30, v: (140 + Math.random() * 90) * speed, e: bad ? '🪨' : gold ? '⭐' : FRUITS[rnd(0, FRUITS.length - 1)], bad, gold, r: Math.random() * 6 });
      spawn = Math.max(0.35, 0.9 - (40 - time) * 0.012);
    }
    ctx.clearRect(0, 0, W, H);
    const by = H - 70;
    for (const it of items) {
      it.y += it.v * dt; it.r += dt * 2;
      if (!it.hit && it.y > by - 25 && it.y < by + 30 && Math.abs(it.x - basketX) < 52) {
        it.hit = true;
        if (it.bad) { lives--; sfx.bad(); pops.push({ x: it.x, y: by - 40, t: 1, s: '💥' }); if (navigator.vibrate) navigator.vibrate(80); }
        else { const n = it.gold ? 5 : 1; score += n; it.gold ? sfx.coin() : sfx.pop(); pops.push({ x: it.x, y: by - 40, t: 1, s: '+' + n }); }
      }
    }
    items = items.filter(it => !it.hit && it.y < H + 40);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '42px system-ui, "Apple Color Emoji", "Segoe UI Emoji"';
    for (const it of items) { ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(Math.sin(it.r) * 0.3); ctx.fillText(it.e, 0, 0); ctx.restore(); }
    ctx.font = '72px system-ui, "Apple Color Emoji", "Segoe UI Emoji"';
    ctx.fillText('🧺', basketX, by);
    ctx.font = 'bold 30px system-ui';
    for (const p of pops) { p.t -= dt * 1.5; p.y -= dt * 60; ctx.globalAlpha = Math.max(0, p.t); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#7a3cff'; ctx.lineWidth = 5; ctx.strokeText(p.s, p.x, p.y); ctx.fillText(p.s, p.x, p.y); }
    ctx.globalAlpha = 1;
    pops = pops.filter(p => p.t > 0);
    api.hud(`🍓 ${score} &nbsp; ${'❤️'.repeat(Math.max(0, lives))}${'🤍'.repeat(3 - Math.max(0, lives))} &nbsp; ⏱ ${Math.ceil(Math.max(0, time))}`);
    if (time <= 0 || lives <= 0) { running = false; api.end(score, Math.max(1, Math.round(score / 3)), lives <= 0 ? 'Oops, too many rocks!' : "Time's up!"); return; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { running = false; ro.disconnect(); };
}

// ---------------- Feather Memory (Simon) ----------------
function simon(box, api) {
  const wrap = h('div', 'simon');
  const colors = ['#ff4b5c', '#3fa0ff', '#ffd23f', '#41d67a'];
  const icons = ['🍎', '💧', '⭐', '🍀'];
  const pads = colors.map((c, i) => {
    const b = h('button', 'pad', `<span>${icons[i]}</span>`);
    b.style.setProperty('--c', c);
    b.onclick = () => press(i);
    wrap.appendChild(b);
    return b;
  });
  const msg = h('div', 'g-msg', 'Watch carefully...');
  box.append(msg, wrap);
  let seq = [], idx = 0, input = false, alive = true, round = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const flash = async (i, ms = 420) => { pads[i].classList.add('lit'); sfx.note(i); await wait(ms); pads[i].classList.remove('lit'); };
  async function next() {
    round++; api.hud(`Round ${round}`);
    seq.push(rnd(0, 3)); idx = 0; input = false;
    msg.textContent = `${api.petName} says...`;
    await wait(700);
    const sp = Math.max(220, 480 - round * 22);
    for (const s of seq) { if (!alive) return; await flash(s, sp); await wait(120); }
    msg.textContent = 'Your turn!'; input = true;
  }
  async function press(i) {
    if (!input || !alive) return;
    flash(i, 220);
    if (i !== seq[idx]) {
      input = false; sfx.bad(); msg.textContent = 'Oops!';
      await wait(700);
      api.end(round - 1, Math.max(1, round - 1), `You reached round ${round}!`);
      return;
    }
    idx++;
    if (idx === seq.length) { input = false; msg.textContent = 'Great job! ⭐'; sfx.good(); await wait(600); next(); }
  }
  next();
  return () => { alive = false; };
}

// ---------------- Brainy Quiz ----------------
const SPELL = [
  ['🐱', 'cat', ['kat', 'cet']], ['🐶', 'dog', ['dag', 'dogg']], ['🐟', 'fish', ['fich', 'fsh']], ['🌞', 'sun', ['son', 'sunn']],
  ['🍎', 'apple', ['aple', 'appel']], ['🐢', 'turtle', ['tertle', 'turtel']], ['🦜', 'parrot', ['parot', 'perrot']],
  ['🌴', 'palm', ['pam', 'parm']], ['🏠', 'house', ['hous', 'howse']], ['🐘', 'elephant', ['elefant', 'elephent']],
  ['🌙', 'moon', ['mune', 'mon']], ['⭐', 'star', ['ster', 'starr']], ['🐝', 'bee', ['be', 'bea']], ['🚲', 'bicycle', ['bycicle', 'bicicle']],
  ['🍌', 'banana', ['bananna', 'banan']], ['🐬', 'dolphin', ['dolfin', 'dolphen']], ['🌈', 'rainbow', ['ranebow', 'rainbo']],
  ['📚', 'books', ['buks', 'bookz']], ['🦀', 'crab', ['krab', 'crabb']], ['⛵', 'boat', ['bote', 'boet']],
];
function makeQ() {
  const type = rnd(0, 4);
  if (type <= 1) {
    const add = Math.random() < 0.55;
    let a = rnd(2, 20), b = rnd(1, 15);
    if (!add && b > a) [a, b] = [b, a];
    const ans = add ? a + b : a - b;
    return { q: `${a} ${add ? '+' : '−'} ${b} = ?`, say: `What is ${a} ${add ? 'plus' : 'minus'} ${b}?`, ans: String(ans), opts: numOpts(ans) };
  }
  if (type === 2) {
    const a = [2, 3, 5, 10][rnd(0, 3)], b = rnd(1, 10);
    return { q: `${a} × ${b} = ?`, say: `What is ${a} times ${b}?`, ans: String(a * b), opts: numOpts(a * b) };
  }
  if (type === 3) {
    const [e, w, wrong] = SPELL[rnd(0, SPELL.length - 1)];
    return { q: `<span class="big">${e}</span><br>How do you spell it?`, say: `How do you spell ${w}?`, ans: w, opts: shuffle([w, ...wrong]) };
  }
  const em = ['🐠', '🥥', '🐚', '🦀', '🌺', '🍓'][rnd(0, 5)];
  const n = rnd(4, 12);
  return { q: `<span class="count">${em.repeat(n)}</span><br>How many?`, say: 'How many can you count?', ans: String(n), opts: numOpts(n) };
}
function numOpts(a) {
  const s = new Set([a]);
  while (s.size < 3) { const d = a + rnd(-4, 4); if (d >= 0 && d !== a) s.add(d); }
  return shuffle([...s].map(String));
}
function quiz(box, api) {
  const q = h('div', 'quiz-q');
  const opts = h('div', 'quiz-opts');
  box.append(q, opts);
  let n = 0, right = 0, alive = true;
  function ask() {
    if (!alive) return;
    if (n >= 10) { api.end(right, right, `You got ${right} out of 10!`); return; }
    n++;
    api.hud(`Question ${n}/10 &nbsp; ✅ ${right}`);
    const Q = makeQ();
    q.innerHTML = Q.q;
    opts.innerHTML = '';
    for (const o of Q.opts) {
      const b = h('button', 'opt', o);
      b.onclick = () => {
        if (opts.dataset.lock) return;
        opts.dataset.lock = '1';
        if (o === Q.ans) { right++; b.classList.add('ok'); sfx.good(); api.event('quizRight'); }
        else { b.classList.add('no'); sfx.bad(); [...opts.children].find(x => x.textContent === Q.ans).classList.add('ok'); }
        setTimeout(() => { delete opts.dataset.lock; ask(); }, 1100);
      };
      opts.appendChild(b);
    }
  }
  ask();
  return () => { alive = false; };
}

// ---------------- Find the Seed (shell game) ----------------
function cups(box, api) {
  const msg = h('div', 'g-msg', 'The seed is under this coconut...');
  const table = h('div', 'cups');
  box.append(msg, table);
  const slots = [0, 1, 2];
  const cupsEl = slots.map(i => {
    const c = h('button', 'cup', '<div class="shell">🥥</div><div class="seed">🌻</div>');
    c.style.setProperty('--x', i);
    table.appendChild(c);
    return c;
  });
  let pos = [0, 1, 2]; // pos[cupIndex] = slot
  let seedCup = 1, streak = 0, alive = true, canPick = false, round = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const place = () => cupsEl.forEach((c, i) => c.style.setProperty('--x', pos[i]));
  cupsEl.forEach((c, i) => c.onclick = () => pick(i));
  async function start() {
    round++;
    api.hud(`In a row: ${streak}`);
    cupsEl.forEach(c => c.classList.remove('up', 'show'));
    seedCup = rnd(0, 2);
    cupsEl[seedCup].classList.add('show');
    msg.textContent = 'Watch the seed! 👀';
    await wait(300);
    cupsEl[seedCup].classList.add('up');
    await wait(1100);
    cupsEl[seedCup].classList.remove('up');
    await wait(500);
    msg.textContent = 'Shuffling...';
    const swaps = 5 + streak * 2;
    const speed = Math.max(200, 520 - streak * 60);
    table.style.setProperty('--speed', speed + 'ms');
    for (let s = 0; s < swaps && alive; s++) {
      const a = rnd(0, 2); let b = rnd(0, 2); if (a === b) b = (a + 1) % 3;
      const ca = pos.indexOf(a), cb = pos.indexOf(b);
      pos[ca] = b; pos[cb] = a; place(); sfx.tap();
      await wait(speed + 60);
    }
    msg.textContent = 'Where is the seed? Tap a coconut!';
    canPick = true;
  }
  async function pick(i) {
    if (!canPick || !alive) return;
    canPick = false;
    cupsEl[i].classList.add('up');
    if (i === seedCup) {
      streak++; sfx.good(); msg.textContent = 'You found it! 🌻';
      await wait(1300);
      if (streak >= 6) { api.end(streak, streak * 2, 'Wow, a seed-finding champion!'); return; }
      start();
    } else {
      sfx.bad(); cupsEl[seedCup].classList.add('up'); msg.textContent = 'Oh no! It was over here!';
      await wait(1600);
      api.end(streak, Math.max(1, streak * 2), streak ? `You found it ${streak} time${streak === 1 ? '' : 's'} in a row!` : 'So close! Try again!');
    }
  }
  start();
  return () => { alive = false; };
}
