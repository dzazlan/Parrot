// Feathered, realistic sun conure: layered feather cards over a smooth body.
// Built in its own units (feet on a 0.14-radius branch at y=0); the game scales it up.
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

let TEX = null;
export function buildRealBird(P) {
// ---------- shape of the bird (signed distance field) ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmp = new THREE.Vector3();
function sdEll(p, c, r, rotX = 0) {
  let x = p.x - c.x, y = p.y - c.y, z = p.z - c.z;
  if (rotX) { const cs = Math.cos(rotX), sn = Math.sin(rotX); const y2 = y * cs - z * sn; z = y * sn + z * cs; y = y2; }
  const k0 = Math.hypot(x / r.x, y / r.y, z / r.z);
  return (k0 - 1) * Math.min(r.x, r.y, r.z);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const HEAD_C = V(0, 2.02, 0.2), HEAD_R = V(0.42, 0.43, 0.47);
const BEAK_BASE = V(0, 1.95, 0.62);
function sdBody(p) {
  let d = sdEll(p, V(0, 1.08, -0.05), V(0.58, 0.8, 0.6), -0.18);
  d = smin(d, sdEll(p, V(0, 0.98, 0.2), V(0.5, 0.58, 0.46)), 0.3);       // chest & belly
  d = smin(d, sdEll(p, V(0, 0.52, -0.38), V(0.3, 0.3, 0.36), 0.5), 0.3);  // lower back to tail
  d = smin(d, sdEll(p, V(0, 1.7, 0.1), V(0.4, 0.38, 0.4)), 0.3);    // neck
  return d;
}
const sdHead = p => sdEll(p, HEAD_C, HEAD_R);
const sdAll = p => smin(sdBody(p), sdHead(p), 0.22);
function gradient(f, p) {
  const e = 0.003;
  return V(f(V(p.x + e, p.y, p.z)) - f(V(p.x - e, p.y, p.z)), f(V(p.x, p.y + e, p.z)) - f(V(p.x, p.y - e, p.z)), f(V(p.x, p.y, p.z + e)) - f(V(p.x, p.y, p.z - e))).normalize();
}
function toSurface(p, f = sdAll) { const q = p.clone(); for (let i = 0; i < 6; i++) q.addScaledVector(gradient(f, q), -f(q)); return q; }

// radial ray-march a sphere onto an SDF surface
function sdfMesh(f, center, wS = 140, hS = 100) {
  const g = new THREE.SphereGeometry(1, wS, hS);
  const pos = g.attributes.position, dir = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();
    let a = 0, b = 0.02;
    while (b < 3) { p.copy(center).addScaledVector(dir, b); if (f(p) > 0) break; a = b; b += 0.02; }
    for (let k = 0; k < 14; k++) { const m = (a + b) / 2; p.copy(center).addScaledVector(dir, m); if (f(p) > 0) b = m; else a = m; }
    p.copy(center).addScaledVector(dir, (a + b) / 2);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------- plumage colours ----------
const col = (h) => new THREE.Color(h);
const C = {
  gold: col(P.body).lerp(col('#ffaa00'), 0.15), yellow: col(P.body), orange: col(P.face),
  flame: col(P.face).lerp(col('#ff2a00'), 0.3), green: col(P.wing2), olive: col(P.body).lerp(col(P.wing2), 0.55),
  blue: col(P.wing3), navy: col(P.wing3).multiplyScalar(0.62), tailG: col(P.tail),
  tip: col(P.tip || P.wing3),
};
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const EYE = [V(-0.28, 2.11, 0.5), V(0.28, 2.11, 0.5)].map(e => toSurface(e, sdHead));
function plumage(p, n, out) {
  const hd = tmp.copy(p).sub(HEAD_C);
  const inHead = p.y > 1.8;
  if (inHead) {
    // golden crown, orange face radiating from the eyes and beak
    const fwd = hd.clone().normalize().dot(V(0, -0.05, 1));
    const nearEye = Math.min(p.distanceTo(EYE[0]), p.distanceTo(EYE[1]));
    out.copy(C.gold).lerp(C.yellow, ss(0.1, 0.45, hd.y) * 0.6);
    out.lerp(C.orange, ss(0.3, 0.8, fwd) * 0.9 + ss(0.25, 0.1, nearEye) * 0.3);
    out.lerp(C.flame, ss(0.26, 0.1, nearEye) * 0.55);
    return out;
  }
  // body: golden back, orange chest and belly, olive near the tail, green on the shoulders
  const front = n.z * 0.9 - n.y * 0.15;
  out.copy(C.yellow);
  out.lerp(C.orange, ss(-0.1, 0.55, front) * ss(1.75, 1.2, p.y));
  out.lerp(C.flame, ss(0.3, 0.8, front) * ss(1.25, 0.75, p.y) * 0.6);
  out.lerp(C.olive, ss(0.75, 0.4, p.y) * ss(0.1, -0.5, front) * 0.8);
  const side = Math.abs(p.x);
  const shoulder = ss(0.3, 0.5, side) * ss(0.85, 1.05, p.y) * ss(1.75, 1.5, p.y) * ss(0.35, 0.0, p.z);
  if (shoulder > 0.02) out.lerp(Math.random() < 0.35 ? C.olive : C.green, shoulder * 0.9);
  return out;
}

// ---------- feather textures (drawn on canvas) ----------
function featherCanvas(w, h, long) {
  const col = document.createElement('canvas'); col.width = w; col.height = h;
  const alp = document.createElement('canvas'); alp.width = w; alp.height = h;
  const cx = col.getContext('2d'), ax = alp.getContext('2d');
  ax.fillStyle = '#000'; ax.fillRect(0, 0, w, h);
  const mid = w / 2;
  const half = y => { // vane half-width at height y (0 = root/bottom of canvas)
    const t = 1 - y / h;
    if (long) return (w * 0.42) * Math.min(1, t * 6) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.82) / 0.18, 2)), 0.5);
    return (w * 0.46) * Math.sin(Math.min(Math.PI, t * Math.PI * 1.02)) ** 0.7 * (t < 0.15 ? t / 0.15 * 0.6 + 0.4 : 1);
  };
  // vane silhouette made of many fine barbs
  cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += long ? 2 : 1.5) {
    const hw = half(y);
    if (hw <= 0.5) continue;
    const t = 1 - y / h;
    const down = !long && t < 0.3; // fluffy downy base
    for (const s of [-1, 1]) {
      const reach = hw * (long && s < 0 ? 0.62 : 1) * (0.9 + Math.random() * 0.12);
      ax.strokeStyle = `rgba(255,255,255,${down ? 0.35 + t : 0.95})`;
      ax.lineWidth = long ? 1.6 : 1.4;
      ax.beginPath(); ax.moveTo(mid, y); ax.lineTo(mid + s * reach, y - reach * (long ? 0.55 : 0.75)); ax.stroke();
      const shade = 230 - Math.abs(s * reach) / (w * 0.5) * 40 - Math.random() * 18;
      cx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      cx.lineWidth = 1.2;
      cx.beginPath(); cx.moveTo(mid, y); cx.lineTo(mid + s * reach, y - reach * (long ? 0.55 : 0.75)); cx.stroke();
    }
  }
  // rachis (central shaft)
  const rg = cx.createLinearGradient(0, h, 0, 0);
  rg.addColorStop(0, 'rgba(120,110,95,0.9)'); rg.addColorStop(1, 'rgba(160,150,135,0.25)');
  cx.strokeStyle = rg; cx.lineWidth = long ? 2.2 : 1.6;
  cx.beginPath(); cx.moveTo(mid, h); cx.lineTo(mid, h * 0.04); cx.stroke();
  ax.strokeStyle = '#fff'; ax.lineWidth = long ? 2.2 : 1.6;
  ax.beginPath(); ax.moveTo(mid, h); ax.lineTo(mid, h * (long ? 0.04 : 0.1)); ax.stroke();
  const tc = new THREE.CanvasTexture(col); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 4;
  const ta = new THREE.CanvasTexture(alp); ta.anisotropy = 4;
  return { map: tc, alpha: ta };
}
if (!TEX) TEX = { c: featherCanvas(96, 160, false), f: featherCanvas(48, 512, true) };
const contourTex = TEX.c, flightTex = TEX.f;

// feather geometry: root at y=0, length along +y, gently curved toward the body
function featherGeo(w, h, curl, segX, segY) {
  const g = new THREE.PlaneGeometry(w, h, segX, segY);
  g.translate(0, h / 2, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), t = y / h;
    pos.setZ(i, -curl * h * t * t + 0.12 * w * (x / w) * (x / w) * 4 * 0.25 + 0.02 * h * Math.sin(t * Math.PI));
  }
  g.computeVertexNormals();
  return g;
}

// materials — flight feathers get a per-feather tip colour gradient
function featherMat(tex, withTip) {
  const m = new THREE.MeshPhysicalMaterial({
    map: tex.map, alphaMap: tex.alpha, alphaTest: 0.45, side: THREE.DoubleSide,
    roughness: 0.7, sheen: withTip ? 0.15 : 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#fff2d0'),
  });
  if (withTip) {
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aTip; attribute float aTipStart; varying vec3 vTip; varying float vTipStart; varying float vLen;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvTip = aTip; vTipStart = aTipStart; vLen = uv.y;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTip; varying float vTipStart; varying float vLen;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{ float k = smoothstep(vTipStart, vTipStart + 0.22, vLen); vec3 base = diffuseColor.rgb / max(vColor.rgb, vec3(0.001)); diffuseColor.rgb = base * mix(vColor.rgb, vTip, k); }');
    };
  }
  return m;
}
function depthMat(tex) {
  return new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: tex.alpha, alphaTest: 0.45, side: THREE.DoubleSide });
}

// build an instanced set of feathers from a list of {pos, dir, normal, scale, color, tip, tipStart, lift}
const basisM = new THREE.Matrix4(), sclM = new THREE.Matrix4(), liftM = new THREE.Matrix4();
function placeFeathers(list, geo, mat, dmat) {
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.customDepthMaterial = dmat;
  const tipA = new Float32Array(list.length * 3), tipS = new Float32Array(list.length);
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  list.forEach((f, i) => {
    Z.copy(f.normal).normalize();
    Y.copy(f.dir).addScaledVector(Z, -f.dir.dot(Z)).normalize();
    X.crossVectors(Y, Z).normalize();
    basisM.makeBasis(X, Y, Z);
    liftM.makeRotationX(f.lift ?? 0.22);
    sclM.makeScale(f.scale * (f.sx || 1), f.scale, f.scale);
    M.copy(basisM).multiply(liftM).multiply(sclM);
    M.setPosition(f.pos);
    mesh.setMatrixAt(i, M);
    mesh.setColorAt(i, f.color);
    const tc = f.tip || f.color;
    tipA.set([tc.r, tc.g, tc.b], i * 3); tipS[i] = f.tipStart ?? 2;
  });
  geo.setAttribute('aTip', new THREE.InstancedBufferAttribute(tipA, 3));
  geo.setAttribute('aTipStart', new THREE.InstancedBufferAttribute(tipS, 1));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

// ---------- assemble the bird ----------
const bird = new THREE.Group();
const feetG = new THREE.Group();
const bodyG = new THREE.Group(); bird.add(bodyG);
const NECK = V(0, 1.74, 0.1);
const headPivot = new THREE.Group(); headPivot.position.copy(NECK); bird.add(headPivot);
const headG = new THREE.Group(); headG.position.copy(NECK).multiplyScalar(-1); headPivot.add(headG);

// under-skin meshes coloured like the plumage (fill any gaps between feathers)
function colourGeo(g) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  const cols = new Float32Array(pos.count * 3), p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
    plumage(p, n, c); c.multiplyScalar(0.82);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}
const skinMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.9, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffe8b0') });
const bodyGeo = colourGeo(sdfMesh(sdBody, V(0, 1.1, 0)));
const bodyMesh = new THREE.Mesh(bodyGeo, skinMat); bodyMesh.castShadow = bodyMesh.receiveShadow = true;
bodyG.add(bodyMesh);
const headGeo = colourGeo(sdfMesh(sdHead, HEAD_C, 100, 70));
const headMesh = new THREE.Mesh(headGeo, skinMat); headMesh.castShadow = headMesh.receiveShadow = true;
headG.add(headMesh);

// contour feathers sampled over the surface, each pointing "downhill" like real plumage
const contourGeoBody = featherGeo(0.17, 0.26, 0.16, 3, 6);
const contourGeoHead = featherGeo(0.17, 0.26, 0.16, 3, 6);
const cMat = featherMat(contourTex, false), cDepth = depthMat(contourTex);
function sampleFeathers(mesh, count, isHead) {
  const sampler = new MeshSurfaceSampler(mesh).build();
  const p = new THREE.Vector3(), n = new THREE.Vector3(), out = [];
  for (let i = 0; i < count; i++) {
    sampler.sample(p, n);
    if (isHead) {
      if (sdBody(p) < -0.03 && p.y < 1.9) continue;                      // hidden in the neck
      if (p.distanceTo(BEAK_BASE) < 0.13) continue;                       // beak
      if (Math.min(p.distanceTo(EYE[0]), p.distanceTo(EYE[1])) < 0.1) continue; // bare eye-ring skin
    } else {
      if (sdHead(p) < -0.03) continue;
      if (p.y < 0.36 && Math.abs(p.x) < 0.3 && p.z > -0.1) { /* belly bottom — keep, legs poke through */ }
    }
    let dir;
    if (isHead) dir = tmp.copy(p).sub(BEAK_BASE).normalize().clone().add(V(0, -0.35, 0)); // radiate back from the beak
    else dir = V(0, -1, -0.32 - Math.max(0, -n.z) * 0.6);
    const nearFace = isHead ? ss(0.75, 0.25, p.distanceTo(BEAK_BASE)) : 0;
    const scale = (isHead ? 0.5 - nearFace * 0.26 : 0.95 + (p.y < 0.9 ? 0.15 : 0)) * (0.85 + Math.random() * 0.3);
    const color = plumage(p, n, new THREE.Color()).multiplyScalar(0.8 + Math.random() * 0.12);
    out.push({ pos: p.clone().addScaledVector(n, 0.004), dir, normal: n.clone(), scale, color, lift: 0.2 + Math.random() * 0.12, y: p.y });
  }
  // place higher feathers last so they overlap the ones below (shingle effect)
  out.sort((a, b) => a.y - b.y);
  return out;
}
const bodyFeathers = sampleFeathers(bodyMesh, 2600, false);
bodyG.add(placeFeathers(bodyFeathers, contourGeoBody, cMat, cDepth));
const headFeathers = sampleFeathers(headMesh, 3800, true);
headG.add(placeFeathers(headFeathers, contourGeoHead, cMat, cDepth));

// ---------- wings (folded): coverts, secondaries, primaries ----------
const flightGeo = featherGeo(0.13, 1, 0.08, 2, 16);
const fMat = featherMat(flightTex, true), fDepth = depthMat(flightTex);
const covertGeo = featherGeo(0.17, 0.26, 0.14, 3, 6);
const wingG = new THREE.Group(); bodyG.add(wingG);
const wings = [];
for (const s of [-1, 1]) {
  const flights = [], coverts = [];
  const nrm = p => gradient(sdAll, p);
  const out = n => n.clone().add(V(s * 0.45, 0, 0.1)).normalize();
  // primaries: longest, green with dark blue tips, lowest layer
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const root = toSurface(V(s * 0.56, 1.08 - t * 0.24, 0.14 - t * 0.2));
    const n = nrm(root);
    const tipPt = V(s * (0.28 + t * 0.04), 0.0 - t * 0.04, -0.72 - t * 0.08);
    flights.push({ pos: root.clone().addScaledVector(n, 0.05 + (9 - i) * 0.004), dir: tipPt.clone().sub(root).normalize(), normal: out(n), scale: 1.1 + t * 0.12, sx: 1.7, color: C.green.clone().multiplyScalar(0.92), tip: C.navy, tipStart: 0.45 - t * 0.06, lift: 0.03 });
  }
  // secondaries: green, blue tinge at the tips, overlap the primaries
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const root = toSurface(V(s * 0.62, 1.4 - t * 0.34, 0.24 - t * 0.24));
    const n = nrm(root);
    const tipPt = V(s * (0.44 + t * 0.03), 0.34 - t * 0.1, -0.45 - t * 0.12);
    flights.push({ pos: root.clone().addScaledVector(n, 0.09 + (9 - i) * 0.004), dir: tipPt.clone().sub(root).normalize(), normal: out(n), scale: 0.85 + t * 0.1, sx: 1.8, color: C.green.clone(), tip: C.blue, tipStart: 0.68, lift: 0.04 });
  }
  // greater coverts: shorter green feathers on top
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const root = toSurface(V(s * 0.66, 1.56 - t * 0.34, 0.3 - t * 0.24));
    const n = nrm(root);
    flights.push({ pos: root.clone().addScaledVector(n, 0.13), dir: V(-s * 0.05, -1, -0.55), normal: out(n), scale: 0.46, sx: 1.9, color: C.green.clone().lerp(C.olive, 0.2 + Math.random() * 0.2), tip: C.green, tipStart: 2, lift: 0.06 });
  }
  // lesser/median coverts: small mottled yellow-green feathers on the shoulder
  for (let i = 0; i < 190; i++) {
    const u = Math.random(), v = Math.random();
    const root = toSurface(V(s * (0.56 + v * 0.12), 1.72 - u * 0.38, 0.34 - u * 0.2 - v * 0.08));
    const n = nrm(root);
    coverts.push({ pos: root.clone().addScaledVector(n, 0.15 + v * 0.02), dir: V(0, -1, -0.45), normal: out(n), scale: 0.55 + Math.random() * 0.25, color: (Math.random() < 0.4 ? C.yellow : C.olive).clone().lerp(C.green, 0.2 + Math.random() * 0.6), y: -root.y });
  }
  coverts.sort((a, b) => a.y - b.y);
  const w = new THREE.Group();
  const shoulder = V(s * 0.6, 1.6, 0.2);
  w.position.copy(shoulder);
  const inner = new THREE.Group(); inner.position.copy(shoulder).multiplyScalar(-1);
  inner.add(placeFeathers(flights, flightGeo.clone(), fMat, fDepth));
  inner.add(placeFeathers(coverts, covertGeo.clone(), cMat, cDepth));
  w.add(inner);
  w.userData.side = s;
  wingG.add(w);
  wings.push(w);
}

// ---------- tail ----------
const tailG = new THREE.Group(); tailG.position.set(0, 0.5, -0.45); bodyG.add(tailG);
{
  const tl = [];
  for (let i = 0; i < 10; i++) {
    const t = i / 9, side = t * 2 - 1;
    const centreness = 1 - Math.abs(side);
    tl.push({ pos: V(side * 0.06, 0, -side * side * 0.02), dir: V(side * 0.06, -0.78, -0.62), normal: V(0, 0.62, 0.78), scale: 1.35 + centreness * 0.5, sx: 1.05, color: C.tailG.clone().lerp(C.olive, 0.15), tip: C.tip.clone().multiplyScalar(0.8), tipStart: 0.6, lift: 0.02, y: centreness });
  }
  tl.sort((a, b) => a.y - b.y);
  tl.forEach((f, i) => f.pos.addScaledVector(f.normal, i * 0.006));
  tailG.add(placeFeathers(tl, flightGeo.clone(), fMat, fDepth));
  // undertail coverts
  const ut = [];
  for (let i = 0; i < 40; i++) ut.push({ pos: V((Math.random() - 0.5) * 0.3, -0.02 - Math.random() * 0.1, 0.05 + Math.random() * 0.1), dir: V(0, -0.8, -0.6), normal: V(0, -0.6, 0.8), scale: 0.7, color: C.olive.clone().lerp(C.yellow, Math.random() * 0.5), lift: 0.1 });
  tailG.add(placeFeathers(ut, covertGeo.clone(), cMat, cDepth));
}

// ---------- beak: curved, hooked, glossy black ----------
const beakMat = new THREE.MeshPhysicalMaterial({ color: col(P.beak).multiplyScalar(0.6), roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.25 });
function hornGeo(p0, p1, p2, r0, flat, seg = 40, rad = 24) {
  const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
  const pos = [], idx = [], side = V(1, 0, 0);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const c = curve.getPoint(t), tan = curve.getTangent(t);
    const up = new THREE.Vector3().crossVectors(side, tan).normalize();
    const r = r0 * Math.pow(1 - t, 0.75) + 0.004;
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2;
      const x = Math.cos(a) * r * flat, y = Math.sin(a) * r;
      const ridge = Math.max(0, Math.sin(a)) * 0.15 * r; // a ridge along the top (culmen)
      pos.push(c.x + side.x * x + up.x * (y + ridge), c.y + side.y * x + up.y * (y + ridge), c.z + side.z * x + up.z * (y + ridge));
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
    const a = i * (rad + 1) + j, b = a + rad + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const upperBeak = new THREE.Mesh(hornGeo(V(0, 2.0, 0.52), V(0, 2.03, 0.8), V(0, 1.74, 0.8), 0.135, 0.82), beakMat);
const jaw = new THREE.Group(); jaw.position.set(0, 1.88, 0.54);
const lowerBeak = new THREE.Mesh(hornGeo(V(0, 0, 0), V(0, -0.05, 0.16), V(0, 0.02, 0.22), 0.1, 0.9), beakMat);
jaw.add(lowerBeak);
// soft cere/skin at the base of the beak
const cere = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), new THREE.MeshStandardMaterial({ color: '#3a3438', roughness: 0.9 }));
cere.scale.set(0.9, 0.5, 0.5); cere.position.set(0, 2.07, 0.55);
for (const m of [upperBeak, lowerBeak, cere]) { m.castShadow = true; m.receiveShadow = true; }
headG.add(upperBeak, jaw, cere);

// ---------- eyes with bare white eye-rings ----------
const ringMat = new THREE.MeshStandardMaterial({ color: '#f2ede4', roughness: 0.85 });
const eyeMat = new THREE.MeshPhysicalMaterial({ color: '#1a100a', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 });
const irisMat = new THREE.MeshStandardMaterial({ color: '#4a2a14', roughness: 0.4 });
const lidMat = new THREE.MeshStandardMaterial({ color: '#e8e1d6', roughness: 0.8 });
const lids = [];
for (const e of EYE) {
  const n = gradient(sdHead, e);
  const g = new THREE.Group();
  g.position.copy(e).addScaledVector(n, -0.025);
  g.quaternion.setFromUnitVectors(V(0, 0, 1), n);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.028, 14, 32), ringMat);
  // a little wrinkled bare skin
  const rp = ring.geometry.attributes.position;
  for (let i = 0; i < rp.count; i++) { const k = 1 + (Math.random() - 0.5) * 0.06; rp.setXYZ(i, rp.getX(i) * k, rp.getY(i) * k, rp.getZ(i)); }
  ring.geometry.computeVertexNormals();
  const skin = new THREE.Mesh(new THREE.CircleGeometry(0.105, 32), ringMat); skin.position.z = -0.012;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.068, 28, 20), eyeMat);
  ball.position.z = 0.012; ball.scale.z = 0.8;
  const iris = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.058, 32), irisMat); iris.position.z = 0.067;
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
  lid.rotation.x = Math.PI / 2; lid.position.z = 0.015; lid.scale.set(1, 0.001, 1);
  g.add(skin, ring, ball, iris, lid);
  headG.add(g);
  lids.push(lid);
}

// zygodactyl feet: two toes forward, two back, wrapped round the branch
const footMat = new THREE.MeshStandardMaterial({ color: '#8b8790', roughness: 0.85 });
const nailMat = new THREE.MeshStandardMaterial({ color: '#2a2628', roughness: 0.4 });
const BR = 0.14 + 0.035, BC = V(0, 0, 0.08);
for (const sx of [-1, 1]) {
  const fx = sx * 0.17;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.3, 12), footMat);
  leg.position.set(fx, 0.3, 0.12); leg.rotation.x = 0.15; leg.castShadow = true; feetG.add(leg);
  for (const [a0, a1, dx] of [[95, -25, -0.05], [95, -15, 0.04], [95, 210, -0.03], [95, 200, 0.05]]) {
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const a = THREE.MathUtils.degToRad(a0 + (a1 - a0) * (k / 8));
      pts.push(V(fx + dx * (k / 8), BC.y + Math.sin(a) * BR, BC.z + Math.cos(a) * BR));
    }
    const toe = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.03, 8, false), footMat);
    toe.castShadow = true; feetG.add(toe);
    const nail = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 8), nailMat);
    const end = pts[8], prev = pts[7];
    nail.position.copy(end); nail.quaternion.setFromUnitVectors(V(0, 1, 0), end.clone().sub(prev).normalize());
    feetG.add(nail);
  }
}


  return { bodyG, headG, feetG, wings, tailG, jaw, lids, headCenter: HEAD_C.clone(), neck: NECK.clone() };
}
