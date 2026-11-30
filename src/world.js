// The island scene: sky, sea, sand, palms, perch, clouds, stars + themes + hats
import * as THREE from 'three';

export const THEMES = {
  island: { name: 'Sunny Island', icon: '🏝️', price: 0, top: '#3d9df5', bottom: '#c9eeff', sea: '#1ec3cf', sand: '#f6dfa4', palms: true, sun: '#fff3b0', stars: false, light: 1 },
  sunset: { name: 'Sunset Beach', icon: '🌅', price: 30, top: '#3a2b70', bottom: '#ff9e63', sea: '#b4588a', sand: '#efb98d', palms: true, sun: '#ffb36b', stars: false, light: 0.85 },
  jungle: { name: 'Jungle', icon: '🌴', price: 40, top: '#2f9b67', bottom: '#d6f7b0', sea: '#3f9b46', sand: '#6cbf55', palms: true, jungle: true, sun: '#fffbd0', stars: false, light: 0.95 },
  space: { name: 'Outer Space', icon: '🚀', price: 60, top: '#040418', bottom: '#30216b', sea: '#2a1e5a', sand: '#8f86b8', palms: false, sun: '#ffd27a', stars: true, planet: true, light: 0.8 },
};

export const HATS = {
  none: { name: 'No hat', icon: '🚫', price: 0 },
  party: { name: 'Party Hat', icon: '🥳', price: 10 },
  pirate: { name: 'Pirate Hat', icon: '🏴‍☠️', price: 25 },
  crown: { name: 'Golden Crown', icon: '👑', price: 40 },
  flower: { name: 'Hibiscus', icon: '🌺', price: 15 },
  shades: { name: 'Cool Shades', icon: '🕶️', price: 20 },
  phones: { name: 'Headphones', icon: '🎧', price: 20 },
};

export class World {
  constructor(scene) {
    this.scene = scene;
    this.night = 0; this.nightTarget = 0;

    // sky dome
    this.skyU = { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, dark: { value: 0 } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float dark; varying vec3 vP;
        void main(){ float h = clamp(vP.y*1.6+0.25,0.0,1.0); vec3 c = mix(bottom, top, h);
        vec3 n = mix(vec3(0.05,0.07,0.2), vec3(0.01,0.01,0.06), h); gl_FragColor = vec4(mix(c,n,dark),1.0); }`,
    }));
    scene.add(sky);
    this.sky = sky;

    // lights
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x9a8a70, 1.6);
    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    this.sunLight.position.set(12, 25, 18);
    this.fill = new THREE.DirectionalLight(0xcfe6ff, 0.7);
    this.fill.position.set(-15, 8, 10);
    scene.add(this.hemi, this.sunLight, this.fill);

    // sea
    this.sea = new THREE.Mesh(new THREE.CircleGeometry(300, 48), new THREE.MeshStandardMaterial({ color: '#1ec3cf', roughness: 0.35, metalness: 0.1 }));
    this.sea.rotation.x = -Math.PI / 2; this.sea.position.y = -7.2;
    scene.add(this.sea);
    // shallow lagoon ring
    this.lagoon = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: '#7fe6e0', roughness: 0.4, transparent: true, opacity: 0.7 }));
    this.lagoon.rotation.x = -Math.PI / 2; this.lagoon.position.y = -7.15;
    scene.add(this.lagoon);
    // island
    this.sand = new THREE.Mesh(new THREE.SphereGeometry(22, 48, 16), new THREE.MeshStandardMaterial({ color: '#f6dfa4', roughness: 1 }));
    this.sand.scale.set(1, 0.07, 0.8); this.sand.position.set(0, -7.1, -4);
    scene.add(this.sand);

    // perch
    const wood = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: '#6b4325', roughness: 0.9 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 11, 16), wood);
    bar.rotation.z = Math.PI / 2; bar.position.set(0, -1.0, 2.6);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 6.2, 12), dark);
    post.position.set(0, -4.1, 2.6);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.5, 24), dark);
    base.position.set(0, -6.9, 2.6);
    const bowlMat = new THREE.MeshStandardMaterial({ color: '#e94f64', roughness: 0.5 });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.7, 0.7, 20, 1, true), bowlMat);
    bowlMat.side = THREE.DoubleSide;
    bowl.position.set(4.6, -0.7, 2.6);
    const seeds = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshStandardMaterial({ color: '#f2b84b' }));
    seeds.rotation.x = -Math.PI / 2; seeds.position.set(4.6, -0.55, 2.6);
    const bowl2 = bowl.clone(); bowl2.material = new THREE.MeshStandardMaterial({ color: '#3f8ef0', side: THREE.DoubleSide });
    bowl2.position.x = -4.6;
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshStandardMaterial({ color: '#8fe3ff', roughness: 0.1 }));
    water.rotation.x = -Math.PI / 2; water.position.set(-4.6, -0.55, 2.6);
    this.perch = new THREE.Group();
    this.perch.add(bar, post, base, bowl, seeds, bowl2, water);
    scene.add(this.perch);
    this.seeds = seeds;

    // toys on the sand: a ball and a bird bath
    const bc = document.createElement('canvas'); bc.width = 128; bc.height = 64;
    const bx = bc.getContext('2d');
    ['#ff4d6d', '#ffffff', '#3d8bff', '#ffd21f', '#ff4d6d', '#ffffff', '#3d8bff', '#ffd21f'].forEach((c, i) => { bx.fillStyle = c; bx.fillRect(i * 16, 0, 16, 64); });
    const btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 16), new THREE.MeshStandardMaterial({ map: btex, roughness: 0.5 }));
    this.ball.position.set(-6, this.groundY(-6, 6.5) + 0.75, 6.5);
    this.ball.userData.vel = new THREE.Vector3();
    scene.add(this.ball);
    this.bath = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: '#d9cbb3', roughness: 0.9 });
    const bowlB = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.5, 0.7, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#c9b79a', roughness: 0.9, side: THREE.DoubleSide }));
    bowlB.position.y = 0.95;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, 0.8, 16), stone);
    foot.position.y = 0.4;
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), stone);
    bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.62;
    const pond = new THREE.Mesh(new THREE.CircleGeometry(1.75, 28), new THREE.MeshStandardMaterial({ color: '#7fd8ff', roughness: 0.1, transparent: true, opacity: 0.85 }));
    pond.rotation.x = -Math.PI / 2; pond.position.y = 1.05;
    this.bath.add(foot, bottom, bowlB, pond);
    const bxp = 6.5, bzp = 6.2;
    this.bath.position.set(bxp, this.groundY(bxp, bzp) - 0.1, bzp);
    this.bath.userData.waterY = this.bath.position.y + 1.05;
    scene.add(this.bath);

    // palms
    this.palms = new THREE.Group();
    const palmSpots = [[-19, -20, 1.1, 0.25], [20, -24, 1.3, -0.3], [-32, -30, 1.4, 0.4], [34, -14, 0.9, -0.2], [6, -34, 1.0, 0.15]];
    for (const [x, z, s, lean] of palmSpots) this.palms.add(makePalm(x, z, s, lean));
    scene.add(this.palms);
    this.jungle = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI - Math.PI;
      const r = 26 + Math.random() * 14;
      const bush = new THREE.Mesh(new THREE.SphereGeometry(4 + Math.random() * 4, 12, 10), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.3 + Math.random() * 0.06, 0.55, 0.28 + Math.random() * 0.12), roughness: 1 }));
      bush.position.set(Math.cos(a) * r, -6 + Math.random() * 3, Math.sin(a) * r * 0.8 - 6);
      this.jungle.add(bush);
    }
    for (const [x, z] of [[-18, -4], [20, -18], [-8, -28], [30, -28]]) this.jungle.add(makePalm(x, z, 1.5, 0.1));
    scene.add(this.jungle);

    // clouds
    this.clouds = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.25 });
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 2, 12, 10), cm);
        b.position.set(j * 3.5 - 5, Math.random() * 1.5, Math.random() * 2);
        b.scale.y = 0.7;
        c.add(b);
      }
      c.position.set(-120 + i * 40 + Math.random() * 20, 35 + Math.random() * 25, -120 - Math.random() * 60);
      this.clouds.add(c);
    }
    scene.add(this.clouds);

    // sun
    this.sun = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff3b0' }));
    this.sun.position.set(80, 70, -260);
    scene.add(this.sun);
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: '#fdf6d8' }));
    this.moon.position.set(-70, 80, -250);
    scene.add(this.moon);

    // planet (space theme)
    this.planet = new THREE.Group();
    const pl = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 16), new THREE.MeshStandardMaterial({ color: '#ff8fb1', roughness: 0.8 }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(24, 32, 48), new THREE.MeshBasicMaterial({ color: '#ffd27a', side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    ring.rotation.x = 1.2;
    this.planet.add(pl, ring);
    this.planet.position.set(-90, 60, -220);
    scene.add(this.planet);

    // stars
    const sg = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < 700; i++) {
      const v = new THREE.Vector3().randomDirection();
      if (v.y < 0.05) v.y = Math.abs(v.y) + 0.05;
      v.normalize().multiplyScalar(350);
      pts.push(v.x, v.y, v.z);
    }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0 });
    this.stars = new THREE.Points(sg, this.starMat);
    scene.add(this.stars);

    this.setTheme('island');
  }

  setTheme(key) {
    const th = THEMES[key] || THEMES.island;
    this.theme = th;
    this.skyU.top.value.set(th.top);
    this.skyU.bottom.value.set(th.bottom);
    this.sea.material.color.set(th.sea);
    this.lagoon.visible = !th.jungle && !th.planet;
    this.lagoon.material.color.set(key === 'sunset' ? '#e48aa8' : '#7fe6e0');
    this.sand.material.color.set(th.sand);
    this.seaBase = new THREE.Color(th.sea); this.sandBase = new THREE.Color(th.sand);
    this.sun.material.color.set(th.sun);
    this.sun.position.y = key === 'sunset' ? 12 : 70;
    this.palms.visible = th.palms && !th.jungle;
    this.jungle.visible = !!th.jungle;
    this.planet.visible = !!th.planet;
    this.clouds.visible = !th.planet;
    this.scene.fog = null;
    this.applyVis();
  }

  // height of the sand dome at (x, z)
  groundY(x, z) {
    const u = (x * x) / (22 * 22) + ((z + 4) * (z + 4)) / (17.6 * 17.6);
    return -7.1 + 1.54 * Math.sqrt(Math.max(0, 1 - u));
  }

  setAR(on) {
    this.ar = on;
    for (const o of [this.sky, this.sea, this.lagoon, this.sand, this.perch, this.palms, this.jungle, this.clouds, this.sun, this.moon, this.planet, this.stars]) o.userData.arHidden = on;
    this.applyVis();
  }
  applyVis() {
    const th = this.theme, on = !!this.ar;
    this.sky.visible = !on; this.sea.visible = !on; this.sand.visible = !on; this.perch.visible = !on;
    this.lagoon.visible = !on && !th.jungle && !th.planet;
    this.palms.visible = !on && th.palms && !th.jungle;
    this.jungle.visible = !on && !!th.jungle;
    this.planet.visible = !on && !!th.planet;
    this.clouds.visible = !on && !th.planet;
    this.stars.visible = !on;
    this.ball.visible = !on; this.bath.visible = !on;
  }

  setNight(on) { this.nightTarget = on ? 1 : 0; }

  update(dt, t) {
    this.night += (this.nightTarget - this.night) * Math.min(1, dt * 1.5);
    const n = this.night, th = this.theme;
    this.skyU.dark.value = th.planet ? 0 : n * 0.9;
    this.hemi.intensity = 1.6 * th.light * (1 - n * 0.65);
    this.sunLight.intensity = 2.2 * th.light * (1 - n * 0.8);
    this.fill.intensity = 0.7 + n * 0.3;
    this.fill.color.setRGB(0.8 - n * 0.3, 0.9 - n * 0.2, 1);
    this.starMat.opacity = th.stars ? 1 : n;
    this.sea.material.color.copy(this.seaBase).multiplyScalar(1 - 0.7 * n);
    this.sand.material.color.copy(this.sandBase).multiplyScalar(1 - 0.55 * n);
    this.lagoon.material.opacity = 0.7 * (1 - n * 0.7);
    this.sun.visible = !this.ar && n < 0.5 && !th.planet;
    this.moon.visible = !this.ar && (n >= 0.5 || !!th.planet);
    this.clouds.children.forEach((c, i) => { c.position.x += dt * (1 + i * 0.2); if (c.position.x > 160) c.position.x = -160; });
    this.palms.children.forEach((p, i) => { p.userData.top.rotation.z = Math.sin(t * 0.8 + i) * 0.04; });
    this.planet.rotation.y += dt * 0.05;
  }
}

function makePalm(x, z, s, lean) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#9b7048', roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2fa84f', roughness: 0.8, side: THREE.DoubleSide });
  let px = 0, py = 0;
  const segs = 7;
  for (let i = 0; i < segs; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.5 - i * 0.03, 0.6 - i * 0.03, 2.2, 8), trunkMat);
    px += lean * i * 0.18; py += 2.0;
    seg.position.set(px, py - 1, 0);
    seg.rotation.z = -lean * 0.35;
    g.add(seg);
  }
  const top = new THREE.Group();
  top.position.set(px, py, 0);
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7, 1, 4), leafMat);
    const pos = leaf.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const yy = pos.getY(k) + 3.5;
      pos.setZ(k, -0.06 * yy * yy);
      pos.setX(k, pos.getX(k) * (1 - yy / 8));
    }
    leaf.geometry.translate(0, 3.5, 0);
    leaf.geometry.computeVertexNormals();
    leaf.rotation.set(-1.0, (i / 7) * Math.PI * 2, 0, 'YXZ');
    top.add(leaf);
  }
  for (let i = 0; i < 3; i++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshStandardMaterial({ color: '#5a3a1e' }));
    nut.position.set(Math.cos(i * 2.1) * 0.5, -0.4, Math.sin(i * 2.1) * 0.5);
    top.add(nut);
  }
  g.add(top);
  g.userData.top = top;
  g.position.set(x, -7, z);
  g.scale.setScalar(s);
  return g;
}

// ---------- Accessories (positions relative to the head centre) ----------
export function makeHat(key) {
  const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6 }, o));
  let g = new THREE.Group();
  if (key === 'party') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 24), stripes());
    cone.position.y = 1.1;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), std('#ffe14d'));
    pom.position.y = 2.25;
    g.add(cone, pom);
    g.position.set(0, 1.75, 0.1); g.rotation.x = -0.25; g.scale.setScalar(1.5); g.userData.hidesCrest = true;
  } else if (key === 'pirate') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.18, 3), std('#1c1c24'));
    brim.rotation.y = Math.PI / 6 + Math.PI;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std('#1c1c24'));
    crown.scale.y = 0.9;
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 8, 24), std('#d9a520', { metalness: 0.6 }));
    band.rotation.x = Math.PI / 2; band.position.y = 0.12;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), std('#ffffff'));
    skull.position.set(0, 0.55, 1.0);
    g.add(brim, crown, band, skull);
    g.position.set(0, 1.8, 0.1); g.rotation.x = -0.2; g.scale.setScalar(1.45); g.userData.hidesCrest = true;
  } else if (key === 'crown') {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.9, 0.7, 24, 1, true), std('#ffcc33', { metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide }));
    ring.position.y = 0.35;
    g.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 8), std('#ffcc33', { metalness: 0.8, roughness: 0.25 }));
      sp.position.set(Math.sin(a) * 0.95, 0.95, Math.cos(a) * 0.95);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), std(['#ff3355', '#33aaff', '#33dd77'][i % 3], { roughness: 0.1 }));
      gem.position.set(Math.sin(a) * 1.0, 0.35, Math.cos(a) * 1.0);
      g.add(sp, gem);
    }
    g.position.set(0, 1.85, 0.1); g.rotation.x = -0.15; g.scale.setScalar(1.4); g.userData.hidesCrest = true;
  } else if (key === 'flower') {
    for (let i = 0; i < 5; i++) {
      const pet = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), std('#ff4f9a'));
      pet.scale.set(1, 0.35, 0.6);
      const a = (i / 5) * Math.PI * 2;
      pet.position.set(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5);
      pet.rotation.y = -a;
      g.add(pet);
    }
    const mid = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), std('#ffe14d'));
    mid.position.y = 0.12;
    g.add(mid);
    g.position.set(1.1, 1.55, 0.7); g.rotation.set(-0.3, 0, -0.7); g.scale.setScalar(1.5);
  } else if (key === 'shades') {
    const m = std('#151520', { roughness: 0.1, metalness: 0.5 });
    const frame = std('#ff3d8b');
    for (const sx of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 24), m);
      lens.rotation.x = Math.PI / 2; lens.position.set(sx * 0.78, 0, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.09, 8, 24), frame);
      rim.position.set(sx * 0.78, 0, 0.02);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), frame);
      arm.position.set(sx * 1.38, 0.1, -0.7);
      g.add(lens, rim, arm);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.09, 0.09), frame);
    bridge.position.set(0, 0.15, 0.05);
    g.add(bridge);
    g.position.set(0, 0.45, 2.3); g.scale.setScalar(1.1);
  } else if (key === 'phones') {
    const m = std('#7a3cff', { roughness: 0.35 });
    const pad = std('#2b1d4e');
    for (const sx of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.45, 20), m);
      cup.rotation.z = Math.PI / 2; cup.position.set(sx * 1.3, 0, 0);
      const cush = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 20), pad);
      cush.rotation.z = Math.PI / 2; cush.position.set(sx * 1.05, 0, 0);
      g.add(cup, cush);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.13, 8, 28, Math.PI), m);
    band.position.y = 0.05;
    g.add(band);
    g.position.set(0, 0.2, 0); g.scale.setScalar(1.55);
  } else return null;
  return g;
}

function stripes() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d');
  const cols = ['#ff4f9a', '#4fc3ff', '#ffe14d', '#6ee06e'];
  for (let i = 0; i < 8; i++) { x.fillStyle = cols[i % 4]; x.fillRect(0, i * 8, 64, 8); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
}
