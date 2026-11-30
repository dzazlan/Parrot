// A soft, friendly cartoon macaw built from smooth shapes, with procedural animation.
import * as THREE from 'three';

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
const M = {}; // shared materials per colour part
for (const k of ['body', 'face', 'wing1', 'wing2', 'wing3', 'tail', 'tip', 'beak']) M[k] = toon('#ffffff');
const OUTLINE = new THREE.MeshBasicMaterial({ color: COL.outline, side: THREE.BackSide });

// ellipsoid mesh with an optional cartoon outline
function blob(r, color, { s = [1, 1, 1], p = [0, 0, 0], rot = [0, 0, 0], outline = 0.06, seg = 32 } = {}) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
  const m = new THREE.Mesh(geo, M[color] || toon(color));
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
  g.add(new THREE.Mesh(geo, M[color] || toon(color)));
  if (outline) { const o = new THREE.Mesh(geo, OUTLINE); o.scale.setScalar(1 + outline / r); o.userData.outline = true; g.add(o); }
  g.position.set(...p); g.rotation.set(...rot);
  return g;
}

export class CartoonParrot {
  constructor() {
    this.obj = new THREE.Group();
    const root = this.obj;

    // body pivots near the hips so the bird can lean, sway and twist
    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 0.6, 2.2);
    root.add(this.bodyPivot);
    const bp = this.bodyPivot;
    const body = blob(2.2, 'body', { s: [1, 1.1, 0.95], p: [0, 1.7, -0.1], outline: 0.08 });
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

    this.p = { fold: 1, flap: 0, jaw: 0, yaw: 0, pitch: 0, tilt: 0, neck: 0, body: 0, sway: 0, twist: 0, lift: 0, squash: 0 };
    this.timers = {}; this.durs = {};
    this.sleeping = false; this.speaking = false; this.mood = 1; this.t = 0;
    this.look = { yaw: 18, pitch: 0 }; this.lookUntil = 0;
    this.idle = { yaw: 18, pitch: 0, tilt: 0, next: 1 };
    this.blinkT = 2; this.eyeOpen = 1;
    this.accessory = null;
  }

  setColors(c) { for (const k in M) if (c[k]) M[k].color.set(c[k]); }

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
      yaw: looking ? this.look.yaw : this.idle.yaw,
      pitch: looking ? this.look.pitch : this.idle.pitch,
      tilt: looking ? 0 : this.idle.tilt,
      neck: 0, body: Math.sin(t * 2.2) * 1.2, sway: 0, twist: 0, lift: 0, squash: Math.sin(t * 2.2) * 0.012,
    };
    let fast = 12;
    if (this.mood < 0.35 && !this.sleeping) { g.pitch += 14; g.body += 6; g.tilt *= 0.3; }
    if (this.sleeping) { g.yaw = 10; g.pitch = 22; g.neck = 6; g.tilt = 14; g.body = 6 + Math.sin(t * 1.3) * 1.5; g.squash = Math.sin(t * 1.3) * 0.03; }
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
    if (this.sleeping) open = 0.08;
    else if (T.tickle > 0 || T.pet > 0 || T.dance > 0) open = 0.45;
    this.eyeOpen = lerp(this.eyeOpen, open, Math.min(1, dt * 25));

    const k = Math.min(1, dt * fast);
    for (const key in p) p[key] = lerp(p[key], g[key], key === 'jaw' ? Math.min(1, dt * 30) : k);
    this.apply(t);
  }

  apply(t = 0) {
    const p = this.p;
    this.bodyPivot.rotation.set(p.body * D, p.twist * D, p.sway * D);
    this.bodyPivot.scale.set(1 - p.squash * 0.6, 1 + p.squash, 1 - p.squash * 0.6);
    this.headPivot.rotation.set((p.pitch + p.neck) * D, p.yaw * D, -p.tilt * D);
    this.jaw.rotation.x = p.jaw * D;
    for (const w of this.wings) {
      const s = w.userData.side;
      w.rotation.set(0, 0, s * ((1 - p.fold) * 75 + p.flap) * D);
      w.children[0].rotation.x = lerp(0.1, 0.45, p.fold);
    }
    this.tail.rotation.y = Math.sin(t * 1.7) * 0.06 + p.sway * D * 0.6;
    for (const e of this.eyes) { e.scale.y = this.eyeOpen; const show = this.eyeOpen > 0.3; for (let i = 2; i < e.children.length; i++) e.children[i].visible = show; }
    this.obj.position.y = p.lift;
  }

  setAccessory(mesh) {
    if (this.accessory) { this.accessory.parent.remove(this.accessory); this.accessory = null; }
    this.crest.visible = !(mesh && mesh.userData.hidesCrest);
    if (!mesh) return;
    this.head.add(mesh);
    this.accessory = mesh;
  }

  // A still, real-size copy for AR viewers (meters, feet on the ground)
  exportModel() {
    const saveLift = this.obj.position.y;
    this.obj.position.y = 0;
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
    this.obj.position.y = saveLift;
    const S = 0.3 / (box.max.y - box.min.y);
    const c = box.getCenter(new THREE.Vector3());
    for (const m of out.children) { m.geometry.translate(-c.x, -box.min.y, -c.z); m.geometry.scale(S, S, S); }
    out.name = 'Parrot';
    return out;
  }
}
