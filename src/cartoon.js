// A soft, friendly cartoon macaw built from smooth shapes, with procedural animation.
import * as THREE from 'three';
import { buildRealBird } from './realbird.js';

const D = Math.PI / 180;
const lerp = (a, b, k) => a + (b - a) * k;

const COL = { outline: '#3a2a1a', feet: '#9a9cae' };

// Colour presets (sun conure first). Keys are feather "parts".
export const PALETTES = {
  sunny:   { name: 'Sun Conure', icon: '🌞', price: 0,  body: '#ffd21f', face: '#ff8a1f', wing1: '#ffd21f', wing2: '#3fc95a', wing3: '#2f7df0', tail: '#3fc95a', tip: '#2f7df0', beak: '#3b3345' },
  mango:   { name: 'Mango',      icon: '🥭', price: 15, body: '#ffb02e', face: '#ff5e3a', wing1: '#ffb02e', wing2: '#ff7a2e', wing3: '#e8452c', tail: '#ff7a2e', tip: '#e8452c', beak: '#3b3345' },
  kiwi:    { name: 'Kiwi',       icon: '🥝', price: 15, body: '#6fd457', face: '#c9f27a', wing1: '#58c24a', wing2: '#3a9e46', wing3: '#2f7df0', tail: '#ff5c5c', tip: '#c43d3d', beak: '#3b3345' },
  sky:     { name: 'Sky',        icon: '🩵', price: 20, body: '#6cc4ff', face: '#ffffff', wing1: '#6cc4ff', wing2: '#3d8bff', wing3: '#2a5fd1', tail: '#3d8bff', tip: '#2a5fd1', beak: '#ffe7a8' },
  berry:   { name: 'Berry',      icon: '🍓', price: 20, body: '#ff8fc8', face: '#ff5fa2', wing1: '#ff8fc8', wing2: '#c86bff', wing3: '#8b4dff', tail: '#c86bff', tip: '#8b4dff', beak: '#3b3345' },
  rainbow: { name: 'Rainbow',    icon: '🌈', price: 35, body: '#3fc95a', face: '#3d6bff', wing1: '#ffd21f', wing2: '#ff7a2e', wing3: '#ff4d6d', tail: '#3fc95a', tip: '#ffd21f', beak: '#ff8a1f' },
  snow:    { name: 'Snowy',      icon: '❄️', price: 25, body: '#f6f7fb', face: '#ffd84d', wing1: '#f6f7fb', wing2: '#dfe6f2', wing3: '#c6d2e6', tail: '#e3e9f4', tip: '#c6d2e6', beak: '#9a9cae' },
};
export const SWATCHES = ['#ffd21f', '#ff8a1f', '#ff4d6d', '#ff8fc8', '#c86bff', '#3d8bff', '#6cc4ff', '#3fc95a', '#c9f27a', '#f6f7fb', '#8a5a32', '#3b3345'];

let GRAD = null;
function grad() {
  if (GRAD) return GRAD;
  GRAD = new THREE.DataTexture(new Uint8Array([165, 165, 165, 255, 225, 225, 225, 255, 255, 255, 255, 255]), 3, 1);
  GRAD.minFilter = GRAD.magFilter = THREE.NearestFilter; GRAD.needsUpdate = true;
  return GRAD;
}
const toon = c => new THREE.MeshToonMaterial({ color: c, gradientMap: grad() });
const M = {}; // shared cartoon materials per colour part
const RM = {}; // shared realistic materials per colour part
for (const k of ['body', 'face', 'wing1', 'wing2', 'wing3', 'tail', 'tip', 'beak']) M[k] = toon('#ffffff');

// soft scalloped feather pattern (white, tinted by the material colour)
let FEATHER = null;
function featherTex() {
  if (FEATHER) return FEATHER;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#e4e4e4'; x.fillRect(0, 0, 256, 256);
  const rows = 6, cols = 5, w = 256 / cols, hgt = 256 / rows;
  for (let r = -1; r <= rows; r++) {
    for (let k = -1; k <= cols; k++) {
      const cx = k * w + (r % 2 ? w / 2 : 0) + (Math.random() - 0.5) * 4, cy = r * hgt;
      const gr = x.createLinearGradient(cx, cy, cx, cy + hgt * 1.3);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.75, '#f3f3f3'); gr.addColorStop(1, '#d6d6d6');
      x.fillStyle = gr;
      x.beginPath(); x.ellipse(cx, cy + hgt * 0.35, w * 0.6, hgt * 1.0, 0, 0, Math.PI); x.fill();
    }
  }
  // soften
  const c2 = document.createElement('canvas'); c2.width = c2.height = 256;
  const x2 = c2.getContext('2d');
  x2.filter = 'blur(2px)';
  x2.drawImage(c, 0, 0);
  FEATHER = new THREE.CanvasTexture(x2.filter === 'blur(2px)' ? c2 : c);
  FEATHER.colorSpace = THREE.SRGBColorSpace;
  FEATHER.wrapS = FEATHER.wrapT = THREE.RepeatWrapping;
  FEATHER.repeat.set(4, 3);
  FEATHER.anisotropy = 4;
  return FEATHER;
}
function realFor(mesh) {
  const k = mesh.userData.mk;
  if (k) {
    if (!RM[k]) {
      const col = M[k].color.clone();
      if (k === 'beak') RM[k] = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.05 });
      else if (k === 'body' || k === 'face') RM[k] = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.8, sheen: 0.55, sheenRoughness: 0.5, sheenColor: col.clone().lerp(new THREE.Color('#ffffff'), 0.35) });
      else RM[k] = new THREE.MeshPhysicalMaterial({ color: col, map: featherTex(), bumpMap: featherTex(), bumpScale: 0.5, roughness: 0.7, sheen: 0.4, sheenRoughness: 0.5, sheenColor: col.clone().lerp(new THREE.Color('#ffffff'), 0.4) });
    }
    return RM[k];
  }
  if (!mesh.userData.realMat) {
    const src = mesh.userData.toonMat;
    mesh.userData.realMat = new THREE.MeshStandardMaterial({ color: src.color.clone(), roughness: 0.6, transparent: src.transparent, opacity: src.opacity });
  }
  return mesh.userData.realMat;
}
const OUTLINE = new THREE.MeshBasicMaterial({ color: COL.outline, side: THREE.BackSide });

// ellipsoid mesh with an optional cartoon outline
function blob(r, color, { s = [1, 1, 1], p = [0, 0, 0], rot = [0, 0, 0], outline = 0.06, seg = 32 } = {}) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
  const m = new THREE.Mesh(geo, M[color] || toon(color));
  if (M[color]) m.userData.mk = color;
  g.add(m);
  if (outline) {
    const o = new THREE.Mesh(geo, OUTLINE);
    o.scale.setScalar(1 + outline / r);
    o.userData.outline = true;
    g.add(o);
  }
  g.scale.set(...s); g.position.set(...p); g.rotation.set(...rot);
  return g;
}
function cone(r, h, color, { p = [0, 0, 0], rot = [0, 0, 0], outline = 0.05 } = {}) {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(r, h, 20);
  { const cm = new THREE.Mesh(geo, M[color] || toon(color)); if (M[color]) cm.userData.mk = color; g.add(cm); }
  if (outline) { const o = new THREE.Mesh(geo, OUTLINE); o.scale.setScalar(1 + outline / r); o.userData.outline = true; g.add(o); }
  g.position.set(...p); g.rotation.set(...rot);
  return g;
}

export class CartoonParrot {
  constructor() {
    this.obj = new THREE.Group();
    // rig is offset so the obj origin sits between the feet (turning/flipping pivots there)
    this.rig = new THREE.Group();
    this.rig.position.z = -2.4;
    this.obj.add(this.rig);
    const root = this.rig;

    // body pivots near the hips so the bird can lean, sway and twist
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 0.6, 2.2);
    root.add(this.bodyPivot);
    const bp = this.bodyPivot;
    const body = blob(2.2, 'body', { s: [1, 1.1, 0.95], p: [0, 1.7, -0.1], outline: 0.08 });
    this.bodyBlob = body;
    const belly = blob(1.45, 'face', { s: [0.95, 0.85, 0.5], p: [0, 1.75, 1.05], outline: 0 });
    bp.add(body, belly);

    // tail
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.8, -1.6);
    this.tail.rotation.x = 0.6;
    const t1 = blob(1, 'tail', { s: [0.5, 0.2, 1.9], p: [0, 0, -1.6], outline: 0.06 });
    const t2 = blob(1, 'tip', { s: [0.4, 0.18, 1.1], p: [0.38, -0.04, -2.45], rot: [0, 0.2, 0], outline: 0.06 });
    const t3 = blob(1, 'tip', { s: [0.4, 0.18, 1.1], p: [-0.38, -0.04, -2.45], rot: [0, -0.2, 0], outline: 0.06 });
    this.tail.add(t2, t3, t1);
    bp.add(this.tail);

    // wings
    this.wings = [];
    for (const side of [1, -1]) {
      const w = new THREE.Group();
      w.position.set(side * 2.0, 2.85, 0.35);
      const inner = new THREE.Group();
      inner.rotation.x = 0.45;
      inner.rotation.z = side * 0.12;
      const top = blob(1, 'wing1', { s: [0.45, 1.4, 1.0], p: [side * 0.18, -0.9, -0.15], outline: 0.06 });
      const mid = blob(1, 'wing2', { s: [0.38, 1.15, 0.85], p: [side * 0.24, -1.95, -0.4], outline: 0.06 });
      const tip = blob(1, 'wing3', { s: [0.34, 1.2, 0.68], p: [side * 0.28, -2.8, -0.7], outline: 0.06 });
      inner.add(tip, mid, top);
      w.add(inner);
      w.userData.side = side;
      bp.add(w);
      this.wings.push(w);
    }

    // neck + head (big, round, chibi)
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 3.45, 0.25);
    this.headPivot.rotation.order = 'YXZ';
    bp.add(this.headPivot);
    this.head = new THREE.Group();
    this.head.position.set(0, 1.55, 0.35);
    this.headPivot.add(this.head);
    const hd = this.head;
    hd.add(blob(2.05, 'body', { s: [1, 0.97, 0.98], outline: 0.08 }));
    hd.add(blob(1.8, 'face', { s: [1.0, 0.88, 0.62], p: [0, -0.1, 0.95], outline: 0 })); // orange face
    // little crest tuft
    this.crest = new THREE.Group();
    this.crest.add(
      cone(0.36, 1.0, 'face', { p: [0, 2.05, 0.1], rot: [-0.3, 0, 0] }),
      cone(0.3, 0.8, 'body', { p: [0.32, 1.95, -0.2], rot: [-0.55, 0, -0.35] }),
      cone(0.3, 0.8, 'body', { p: [-0.32, 1.95, -0.2], rot: [-0.55, 0, 0.35] }),
    );
    hd.add(this.crest);
    // big cartoon eyes with a white eye-ring
    this.eyes = [];
    const white = toon('#ffffff');
    const black = new THREE.MeshBasicMaterial({ color: '#1a1030' });
    const shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const sx of [-1, 1]) {
      const e = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 20), white);
      ball.scale.z = 0.75;
      const ol = new THREE.Mesh(ball.geometry, OUTLINE); ol.scale.set(1.08, 1.08, 0.8); ol.userData.outline = true;
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), black);
      pupil.position.z = 0.3; pupil.scale.z = 0.55;
      const hi = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), shine); hi.position.set(0.14, 0.17, 0.56);
      const hi2 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), shine); hi2.position.set(-0.13, -0.14, 0.56);
      e.add(ol, ball, pupil, hi, hi2);
      e.position.set(sx * 0.8, 0.4, 1.66);
      e.rotation.y = sx * 0.36;
      hd.add(e);
      this.eyes.push(e);
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), new THREE.MeshBasicMaterial({ color: '#ff6f9a', transparent: true, opacity: 0.55 }));
      blush.scale.set(1, 0.55, 0.3);
      blush.position.set(sx * 1.3, -0.45, 1.5); blush.rotation.y = sx * 0.75;
      hd.add(blush);
      (this.blushes = this.blushes || []).push(blush);
      // realistic eye: dark brown eye inside a bare white ring (like a real sun conure)
      const re = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 16), new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.7 }));
      ring.scale.z = 0.45;
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.29, 24, 16), new THREE.MeshStandardMaterial({ color: '#2b1a10', roughness: 0.15, metalness: 0.1 }));
      iris.position.z = 0.12; iris.scale.z = 0.7;
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), shine); glint.position.set(0.09, 0.1, 0.33);
      const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), shine); glint2.position.set(-0.08, -0.08, 0.33);
      re.add(ring, iris, glint, glint2);
      re.position.set(sx * 1.28, 0.5, 1.52);
      re.rotation.y = sx * 0.72;
      re.visible = false;
      hd.add(re);
      (this.realEyes = this.realEyes || []).push(re);
    }
    // small dark hooked beak
    const beak = new THREE.Group();
    beak.add(blob(0.7, 'beak', { s: [0.75, 0.82, 0.92], p: [0, -0.3, 1.95], outline: 0.05 }));
    beak.add(cone(0.34, 0.9, 'beak', { p: [0, -0.88, 2.42], rot: [Math.PI - 0.75, 0, 0], outline: 0.045 }));
    hd.add(beak);
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, -0.72, 1.55);
    this.jaw.add(blob(0.45, '#4a4458', { s: [0.66, 0.45, 0.8], p: [0, -0.1, 0.38], outline: 0.04 }));
    hd.add(this.jaw);

    // legs + feet stay planted on the perch
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.0, 10), toon(COL.feet));
      leg.position.set(sx * 0.7, -0.1, 2.5);
      root.add(leg);
      for (const [dx, dz, ry] of [[-0.18, 0.45, 0.3], [0.18, 0.45, -0.3], [0, -0.35, Math.PI]]) {
        const toe = blob(0.2, COL.feet, { s: [0.9, 0.75, 2.0], p: [sx * 0.7 + dx, -0.55, 2.6 + dz], rot: [0, ry, 0], outline: 0.03, seg: 12 });
        root.add(toe);
      }
    }

    // invisible tap targets
    const inv = new THREE.MeshBasicMaterial({ visible: false });
    this.headHit = new THREE.Mesh(new THREE.SphereGeometry(2.3, 10, 8), inv);
    this.head.add(this.headHit);
    this.bodyHit = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), inv);
    this.bodyHit.position.set(0, 1.7, 0);
    bp.add(this.bodyHit);
    this.headHit.userData.part = 'head';
    this.bodyHit.userData.part = 'body';

    this.p = { fold: 1, flap: 0, jaw: 0, yaw: 0, pitch: 0, tilt: 0, neck: 0, body: 0, sway: 0, twist: 0, lift: 0, squash: 0, wingR: 0, wingL: 0, puff: 0, flip: 0 };
    // autonomous life
    this.home = new THREE.Vector3(0, 0, 2.4);
    this.base = this.home.clone();
    this.facing = 0; this.faceGoal = 0;
    this.move = null; this.act = null; this.queue = [];
    this.auto = true; this.pauseUntil = 2;
    this.onEvent = () => {};
    this.world = null; this.stats = null;
    this.groundSince = 0;
    this.squint = false;
    this.timers = {}; this.durs = {};
    this.sleeping = false; this.speaking = false; this.mood = 1; this.t = 0;
    this.look = { yaw: 18, pitch: 0 }; this.lookUntil = 0;
    this.idle = { yaw: 18, pitch: 0, tilt: 0, next: 1 };
    this.blinkT = 2; this.eyeOpen = 1;
    this.accessory = null;
    this.style = 'cartoon';
    this.primNodes = [
      ...this.bodyPivot.children.filter(o => o !== this.headPivot && o !== this.bodyHit),
      ...this.head.children.filter(o => o !== this.headHit),
      ...this.rig.children.filter(o => o !== this.bodyPivot),
    ];
    this.feathered = null;
  }

  // ---------- feathered realistic bird (built from realbird.js and fitted to this rig) ----------
  buildFeathered(colors) {
    this.clearFeathered();
    const S = 3.2;
    const fb = buildRealBird(colors);
    // body: maps the model's feet (0, 0.175, 0.08) onto this rig's perch grip
    const bodyWrap = new THREE.Group();
    bodyWrap.scale.setScalar(S);
    bodyWrap.position.set(0, -1.71, 0.144);
    bodyWrap.add(fb.bodyG);
    this.bodyPivot.add(bodyWrap);
    const headWrap = new THREE.Group();
    fb.headG.position.set(0, 0, 0);
    headWrap.scale.setScalar(S);
    headWrap.position.copy(fb.headCenter).multiplyScalar(-S);
    headWrap.add(fb.headG);
    this.head.add(headWrap);
    const feetWrap = new THREE.Group();
    feetWrap.scale.setScalar(S);
    feetWrap.position.set(0, -1.11, 2.344);
    feetWrap.add(fb.feetG);
    this.rig.add(feetWrap);
    this.feathered = { fb, wraps: [bodyWrap, headWrap, feetWrap] };
  }
  clearFeathered() {
    if (!this.feathered) return;
    for (const w of this.feathered.wraps) {
      w.parent.remove(w);
      w.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    this.feathered = null;
  }
  showFeathered(on) {
    for (const n of this.primNodes) n.visible = !on;
    if (this.feathered) for (const w of this.feathered.wraps) w.visible = on;
    if (on) { this.head.scale.setScalar(1); this.head.position.set(0, 1.3, 0.53); }
  }

  setColors(c) {
    this.colors = Object.assign({}, c);
    if (this.style === 'real') {
      clearTimeout(this._rb);
      const go = () => { this.buildFeathered(this.colors); this.showFeathered(true); };
      if (!this.feathered) go(); else this._rb = setTimeout(go, 250);
    } for (const k in M) if (c[k]) { M[k].color.set(c[k]); if (RM[k]) { RM[k].color.set(c[k]); if (RM[k].sheenColor) RM[k].sheenColor.set(c[k]).lerp(new THREE.Color('#ffffff'), 0.35); } } }

  // 'cartoon' = big head, big eyes, outlines; 'real' = real sun-conure shape, feathers, small eyes
  setStyle(style) {
    const real = style === 'real';
    this.style = real ? 'real' : 'cartoon';
    if (!real) this.showFeathered(false);
    this.rig.traverse(o => {
      if (!o.isMesh || o.userData.part) return;
      if (o.userData.outline) { o.visible = !real; return; }
      if (this.realEyes.includes(o.parent) || this.blushes.includes(o) || this.eyes.includes(o.parent)) return;
      if (!o.material || !(o.material.isMeshToonMaterial || o.userData.toonMat)) return;
      if (!o.userData.toonMat) o.userData.toonMat = o.material;
      o.material = real ? realFor(o) : o.userData.toonMat;
    });
    for (const e of this.eyes) e.visible = !real;
    for (const e of this.realEyes) e.visible = real;
    for (const b of this.blushes) b.visible = !real;
    this.crestStyleHidden = real;
    this.crest.visible = !real && !(this.accessory && this.accessory.userData.hidesCrest);
    this.head.scale.setScalar(real ? 0.8 : 1);
    this.head.position.set(0, real ? 1.2 : 1.55, real ? 0.55 : 0.35);
    this.bodyBlob.scale.set(real ? 0.92 : 1, real ? 1.22 : 1.1, real ? 1.02 : 0.95);
    this.tail.scale.set(1, 1, real ? 1.7 : 1);
    this.tail.rotation.x = real ? 0.72 : 0.6;
    for (const w of this.wings) { const inner = w.children[0]; inner.scale.set(real ? 0.85 : 1, real ? 1.2 : 1, real ? 1.15 : 1); }
    if (real && this.colors && !this.feathered) this.buildFeathered(this.colors);
    if (real) this.showFeathered(true);
    if (this.accessory) this.setAccessory(this.accessory);
  }

  play(name, dur) { this.timers[name] = dur; this.durs[name] = dur; }
  busy() { return Object.values(this.timers).some(v => v > 0); }
  lookAtNdc(x, y) {
    this.look.yaw = THREE.MathUtils.clamp(x * 45 + 10, -40, 50);
    this.look.pitch = THREE.MathUtils.clamp(-y * 30 + 5, -25, 25);
    this.lookUntil = this.t + 2.5;
  }
  headWorld(v = new THREE.Vector3()) { return this.head.getWorldPosition(v); }

  update(dt) {
    this.t += dt;
    const t = this.t, T = this.timers, p = this.p;
    for (const k in T) if (T[k] > 0) T[k] = Math.max(0, T[k] - dt);
    const prog = k => 1 - T[k] / this.durs[k];

    if (t > this.idle.next) {
      const r = Math.random();
      this.idle.yaw = r < 0.5 ? 18 + (Math.random() - 0.5) * 20 : (Math.random() - 0.5) * 80;
      this.idle.pitch = (Math.random() - 0.5) * 16;
      this.idle.tilt = Math.random() < 0.4 ? (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 14) : 0;
      this.idle.next = t + 1.5 + Math.random() * 3;
      if (Math.random() < 0.12 && !this.sleeping) this.play('ruffle', 0.6);
    }
    const looking = t < this.lookUntil;
    const g = {
      fold: 1, flap: 0, jaw: 0,
      yaw: (looking ? this.look.yaw : this.idle.yaw) - this.facing / D,
      pitch: looking ? this.look.pitch : this.idle.pitch,
      tilt: looking ? 0 : this.idle.tilt,
      neck: 0, body: Math.sin(t * 2.2) * 1.2, sway: 0, twist: 0, lift: 0, squash: Math.sin(t * 2.2) * 0.012,
      wingR: 0, wingL: 0, puff: 0, flip: 0,
    };
    this.squint = false;
    let fast = 12;
    if (this.mood < 0.35 && !this.sleeping) { g.pitch += 14; g.body += 6; g.tilt *= 0.3; }
    this.runAuto(dt, g);
    if (this.sleeping && !this.move && this.atHome()) { g.yaw = 10; g.pitch = 22; g.neck = 6; g.tilt = 14; g.body = 6 + Math.sin(t * 1.3) * 1.5; g.squash = Math.sin(t * 1.3) * 0.03; }
    if (T.listen > 0) { g.yaw = 18 - this.facing / D; g.pitch = -6; g.tilt = 24 * Math.sin(Math.min(1, prog('listen') * 6) * Math.PI / 2); g.flip = 0; }
    if (T.tilt > 0) { g.tilt = 28 * Math.sin(prog('tilt') * Math.PI); g.yaw = 18; g.pitch = -5; }
    if (T.pet > 0) { g.tilt = 24; g.pitch = -8; g.yaw = 22; g.jaw = 8; g.body = -4; }
    if (T.ruffle > 0) { g.fold = 0.85; g.flap = Math.sin(t * 40) * 6; g.squash = Math.sin(t * 40) * 0.03; }
    if (T.eat > 0) {
      const peck = Math.max(0, Math.sin(t * 9));
      g.yaw = 0; g.pitch = 20 + 25 * peck; g.neck = 5 + 10 * peck; g.body = 8 * peck; g.jaw = 22 * (1 - peck); g.tilt = 0; fast = 25;
    }
    if (T.dance > 0) {
      const s = Math.sin(t * 7);
      g.sway = s * 13; g.tilt = -s * 14; g.lift = Math.abs(s) * 0.7; g.fold = 0.7; g.flap = Math.sin(t * 14) * 18;
      g.pitch = Math.sin(t * 14) * 8; g.yaw = 18 + Math.cos(t * 3.5) * 25; g.squash = -Math.abs(s) * 0.06; fast = 22;
    }
    if (T.flap > 0) {
      const k = Math.sin(prog('flap') * Math.PI);
      g.fold = lerp(1, 0.1, Math.min(1, k * 2.5)); g.flap = Math.sin(t * 20) * 40 * Math.min(1, k * 2);
      g.lift = 1.2 * k + Math.sin(t * 20) * 0.15 * k; g.pitch = -10; fast = 25;
    }
    if (T.hop > 0) { const k = prog('hop'); g.lift = Math.sin(k * Math.PI) * 1.6; g.fold = 0.85; g.squash = k < 0.15 || k > 0.85 ? 0.08 : -0.06; fast = 25; }
    if (T.tickle > 0) {
      g.sway = Math.sin(t * 32) * 9; g.jaw = 26; g.fold = 0.55; g.flap = Math.sin(t * 26) * 22;
      g.tilt = Math.sin(t * 16) * 18; g.lift = Math.abs(Math.sin(t * 16)) * 0.5; g.squash = Math.sin(t * 32) * 0.05; fast = 30;
    }
    if (T.shake > 0) { g.twist = Math.sin(t * 42) * 16; g.yaw = Math.sin(t * 42 + 1) * 28; g.fold = 0.45; g.flap = Math.sin(t * 36) * 28; fast = 35; }
    if (this.speaking) g.jaw = Math.max(g.jaw, 6 + Math.abs(Math.sin(t * 15)) * 24);

    // eyes: blink, close when sleeping, happy squint
    this.blinkT -= dt;
    let open = 1;
    if (this.blinkT < 0) { open = 0.1; if (this.blinkT < -0.13) this.blinkT = 2 + Math.random() * 3.5; }
    if (this.sleeping && this.atHome()) open = 0.08;
    else if (this.squint) open = 0.4;
    else if (T.tickle > 0 || T.pet > 0 || T.dance > 0) open = 0.45;
    this.eyeOpen = lerp(this.eyeOpen, open, Math.min(1, dt * 25));

    const k = Math.min(1, dt * fast);
    for (const key in p) p[key] = lerp(p[key], g[key], key === 'jaw' ? Math.min(1, dt * 30) : key === 'flip' ? Math.min(1, dt * 5) : k);
    // turn smoothly toward faceGoal
    let df = this.faceGoal - this.facing;
    while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
    this.facing += df * Math.min(1, dt * 6);
    this.updateBall(dt);
    this.apply(t);
  }

  apply(t = 0) {
    const p = this.p;
    this.bodyPivot.rotation.set(p.body * D, p.twist * D, p.sway * D);
    const pf = 1 + p.puff;
    this.bodyPivot.scale.set((1 - p.squash * 0.6) * pf, (1 + p.squash) * (1 + p.puff * 0.6), (1 - p.squash * 0.6) * pf);
    this.headPivot.rotation.set((p.pitch + p.neck) * D, p.yaw * D, -p.tilt * D);
    this.jaw.rotation.x = p.jaw * D;
    for (const w of this.wings) {
      const s = w.userData.side;
      w.rotation.set(0, 0, s * ((1 - p.fold) * 75 + p.flap + (s > 0 ? p.wingR : p.wingL)) * D);
      w.children[0].rotation.x = lerp(0.1, 0.45, p.fold);
    }
    this.tail.rotation.y = Math.sin(t * 1.7) * 0.06 + p.sway * D * 0.6;
    if (this.feathered && this.style === 'real') {
      const fb = this.feathered.fb;
      for (const w of fb.wings) { const sd = w.userData.side; w.rotation.set(0, 0, sd * ((1 - p.fold) * 70 + p.flap + (sd > 0 ? p.wingR : p.wingL)) * D); }
      fb.tailG.rotation.y = Math.sin(t * 1.7) * 0.06 + p.sway * D * 0.6;
      fb.jaw.rotation.x = p.jaw * D * 0.8;
      for (const l of fb.lids) l.scale.y = Math.max(0.001, 1 - this.eyeOpen);
    }
    for (const e of this.eyes) { e.scale.y = this.eyeOpen; const show = this.eyeOpen > 0.3; for (let i = 2; i < e.children.length; i++) e.children[i].visible = show; }
    if (this.realEyes) for (const e of this.realEyes) { e.scale.y = Math.max(0.12, this.eyeOpen); const show = this.eyeOpen > 0.3; for (let i = 1; i < e.children.length; i++) e.children[i].visible = show; }
    this.obj.position.set(this.base.x, this.base.y + p.lift - 1.7 * p.flip, this.base.z);
    this.obj.rotation.set(0, this.facing, p.flip * Math.PI);
  }

  // ---------------- autonomous behaviour ----------------
  atHome() { return this.base.distanceTo(this.home) < 0.3; }
  onGround() { return this.base.y < -2; }
  attention(sec) {
    this.pauseUntil = Math.max(this.pauseUntil, this.t + sec);
    if (this.act && !this.act.keep) { this.act = null; }
    this.queue = [];
  }
  setAuto(on) {
    this.auto = on;
    this.move = null; this.act = null; this.queue = [];
    if (!on) { this.base.copy(this.home); this.facing = this.faceGoal = 0; this.p.flip = 0; }
  }
  groundY(x, z) { return this.world ? this.world.groundY(x, z) : -5.8; }
  groundSpot() {
    for (let i = 0; i < 20; i++) {
      const x = (Math.random() - 0.5) * 16, z = 3.5 + Math.random() * 5;
      if (Math.abs(x) < 3.4 && z < 6) continue; // perch stand
      if (this.world && this.world.bath && Math.hypot(x - this.world.bath.position.x, z - this.world.bath.position.z) < 2.4) continue;
      return new THREE.Vector3(x, this.groundY(x, z) + 0.7, z);
    }
    return new THREE.Vector3(-5, this.groundY(-5, 6) + 0.7, 6);
  }
  flyTo(to, { face = 0, done } = {}) {
    const from = this.base.clone();
    const dist = from.distanceTo(to);
    const dir = Math.atan2(to.x - from.x, to.z - from.z);
    this.move = { type: 'fly', from, to: to.clone(), t: 0, dur: Math.max(1.1, dist / 7), arc: Math.max(1.5, dist * 0.25), face: dir, landFace: face, done };
    this.onEvent('takeoff');
  }
  walkTo(to, { side = false, done } = {}) {
    const from = this.base.clone();
    const dist = from.distanceTo(to);
    if (dist < 0.05) { done && done(); return; }
    const dir = Math.atan2(to.x - from.x, to.z - from.z);
    this.move = { type: side ? 'side' : 'walk', from, to: to.clone(), t: 0, dur: dist / (side ? 1.6 : 2.0), face: dir, done };
  }
  doAct(dur, fn, { face = null, keep = false } = {}) {
    this.act = { t: 0, dur, fn, keep };
    if (face !== null) this.faceGoal = face;
  }
  seq(...steps) { this.queue.push(...steps); }

  runAuto(dt, g) {
    const t = this.t;
    if (this.move) {
      const m = this.move; m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      if (m.type === 'fly') {
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        this.base.lerpVectors(m.from, m.to, e);
        this.base.y += Math.sin(k * Math.PI) * m.arc;
        g.fold = 0.06; g.flap = Math.sin(t * 24) * 42; g.body = 22; g.pitch = -14; g.flip = 0;
        this.faceGoal = k > 0.88 ? m.landFace : m.face;
        if (k > 0.82) { g.fold = 0.35; g.flap = Math.sin(t * 24) * 22; g.body = -12; }
      } else {
        this.base.lerpVectors(m.from, m.to, k);
        if (!this.onGround()) this.base.y = this.home.y;
        else this.base.y = this.groundY(this.base.x, this.base.z) + 0.7;
        const step = Math.sin(m.t * 13);
        g.sway = step * 8; g.lift = Math.abs(step) * 0.25; g.fold = 0.95; g.tilt += -step * 6;
        if (m.type === 'walk') this.faceGoal = m.face; else this.faceGoal = 0;
      }
      if (k >= 1) {
        this.base.copy(m.to); this.move = null;
        if (m.type === 'fly') { this.onEvent('land'); this.play('hop', 0.3); this.faceGoal = m.landFace; }
        m.done && m.done();
      }
      return;
    }
    if (this.act) {
      const a = this.act; a.t += dt;
      a.fn(g, a.t, a);
      if (a.t >= a.dur) this.act = null;
      return;
    }
    if (!this.auto || t < this.pauseUntil) return;
    if (this.sleeping) {
      if (!this.atHome()) { this.queue = []; this.flyTo(this.home, { face: 0 }); }
      return;
    }
    if (this.queue.length) { this.queue.shift()(); return; }
    this.choose();
  }

  choose() {
    const st = this.stats || { food: 80, energy: 80, clean: 80 };
    const W = this.onGround()
      ? { wait: 1.2, wander: 2.5, peckGround: 1.5, ball: 1.6, bath: st.clean < 95 ? 1.6 : 0.5, toPerch: 1 + (this.t - this.groundSince) / 12 }
      : { wait: 2.5, preen: 2, stretch: 1.2, scratch: 1, fluff: 1, bob: 1, whistle: 0.8, yawn: st.energy < 50 ? 2 : 0.3, hang: 0.8, walkPerch: 2.4, eatBowl: st.food < 85 ? 1.4 : 0.4, drink: 1, toGround: 1.6, dance: 0.4 };
    let sum = 0; for (const k in W) sum += W[k];
    let r = Math.random() * sum, pick = 'wait';
    for (const k in W) { r -= W[k]; if (r <= 0) { pick = k; break; } }
    this.start(pick);
  }

  start(name) {
    const side = Math.random() < 0.5 ? 1 : -1;
    const env = (tt, dur, edge = 0.35) => Math.min(1, tt / edge, (dur - tt) / edge);
    const ev = (a, key, every, name2) => { if (a.t - (a[key] || -9) > every) { a[key] = a.t; this.onEvent(name2); } };
    const perchX = x => new THREE.Vector3(x, this.home.y, this.home.z);
    switch (name) {
      case 'wait': this.doAct(1.5 + Math.random() * 2.5, () => {}); break;
      case 'preen': this.doAct(3, (g, tt) => {
        g.yaw = side * 80; g.pitch = 38; g.tilt = -side * 20; g.jaw = Math.abs(Math.sin(tt * 14)) * 14;
        if (side > 0) g.wingR = 14; else g.wingL = 14;
        this.squint = true;
      }, { face: 0 }); break;
      case 'stretch': this.doAct(1.8, (g, tt) => {
        const e = env(tt, 1.8, 0.4);
        if (side > 0) g.wingR = 95 * e; else g.wingL = 95 * e;
        g.sway = -side * 8 * e; g.pitch = -6; g.squash = -0.04 * e;
      }, { face: 0 }); this.seq(() => this.doAct(0.4, () => {})); break;
      case 'scratch': this.doAct(1.6, (g, tt) => {
        g.tilt = 34 + Math.sin(tt * 34) * 5; g.pitch = 12; g.yaw = 18; this.squint = true;
        g.lift = 0.05;
      }, { face: 0 }); break;
      case 'fluff': this.doAct(1.4, (g, tt) => {
        const e = env(tt, 1.4, 0.3);
        g.puff = 0.16 * e; g.flap = Math.sin(tt * 40) * 5 * e; g.fold = 1 - 0.12 * e;
      }); this.onEvent('ruffle'); break;
      case 'bob': this.doAct(3, (g, tt) => {
        g.pitch = Math.sin(tt * 9) * 16; g.body = Math.sin(tt * 9) * 4; g.yaw = 18 - this.facing / D;
      }, { face: 0 }); this.onEvent('whistle'); break;
      case 'whistle': this.doAct(1.6, (g, tt) => { g.pitch = -14; g.jaw = 6 + Math.abs(Math.sin(tt * 12)) * 8; g.puff = 0.06; }, { face: 0 }); this.onEvent('whistle'); break;
      case 'yawn': this.doAct(1.6, (g, tt) => {
        const e = env(tt, 1.6, 0.5);
        g.jaw = 34 * e; g.pitch = -18 * e; g.wingR = g.wingL = 12 * e; this.squint = e > 0.5;
      }, { face: 0 }); break;
      case 'hang': this.doAct(4.5, (g, tt, a) => {
        const e = env(tt, 4.5, 0.6);
        g.flip = e > 0.5 ? 1 : 0; g.sway = Math.sin(tt * 2.5) * 12 * e; g.fold = 0.9; g.jaw = 8;
        if (!a.gig && tt > 0.8) { a.gig = true; this.onEvent('giggle'); }
      }, { face: 0 }); break;
      case 'walkPerch': {
        let x = (Math.random() - 0.5) * 6.4;
        if (Math.abs(x - this.base.x) < 1.2) x = -x;
        this.walkTo(perchX(x), { side: true });
        break;
      }
      case 'eatBowl':
        this.walkTo(perchX(2.9), { side: true });
        this.seq(() => this.doAct(3.2, (g, tt, a) => {
          const peck = Math.max(0, Math.sin(tt * 8));
          g.yaw = 0; g.pitch = 30 + 32 * peck; g.neck = 10 + 14 * peck; g.body = 10 * peck; g.jaw = 18 * (1 - peck);
          ev(a, 'c', 0.78, 'crunch');
        }, { face: Math.PI / 2 }), () => this.doAct(0.5, () => {}, { face: 0 }));
        break;
      case 'drink':
        this.walkTo(perchX(-2.9), { side: true });
        this.seq(() => this.doAct(3.4, (g, tt, a) => {
          const c = (tt % 1.7) / 1.7;
          const dip = c < 0.45;
          g.yaw = 0; g.pitch = dip ? 55 : -28; g.neck = dip ? 16 : -6; g.body = dip ? 10 : -6; g.jaw = dip ? 10 : 4;
          if (!dip && !a['s' + Math.floor(tt / 1.7)]) { a['s' + Math.floor(tt / 1.7)] = true; this.onEvent('sip'); }
        }, { face: -Math.PI / 2 }), () => this.doAct(0.5, () => {}, { face: 0 }));
        break;
      case 'dance': this.play('dance', 3.2); this.onEvent('music'); this.doAct(3.2, () => {}); break;
      case 'toGround': {
        const to = this.groundSpot();
        this.flyTo(to, { face: 0.3 * side, done: () => { this.groundSince = this.t; } });
        break;
      }
      case 'toPerch': this.flyTo(perchX((Math.random() - 0.5) * 4), { face: 0 }); break;
      case 'wander': this.walkTo(this.groundSpot()); this.seq(() => this.doAct(0.6, () => {}, { face: 0.3 * side })); break;
      case 'peckGround': this.doAct(2.4, (g, tt, a) => {
        const peck = Math.max(0, Math.sin(tt * 7));
        g.pitch = 40 + 30 * peck; g.neck = 12 + 12 * peck; g.body = 16 * peck; g.yaw = side * 10;
      }); break;
      case 'ball': {
        const ball = this.world && this.world.ball;
        if (!ball) { this.start('wander'); break; }
        const bp = ball.position;
        const ang = Math.random() * Math.PI * 2;
        const behind = new THREE.Vector3(bp.x - Math.sin(ang) * 2.2, 0, bp.z - Math.cos(ang) * 2.2);
        behind.x = THREE.MathUtils.clamp(behind.x, -8, 8); behind.z = THREE.MathUtils.clamp(behind.z, 3.5, 9);
        behind.y = this.groundY(behind.x, behind.z) + 0.7;
        this.walkTo(behind);
        this.seq(() => {
          const through = new THREE.Vector3(bp.x + Math.sin(ang) * 0.6, 0, bp.z + Math.cos(ang) * 0.6);
          through.y = this.groundY(through.x, through.z) + 0.7;
          this.walkTo(through);
        }, () => this.doAct(0.8, (g) => { g.yaw = 18 - this.facing / D; g.jaw = 12; }, { face: 0.2 }));
        break;
      }
      case 'bath': {
        const b = this.world && this.world.bath;
        if (!b) { this.start('wander'); break; }
        const to = new THREE.Vector3(b.position.x, b.userData.waterY + 0.35, b.position.z);
        this.flyTo(to, { face: -0.3 });
        this.seq(() => this.doAct(3.6, (g, tt, a) => {
          g.twist = Math.sin(tt * 36) * 14; g.fold = 0.4; g.flap = Math.sin(tt * 30) * 30; g.puff = 0.1;
          g.pitch = 25 + Math.sin(tt * 18) * 15; this.squint = true;
          ev(a, 'sp', 0.55, 'splash');
        }), () => {
          const out = this.groundSpot();
          this.flyTo(out, { face: 0 });
        }, () => this.doAct(1.2, (g, tt) => { g.twist = Math.sin(tt * 44) * 16; g.flap = Math.sin(tt * 36) * 20; g.fold = 0.5; }));
        break;
      }
      default: this.doAct(1, () => {});
    }
  }

  updateBall(dt) {
    const ball = this.world && this.world.ball;
    if (!ball) return;
    const v = ball.userData.vel;
    if (this.onGround() && !this.move?.type?.startsWith('fly')) {
      const dx = ball.position.x - this.base.x, dz = ball.position.z - (this.base.z + 0.4);
      const d = Math.hypot(dx, dz);
      if (d < 1.9 && d > 0.01) {
        const push = (1.9 - d) * 9;
        v.x += (dx / d) * push * dt * 6; v.z += (dz / d) * push * dt * 6;
        if (!ball.userData.hitT || this.t - ball.userData.hitT > 0.6) { ball.userData.hitT = this.t; this.onEvent('ball'); }
      }
    }
    ball.position.x += v.x * dt; ball.position.z += v.z * dt;
    if (ball.position.x < -9 || ball.position.x > 9) { v.x *= -0.7; ball.position.x = THREE.MathUtils.clamp(ball.position.x, -9, 9); }
    if (ball.position.z < 3.2 || ball.position.z > 9.5) { v.z *= -0.7; ball.position.z = THREE.MathUtils.clamp(ball.position.z, 3.2, 9.5); }
    if (Math.abs(ball.position.x) < 3 && ball.position.z < 5.4) { v.z = Math.abs(v.z) + 0.5; }
    const fr = Math.max(0, 1 - dt * 1.3); v.x *= fr; v.z *= fr;
    ball.position.y = this.groundY(ball.position.x, ball.position.z) + 0.75;
    ball.rotation.x += v.z * dt / 0.75; ball.rotation.z -= v.x * dt / 0.75;
  }

  setAccessory(mesh) {
    if (this.accessory) { this.accessory.parent.remove(this.accessory); this.accessory = null; }
    this.crest.visible = !this.crestStyleHidden && !(mesh && mesh.userData.hidesCrest);
    if (!mesh) return;
    if (!mesh.userData.base) mesh.userData.base = { p: mesh.position.clone(), s: mesh.scale.clone() };
    const k = this.style === 'real' ? 0.72 : 1;
    mesh.position.copy(mesh.userData.base.p).multiplyScalar(k);
    mesh.scale.copy(mesh.userData.base.s).multiplyScalar(k);
    this.head.add(mesh);
    this.accessory = mesh;
  }

  // A still, real-size copy for AR viewers (meters, feet on the ground)
  exportModel() {
    const wasFeathered = this.style === 'real' && this.feathered;
    if (wasFeathered) {
      this.showFeathered(false);
      for (const e of this.eyes) e.visible = false;
      for (const b of this.blushes) b.visible = false;
      this.crest.visible = false;
      this.head.scale.setScalar(0.8); this.head.position.set(0, 1.2, 0.55);
    }
    const saveLift = this.obj.position.y, saveRot = this.obj.rotation.clone();
    this.obj.position.y = 0; this.obj.rotation.set(0, 0, 0);
    this.obj.updateMatrixWorld(true);
    const out = new THREE.Group();
    const box = new THREE.Box3();
    const mats = new Map();
    this.obj.traverse(o => {
      if (!o.isMesh || o.userData.outline || o.userData.part || !o.visible) return;
      let vis = true; o.traverseAncestors(a => { if (a.visible === false) vis = false; });
      if (!vis || (o.material && o.material.visible === false)) return;
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      if (geo.attributes.normal) geo.computeVertexNormals();
      const src = o.material;
      let m = mats.get(src);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color: src.color ? src.color.clone() : new THREE.Color('#fff'), roughness: 0.55, metalness: 0, map: src.map || null });
        if (src.metalness) m.metalness = src.metalness;
        mats.set(src, m);
      }
      const mesh = new THREE.Mesh(geo, m);
      out.add(mesh);
      geo.computeBoundingBox(); box.union(geo.boundingBox);
    });
    this.obj.position.y = saveLift; this.obj.rotation.copy(saveRot);
    if (wasFeathered) this.showFeathered(true);
    const S = 0.3 / (box.max.y - box.min.y);
    const c = box.getCenter(new THREE.Vector3());
    for (const m of out.children) { m.geometry.translate(-c.x, -box.min.y, -c.z); m.geometry.scale(S, S, S); }
    out.name = 'Parrot';
    return out;
  }
}
