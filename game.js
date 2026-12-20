/* VEXO — FPV drone war simulator. Three.js + Gamepad API + WebAudio. */
addEventListener('error', e => { let b = document.getElementById('errbox'); if (!b) { b = document.createElement('div'); b.id = 'errbox'; b.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99;background:#b00020;color:#fff;font:14px monospace;padding:12px;white-space:pre-wrap'; document.body.appendChild(b); } b.textContent += (e.message || 'Could not load: ' + (e.target.src || e.target.href)) + '\n'; }, true);
(() => {
const $ = id => document.getElementById(id), G = 9.81, R = Math.random, PI = Math.PI;
const DRONES = [
 { n: 'Racer', d: 'Brutal speed and agility. Fragile, only 3 grenades.', up: 4.6, rate: 9.5, drag: .04, bat: .5, gren: 3, hp: 60, fov: 115, tilt: .7 },
 { n: 'Freestyle', d: 'Balanced all-rounder with 5 grenades.', up: 3.3, rate: 7.5, drag: .06, bat: .3, gren: 5, hp: 100, fov: 105, tilt: .52 },
 { n: 'Hauler', d: 'Slow and armored. Carries 10 grenades.', up: 2.4, rate: 5, drag: .09, bat: .18, gren: 10, hp: 170, fov: 95, tilt: .3 }];
let D = DRONES[1], mode = 'mission';

// ---------- renderer ----------
const SKY = 0x8d918c, renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 60, 1100);
const cam = new THREE.PerspectiveCamera(105, 1, .08, 2000), body = new THREE.Object3D(); body.add(cam); scene.add(body);
scene.add(new THREE.HemisphereLight(0xc9cfd2, 0x4a3f33, .8));
const sun = new THREE.DirectionalLight(0xffd9a8, .9); sun.position.set(300, 250, 150); scene.add(sun);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

// ---------- terrain with craters ----------
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const craters = Array.from({ length: 90 }, () => ({ x: (R() - .5) * 2900, z: (R() - .5) * 2900, r: 6 + R() * 16, d: 1.5 + R() * 3 }));
function terrainH(x, z) {
  let h = 14 * Math.sin(x * .006) * Math.cos(z * .007) + 6 * Math.sin(x * .02 + z * .017) + 1.8 * Math.sin(x * .07) * Math.cos(z * .06);
  h *= smooth(30, 140, Math.hypot(x, z));
  for (const c of craters) { const dx = x - c.x; if (dx > c.r || dx < -c.r) continue; const d = Math.hypot(dx, z - c.z); if (d < c.r) h -= c.d * (1 - d / c.r) ** 1.4; }
  return h;
}
const SIZE = 3200, SEG = 320, tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-PI / 2);
{ const p = tg.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const h = terrainH(p.getX(i), p.getZ(i)); p.setY(i, h); c.setHSL(.09 + R() * .02, .26, Math.min(.4, .2 + h * .004 + R() * .04)); col.set([c.r, c.g, c.b], i * 3); }
  tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); tg.computeVertexNormals(); }
scene.add(new THREE.Mesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true })));

// ---------- ruined villages ----------
const boxes = [], trees = [], villages = [], coverBy = [], fires = [];
const wallCol = [0x8a8378, 0x7a6f62, 0x9b9488, 0x6c655b];
function addBox(cx, cz, w, d, h, color) {
  const base = terrainH(cx, cz) - 1.2, m = new THREE.Mesh(new THREE.BoxGeometry(w, h + 1.2, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(cx, base + (h + 1.2) / 2, cz); scene.add(m);
  boxes.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, top: base + h + 1.2 });
}
function prop(x, z, i) {
  const a = R() * 6.3, px = x + Math.cos(a) * (8 + R() * 5), pz = z + Math.sin(a) * (8 + R() * 5), k = i % 4;
  if (k === 0) for (let j = 0; j < 3; j++) addBox(px + j * 2.6, pz + Math.sin(j) * .5, 2.8, .9, 1, 0x8a7a55);   // sandbag wall
  else if (k === 1) { addBox(px, pz, 4.2, 1.9, 1.1, 0x2a2724); addBox(px - .3, pz, 2.2, 1.7, 1.8, 0x1d1b19); } // burnt car
  else if (k === 2) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .9, 8), new THREE.MeshLambertMaterial({ color: 0x6a3b24 })); m.position.set(px, terrainH(px, pz) + .45, pz); scene.add(m); if (i % 8 === 2) fires.push({ x: px, z: pz }); }
  else addBox(px, pz, 1.1, 1.1, 1.1, 0x6b5638);                                                                 // crate
}
for (let v = 0; v < 8; v++) {
  let x, z; do { x = (R() - .5) * 2400; z = (R() - .5) * 2400; } while (Math.hypot(x, z) < 250); if (v === 0) { x = 170; z = -140; } villages.push({ x, z });
  for (let i = 0; i < 12; i++) {
    const hx = x + (R() - .5) * 200, hz = z + (R() - .5) * 200, w = 7 + R() * 5, d = 6 + R() * 4, t = .5, c = wallCol[i % 4];
    addBox(hx, hz - d / 2, w, t, 3 + R() * .8, c); (coverBy[v] ||= []).push({ x: hx + (R() - .5) * 4, z: hz + d / 2 + 1.5 }); prop(hx, hz, i);                 // back wall
    if (R() < .8) addBox(hx - w / 2, hz, t, d, 1 + R() * 3, c);    // side walls, partly collapsed
    if (R() < .8) addBox(hx + w / 2, hz, t, d, 1 + R() * 3, c);
    if (R() < .5) addBox(hx, hz + d / 2, w, t, .6 + R() * .6, c);  // rubble front
    const rb = new THREE.Mesh(new THREE.BoxGeometry(3, .6, 4), new THREE.MeshLambertMaterial({ color: 0x4d463d })); rb.position.set(hx + R() * 3, terrainH(hx, hz) + .2, hz); rb.rotation.set(R() * .3, R() * 3, R() * .3); scene.add(rb);
  }
}
// burned dead trees
const TN = 900, tm = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .4, 9, 5).translate(0, 4.5, 0), new THREE.MeshLambertMaterial({ color: 0x2a2520 }), TN), dm = new THREE.Object3D();
for (let i = 0; i < TN; i++) {
  const x = (R() - .5) * 3000, z = (R() - .5) * 3000; if (Math.hypot(x, z) < 40) { dm.scale.set(0, 0, 0); dm.updateMatrix(); tm.setMatrixAt(i, dm.matrix); continue; }
  const s = .6 + R() * .9, y = terrainH(x, z); trees.push({ x, z, top: y + 9 * s }); dm.position.set(x, y, z); dm.scale.set(s, s, s); dm.rotation.set((R() - .5) * .2, 0, (R() - .5) * .2); dm.updateMatrix(); tm.setMatrixAt(i, dm.matrix);
}
scene.add(tm);
// smoke columns
const sc = document.createElement('canvas'); sc.width = sc.height = 64; { const g = sc.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(40,38,36,.9)'); gr.addColorStop(1, 'rgba(40,38,36,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
const smokeTex = new THREE.CanvasTexture(sc), smoke = [];
for (let k = 0; k < 18; k++) { const v = k < 8 ? villages[k] : { x: (R() - .5) * 2600, z: (R() - .5) * 2600 }, bx = v.x + (R() - .5) * 120, bz = v.z + (R() - .5) * 120, by = terrainH(bx, bz);
  for (let j = 0; j < 6; j++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); scene.add(s); smoke.push({ s, bx, bz, by, ph: j / 6 }); } }

fires.forEach(f => { const y = terrainH(f.x, f.z); const fl = new THREE.Mesh(new THREE.SphereGeometry(.25, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff7a1a })); fl.position.set(f.x, y + 1, f.z); scene.add(fl);
  for (let j = 0; j < 3; j++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); scene.add(sp); smoke.push({ s: sp, bx: f.x, bz: f.z, by: y + 1, ph: j / 3 }); } });
// ---------- soldiers, tanks, planes ----------
function camo(base, blots) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) { g.fillStyle = blots[i % blots.length]; g.beginPath(); g.ellipse(R() * 128, R() * 128, 6 + R() * 14, 4 + R() * 9, R() * 3, 0, 7); g.fill(); }
  return new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c) }); }
const camoE = camo('#8c7a55', ['#6d5d3e', '#a39069', '#55502f']), camoF = camo('#4f5a3a', ['#3b4529', '#66704a', '#2f3622']);
function mkSoldier(enemy) {
  const g = new THREE.Group(), L = col => new THREE.MeshLambertMaterial({ color: col }), uni = enemy ? camoE : camoF, vest = L(enemy ? 0x4a4332 : 0x2f3524), pad = L(0x26241f), skin = L(0xb98d6c), cloth = L(enemy ? 0xb7a57d : 0x6b7355), dark = L(0x141414), glass = new THREE.MeshLambertMaterial({ color: 0x0a0a0a, emissive: 0x1a2a2a });
  const B = (w, h, d, mat, x, y, z, p = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); p.add(o); return o; };
  B(.46, .55, .26, uni, 0, 1.12, 0); B(.52, .42, .32, vest, 0, 1.17, 0);                              // torso + plate carrier
  [-.15, 0, .15].forEach(x => B(.12, .15, .07, pad, x, 1.07, .19)); B(.3, .1, .06, pad, 0, 1.3, .18); // mag pouches, radio
  B(.46, .16, .28, pad, 0, .82, 0); B(.1, .2, .1, pad, .27, .74, .05); B(.38, .46, .2, vest, 0, 1.15, -.26);  // belt, holster, pack
  if (enemy) B(.1, .1, .16, L(0xc01818), .3, 1.3, 0);                                                  // red armband
  B(.18, .2, .18, skin, 0, 1.48, 0); B(.22, .13, .22, cloth, 0, 1.55, .02);                           // neck, face wrap
  const hm = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 8, 0, PI * 2, 0, PI * .62), uni); hm.position.set(0, 1.64, 0); g.add(hm); B(.3, .03, .3, uni, 0, 1.66, 0); B(.27, .07, .1, glass, 0, 1.68, .13); // helmet, goggles
  const mk = x => { const p = new THREE.Group(); p.position.set(x, .82, 0); g.add(p); B(.19, .82, .19, uni, 0, -.41, 0, p); B(.21, .16, .21, pad, 0, -.45, .02, p); B(.2, .14, .26, dark, 0, -.77, .03, p); return p; };
  const lL = mk(-.12), rL = mk(.12), aim = new THREE.Group(); aim.position.set(0, 1.3, 0); g.add(aim);
  B(.07, .11, .75, dark, .05, -.08, .42, aim); B(.05, .05, .35, dark, .05, -.06, .98, aim); B(.05, .16, .08, dark, .05, -.2, .35, aim); B(.06, .06, .12, dark, .05, 0, .35, aim); B(.06, .12, .16, dark, .05, -.05, .05, aim);
  const flash = B(.12, .12, .2, new THREE.MeshBasicMaterial({ color: 0xffd060 }), .05, -.06, 1.2, aim); flash.visible = false;
  const arm = (x, rx, rz) => { const p = new THREE.Group(); p.position.set(x, 0, 0); p.rotation.set(rx, 0, rz); aim.add(p); B(.13, .55, .13, uni, 0, -.275, 0, p); B(.12, .12, .12, dark, 0, -.58, 0, p); };
  arm(-.28, -1.45, .25); arm(.28, -1.05, -.2); aim.rotation.x = .35;
  g.userData = { lL, rL, aim, flash }; g.rotation.order = 'YXZ'; scene.add(g); return g;
}
const foes = [], tanks = [], planes = [];
const FOE = 0x6b2a22, FRI = 0x3b4a2e;
for (let q = 0; q < 16; q++) { const vi = q < 8 ? q : Math.floor(R() * 8), v = villages[vi], cx = v.x + (R() - .5) * 180, cz = v.z + (R() - .5) * 180;
  for (let i = 0; i < 4; i++) { const x = cx + (R() - .5) * 14, z = cz + (R() - .5) * 14, g = mkSoldier(true); foes.push({ g, hx: x, hz: z, x, z, h: R() * 6, alive: true, fall: 1, vx: 0, vz: 0, v: vi, tx: x, tz: z, wait: R() * 5, mv: 0, flash: 0 }); } }
for (let i = 0; i < 60; i++) { const v = villages[Math.floor(R() * 8)], x = v.x + (R() - .5) * 220, z = v.z + (R() - .5) * 220, g = mkSoldier(R() < .5);
  g.position.set(x, terrainH(x, z) + .22, z); g.rotation.set(-PI / 2, R() * 6.3, 0); g.userData.lL.rotation.x = R() - .5; g.userData.rL.rotation.x = R() - .5; g.userData.aim.rotation.x = 0; }
for (let i = 0; i < 4; i++) { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0x4f5640 }), part = (w, h, d, y, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(0, y, z); g.add(o); };
  part(3, 1.1, 5.5, .9); part(2.2, .8, 2.6, 1.8, -.2); part(.25, .25, 3.4, 1.8, 2.2); scene.add(g); const v = villages[i * 2]; tanks.push({ g, x: v.x + 40, z: v.z + 40, h: R() * 6, hp: 3 }); }
for (let i = 0; i < 3; i++) { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0x5c6166 }), part = (w, h, d, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(0, y, z); g.add(o); };
  part(1.4, 1.4, 11, 0, 0); part(15, .3, 2.6, 0, .5); part(5, .3, 1.6, 0, -4.5); part(.3, 2, 1.5, 1, -4.5); scene.add(g); planes.push({ g, cx: (R() - .5) * 600, cz: (R() - .5) * 600, r: 500 + R() * 500, y: 160 + R() * 100, a: R() * 6.3, w: 55 }); }

// ---------- audio ----------
let actx, mg, nb, osc = [];
function startAudio() {
  if (actx) return; actx = new (window.AudioContext || window.webkitAudioContext)(); mg = actx.createGain(); mg.gain.value = .04; mg.connect(actx.destination);
  nb = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
  [0, 1, 2].forEach(i => { const o = actx.createOscillator(); o.type = i ? 'square' : 'sawtooth'; o.detune.value = i * 14; o.connect(mg); o.start(); osc.push(o); });
}
function boom(vol, freq, dur) { if (!actx) return; const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(), t = actx.currentTime;
  s.buffer = nb; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(actx.destination); s.start(t); s.stop(t + dur); }
function burst(vol) { const n = 1 + Math.floor(R() * 5); for (let i = 0; i < n; i++) setTimeout(() => boom(vol, 1500 + R() * 3500, .1), i * 80); }

// ---------- input ----------
const keys = {}; let pad = null, keyThr = 0, prevB = {};
addEventListener('keydown', e => { if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'KeyR' && st.running) restart(); if (e.code === 'KeyM') toggleMode(); if (e.code === 'KeyG' || e.code === 'Space') { e.preventDefault(); drop(); } if (e.code === 'Escape') location.reload(); });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('gamepadconnected', e => $('padstate').textContent = 'Controller ready: ' + e.gamepad.id.slice(0, 48));
const dz = v => Math.abs(v) < .06 ? 0 : (v - Math.sign(v) * .06) / .94, expo = v => v * .55 + v * v * v * .45;
function readInput(dt) {
  pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean)[0] || null; let t = 0, y = 0, p = 0, r = 0;
  if (pad) { t = dz(-pad.axes[1]); y = dz(pad.axes[0]); r = dz(pad.axes[2]); p = dz(pad.axes[3]);
    const edge = (i, f) => { const b = pad.buttons[i] && pad.buttons[i].pressed; if (b && !prevB[i]) f(); prevB[i] = b; };
    edge(0, restart); edge(3, toggleMode); [2, 5, 7].forEach(i => edge(i, drop)); }
  else { const k = keys.KeyW || keys.KeyS; keyThr += ((keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - (k ? 0 : keyThr * 6)) * dt * 1.6; keyThr = Math.max(-1, Math.min(1, keyThr)); t = keyThr;
    y = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); r = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0); p = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0); }
  $('pad').textContent = pad ? 'CONTROLLER' : 'KEYBOARD'; return { t, y: expo(y), p: expo(p), r: expo(r) };
}

// ---------- state ----------
const st = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), mode: 'ANGLE', bat: 100, hp: 100, gren: 5, score: 0, time: 0, running: false, crashT: 0, thr: 1 };
const grens = [], fx = []; let shake = 0, fireT = 1, ambT = 1, boomT = 8;
const toggleMode = () => { st.mode = st.mode === 'ACRO' ? 'ANGLE' : 'ACRO'; $('mode').textContent = st.mode; };
function toast(s, ms = 1300) { $('toast').textContent = s; clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').textContent = '', ms); }
function placeDrone() { st.pos.set(0, terrainH(0, 0) + 1.2, 0); st.vel.set(0, 0, 0); st.q.identity(); st.crashT = 0; keyThr = 0; }
let wave = 1;
function revive(all) { foes.forEach(f => { f.alive = true; f.fall = 1; f.x = f.tx = f.hx; f.z = f.tz = f.hz; f.wait = 0; f.g.rotation.set(0, f.h, 0); }); if (all || wave % 2 === 0) tanks.forEach(t => { t.hp = 3; t.g.children.forEach(c => c.material.color.set(0x4f5640)); }); }
function restart() { placeDrone(); st.bat = 100; st.hp = D.hp; st.gren = D.gren; st.score = 0; st.time = 0; st.running = true; cam.rotation.x = D.tilt; cam.fov = D.fov;
  wave = 1; revive(true); $('mode').textContent = st.mode; $('end').classList.add('hidden'); }
function over(title) { st.running = false; $('endtitle').textContent = title; $('endtext').textContent = 'Score ' + st.score + ' · Time ' + fmt(st.time); $('end').classList.remove('hidden'); }
function crash() { if (st.crashT) return; toast('CRASHED', 1500); if (mode === 'mission') { boom(.4, 800, .6); over('Drone lost'); } else st.crashT = 1; }

// ---------- grenades ----------
function drop() {
  if (!st.running || mode !== 'mission' || st.gren <= 0 || st.crashT) return; st.gren--;
  const m = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshLambertMaterial({ color: 0x2d3a22 })); scene.add(m);
  grens.push({ m, p: st.pos.clone().add(new THREE.Vector3(0, -.2, 0)), v: st.vel.clone(), t: 0 });
}
function explode(p) {
  boom(1, 500, 1.6); shake = Math.max(shake, 1 / (1 + st.pos.distanceTo(p) * .05));
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true })); m.position.copy(p); scene.add(m); fx.push({ m, t: 0 });
  let k = 0; for (const f of foes) if (f.alive && Math.hypot(f.x - p.x, f.z - p.z) < 9 && Math.abs(terrainH(f.x, f.z) - p.y) < 6) { f.alive = false; f.fall = 0; const dd = Math.hypot(f.x - p.x, f.z - p.z) + .1; f.vx = (f.x - p.x) / dd * 7; f.vz = (f.z - p.z) / dd * 7; f.g.rotation.y = Math.atan2(f.vx, f.vz) + PI; k++; }
  for (const t of tanks) if (t.hp > 0 && Math.hypot(t.x - p.x, t.z - p.z) < 9 && --t.hp === 0) { st.score += 500; toast('TANK DESTROYED +500', 2000); }
  if (k) { st.score += k * 100 + (k - 1) * 50; toast(k > 1 ? k + ' KILLS +' + (k * 100 + (k - 1) * 50) : 'KILL +100'); }
}

// ---------- physics ----------
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _up = new THREE.Vector3();
function step(dt, inp) {
  if (st.crashT) { if ((st.crashT -= dt) <= 0) placeDrone(); return; }
  if (st.mode === 'ACRO') { st.q.multiply(_q.setFromEuler(_e.set(inp.p * D.rate * dt, -inp.y * D.rate * .65 * dt, -inp.r * D.rate * dt, 'YXZ'))); }
  else { _e.setFromQuaternion(st.q, 'YXZ'); const yaw = _e.y - inp.y * D.rate * .65 * dt; _q.setFromEuler(_e.set(inp.p * .7, yaw, -inp.r * .7, 'YXZ')); st.q.slerp(_q, Math.min(1, 7 * dt)); }
  st.q.normalize();
  _up.set(0, 1, 0).applyQuaternion(st.q); const ty = _up.y; let thr = st.bat > 0 ? 1 + (inp.t > 0 ? inp.t * (D.up - 1) : inp.t * .9) : 0; if (st.mode === 'ANGLE' && st.bat > 0) thr /= Math.max(.6, ty); st.thr = thr; const a = _up.multiplyScalar(thr * G); a.y -= G; const sp = st.vel.length();
  a.addScaledVector(st.vel, -(D.drag + .0105 * sp)); st.vel.addScaledVector(a, dt); st.pos.addScaledVector(st.vel, dt);
  if (st.mode === 'ANGLE') { if (Math.abs(inp.t) < .05) st.vel.y *= Math.pow(.25, dt); if (Math.abs(inp.p) + Math.abs(inp.r) < .05) { const k = Math.pow(.5, dt); st.vel.x *= k; st.vel.z *= k; } }
  if (mode === 'mission') st.bat = Math.max(0, st.bat - dt * (D.bat + Math.max(0, thr - 1) * .2)); st.time += dt;
  const h = terrainH(st.pos.x, st.pos.z) + .12;
  if (st.pos.y < h) { if (sp > 9 || ty < .15) return crash(); st.pos.y = h; st.vel.y = Math.max(0, st.vel.y); st.vel.x *= .9; st.vel.z *= .9; }
  for (const b of boxes) if (st.pos.y < b.top && st.pos.x > b.x0 && st.pos.x < b.x1 && st.pos.z > b.z0 && st.pos.z < b.z1) return crash();
  for (const t of trees) { const dx = st.pos.x - t.x; if (dx > .5 || dx < -.5) continue; if (st.pos.y < t.top && Math.abs(st.pos.z - t.z) < .5) return crash(); }
  for (const t of tanks) if (t.hp > 0 && Math.hypot(st.pos.x - t.x, st.pos.z - t.z) < 3 && st.pos.y < terrainH(t.x, t.z) + 2.6) return crash();
}

// ---------- world update ----------
function world(dt, time) {
  for (const f of foes) { if (!f.alive) { if (f.fall < 1) { f.fall = Math.min(1, f.fall + dt * 2.2); f.x += f.vx * dt; f.z += f.vz * dt; f.vx *= .93; f.vz *= .93; f.g.rotation.x = -PI / 2 * f.fall; f.g.position.set(f.x, terrainH(f.x, f.z) + .22 * f.fall, f.z); } continue; } const dxp = st.pos.x - f.x, dzp = st.pos.z - f.z, dd = Math.hypot(dxp, dzp), u = f.g.userData, gy = terrainH(f.x, f.z), turn = th => { let dh = th - f.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); f.h += dh * Math.min(1, 5 * dt); };
    if (mode === 'mission' && st.running && dd < 90 && st.pos.y - gy < 45) { turn(Math.atan2(dxp, dzp)); u.aim.rotation.x = -Math.min(1.2, Math.max(.05, Math.atan2(st.pos.y - gy - 1.4, dd))); f.mv = 0; f.wait = 1; }
    else { u.aim.rotation.x += (.35 - u.aim.rotation.x) * Math.min(1, 4 * dt);
      if ((f.wait -= dt) > 0) { f.mv = 0; if (R() < dt * .5) f.h += (R() - .5) * 1.6; }
      else { const tx = f.tx - f.x, tz = f.tz - f.z; if (Math.hypot(tx, tz) < 1.5) { f.wait = 3 + R() * 8; const c = coverBy[f.v], p = c[Math.floor(R() * c.length)]; f.tx = p.x; f.tz = p.z; f.mv = 0; } else { turn(Math.atan2(tx, tz)); f.mv = 1.4; } } }
    f.x += Math.sin(f.h) * f.mv * dt; f.z += Math.cos(f.h) * f.mv * dt; f.g.position.set(f.x, terrainH(f.x, f.z), f.z); f.g.rotation.y = f.h;
    const sw = f.mv ? Math.sin(time * 8 + f.hx) * .7 : 0; u.lL.rotation.x += (sw - u.lL.rotation.x) * .3; u.rL.rotation.x += (-sw - u.rL.rotation.x) * .3; u.flash.visible = f.flash > 0; f.flash -= dt; }
  for (const t of tanks) { if (t.hp <= 0) { t.g.children.forEach(c => c.material.color.set(0x151515)); continue; } if (R() < dt * .1) t.h += (R() - .5) * 2; t.x += Math.sin(t.h) * 2 * dt; t.z += Math.cos(t.h) * 2 * dt; t.g.position.set(t.x, terrainH(t.x, t.z), t.z); t.g.rotation.y = t.h; }
  for (const p of planes) { p.a += p.w / p.r * dt; const x = p.cx + Math.cos(p.a) * p.r, z = p.cz + Math.sin(p.a) * p.r; p.g.position.set(x, p.y, z); p.g.lookAt(p.cx + Math.cos(p.a + .05) * p.r, p.y, p.cz + Math.sin(p.a + .05) * p.r); }
  for (const s of smoke) { const f = (time * .04 + s.ph) % 1; s.s.position.set(s.bx + f * 14, s.by + f * 70, s.bz); s.s.scale.setScalar(12 + f * 40); s.s.material.opacity = .55 * (1 - f); }
  for (let i = grens.length - 1; i >= 0; i--) { const g = grens[i]; g.t += dt; g.v.y -= G * dt; g.p.addScaledVector(g.v, dt); g.m.position.copy(g.p);
    if (g.p.y <= terrainH(g.p.x, g.p.z) + .1 || g.t > 4 || boxes.some(b => g.p.y < b.top && g.p.x > b.x0 && g.p.x < b.x1 && g.p.z > b.z0 && g.p.z < b.z1)) { explode(g.p); scene.remove(g.m); grens.splice(i, 1); } }
  for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i]; e.t += dt; e.m.scale.setScalar(1 + e.t * 14); e.m.material.opacity = Math.max(0, 1 - e.t * 2.2); if (e.t > .5) { scene.remove(e.m); fx.splice(i, 1); } }
  if ((ambT -= dt) < 0) { ambT = .4 + R() * 2; burst(.015 + R() * .05); }
  if ((boomT -= dt) < 0) { boomT = 6 + R() * 12; boom(.2, 350, 1.3); }
  shake *= Math.pow(.02, dt);
  if (mode === 'mission' && st.running && (fireT -= dt) < 0) { fireT = .6;
    let best = 1e9; for (const f of foes) if (f.alive) best = Math.min(best, Math.hypot(f.x - st.pos.x, f.z - st.pos.z));
    if (best < 90 && st.pos.y - terrainH(st.pos.x, st.pos.z) < 45) { burst(.1); foes.forEach(f => { if (f.alive && Math.hypot(f.x - st.pos.x, f.z - st.pos.z) < 90) f.flash = .1; }); if (R() < (.35 + wave * .08) * (1 - best / 100)) { st.hp -= 12; shake = .6; toast('HIT'); if (st.hp <= 0) { boom(.5, 900, .6); over('Drone shot down'); } } } }
  if (mode === 'mission' && st.running && foes.every(f => !f.alive)) { wave++; st.score += 500; st.gren += Math.ceil(D.gren / 2); st.hp = Math.min(D.hp, st.hp + 30); toast('WAVE ' + wave + ' - REINFORCEMENTS +500', 2500); revive(); }
}

// ---------- HUD ----------
const fmt = t => String(Math.floor(t / 60)).padStart(2, '0') + ':' + (t % 60).toFixed(1).padStart(4, '0'), hz = $('horizon').getContext('2d');
function hud() {
  $('timer').textContent = fmt(st.time); $('spd').textContent = Math.round(st.vel.length() * 3.6); $('alt').textContent = Math.max(0, st.pos.y - terrainH(st.pos.x, st.pos.z)).toFixed(0);
  let nf = ''; if (mode === 'mission') { let b = 1e9, bx = 0, bz = 0; for (const f of foes) if (f.alive) { const d = Math.hypot(f.x - st.pos.x, f.z - st.pos.z); if (d < b) { b = d; bx = f.x - st.pos.x; bz = f.z - st.pos.z; } }
    if (b < 1e9) { const yw = _e.setFromQuaternion(st.q, 'YXZ').y, fw = -bx * Math.sin(yw) - bz * Math.cos(yw), rt = bx * Math.cos(yw) - bz * Math.sin(yw), an = Math.atan2(rt, fw) * 180 / PI; nf = ' · ' + (Math.abs(an) < 30 ? '▲' : an > 0 && an < 150 ? '▶' : an < 0 && an > -150 ? '◀' : '▼') + ' ' + Math.round(b) + 'm'; } }
  $('gates').textContent = mode === 'mission' ? 'WAVE ' + wave + ' · SCORE ' + st.score + ' · FOES ' + foes.filter(f => f.alive).length + nf : 'FREE FLIGHT';
  $('ammo').textContent = mode === 'mission' ? 'GRENADES ' + st.gren + ' · ARMOR ' + Math.max(0, st.hp) : '';
  const f = $('batfill'); f.style.width = st.bat + '%'; f.style.background = st.bat < 20 ? '#ff4d3a' : '#7dff8a'; document.querySelector('#bat span').textContent = (13.2 + 3.6 * st.bat / 100).toFixed(1) + 'V';
  _e.setFromQuaternion(st.q, 'YXZ'); hz.clearRect(0, 0, 260, 260); hz.save(); hz.translate(130, 130); hz.rotate(_e.z); hz.strokeStyle = hz.fillStyle = '#fff'; hz.lineWidth = 2; hz.font = '12px monospace';
  for (let d = -40; d <= 40; d += 10) { const y = (-d * PI / 180 - _e.x) * 170; if (Math.abs(y) > 110) continue; const w = d ? 36 : 100; hz.beginPath(); hz.moveTo(-w, y); hz.lineTo(-12, y); hz.moveTo(12, y); hz.lineTo(w, y); hz.stroke(); if (d) hz.fillText(Math.abs(d), w + 4, y + 4); }
  hz.restore(); hz.strokeStyle = '#ffb000'; hz.beginPath(); hz.moveTo(110, 130); hz.lineTo(122, 130); hz.moveTo(138, 130); hz.lineTo(150, 130); hz.stroke();
}

// ---------- loop ----------
let acc = 0, lastT = performance.now(), clock = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; clock += dt;
  world(dt, clock);
  if (st.running) { const inp = readInput(dt); acc += dt; while (acc > 1 / 240) { step(1 / 240, inp); acc -= 1 / 240; }
    if (osc.length) { const t = Math.max(0, st.thr) / D.up; osc.forEach((o, i) => o.frequency.value = 160 + t * 520 + i * 7 + st.vel.length() * 2); mg.gain.value = st.crashT ? 0 : .03 + t * .05; } hud(); }
  body.position.copy(st.pos); body.quaternion.copy(st.q);
  const sh = (st.thr > 1.2 ? (st.thr - 1) * .004 : .0005) + shake * .05 + st.vel.length() * .0003; cam.position.set((R() - .5) * sh, (R() - .5) * sh, 0);
  const fv = D.fov + Math.min(10, st.vel.length() * .12); if (Math.abs(cam.fov - fv) > .1) { cam.fov = fv; cam.updateProjectionMatrix(); }
  renderer.render(scene, cam);
}

// ---------- menu ----------
const bar = (l, v) => `<div class="st"><span>${l}</span><i style="width:${Math.round(v * 100)}px"></i></div>`;
DRONES.forEach((d, i) => { const c = document.createElement('div'); c.className = 'card' + (d === D ? ' sel' : ''); c.tabIndex = 0;
  c.innerHTML = `<h3>${d.n}</h3><p>${d.d}</p>` + bar('Speed', d.up / 4.6) + bar('Agility', d.rate / 9.5) + bar('Payload', d.gren / 10) + bar('Armor', d.hp / 170) + bar('Battery', d.bat ? .18 / d.bat : 0);
  c.onclick = () => { D = d; document.querySelectorAll('.card').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); }; $('cards').appendChild(c); });
const begin = m => { mode = m; $('menu').classList.add('hidden'); $('osd').classList.remove('hidden'); startAudio(); restart(); };
$('mission').onclick = () => begin('mission'); $('free').onclick = () => begin('free'); $('again').onclick = () => { startAudio(); restart(); };
placeDrone(); st.q.identity(); requestAnimationFrame(frame);
})();