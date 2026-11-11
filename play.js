/* =========================================================
   PLAY AREA: the claw machine in 3D (play.html, an ES module). The model is made in Blender by
   tools/blender/claw_machine.py and exported to assets/3d/claw-machine.glb, with its lights and with
   ambient occlusion baked into every fixed part; the machine's soft shadow on the floor is baked too
   (assets/3d/floor-shadow.webp).
   - Lit as in Blender: its studio image (assets/3d/studio.exr) for reflections, the sun and point
     lights from the GLB (turned back from the exporter's photometric units), no tone curve. A soft
     bloom on what glows: the SMILE sign, the lit buttons and coin slot.
   - Physics (cannon-es): every ball is a body; the box's walls, the glass, the chute, the prize door
     and its curve are taken from the model as colliders. Nothing passes through anything: the claw is
     a moving (kinematic) body too, it opens wider than a ball before it goes down and closes only
     until its prongs touch the ball.
   - COIN ME, a round in steps: a silver coin flies on a gravity arc into the slot (the slot lights);
     the machine wakes (the sign flashes, the two buttons light one after the other); the claw draws
     up its cable, travels over the ball in sunglasses (the joystick leans the way it goes), opens,
     goes down, closes, lifts it, carries it over the chute and lets go. The ball drops down the
     chute into the prize door and rolls down the curve; as it leaves the door it is picked up (the
     sheet of other work comes in, below). Every
     round succeeds: the claw goes to wherever the ball really is, and closing the sheet puts that
     ball back in its place on the pile. The page stays here; COIN ME comes back.
   ========================================================= */
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';

const stage = document.getElementById('stage');
const label = document.getElementById('see-work');
const poster = document.getElementById('stage-poster');
const loading = document.getElementById('play-load'), loadPct = document.getElementById('play-load-pct');
const touch =!matchMedia('(hover: hover) and (pointer: fine)').matches;
if (touch) label.classList.add('is-touch');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
} catch (e) {
  label.classList.add('is-flat');
  loading.hidden = true;
  throw e;
}
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setClearColor(0xffffff, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;   // as Blender's "Standard" view
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;   // redrawn only while something moves (see the render loop)
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
const pmrem = new THREE.PMREMGenerator(renderer);
// the ball, once picked up, has a transparent canvas of its own above everything (the blurred scene,
// the sheet, the lightbox), so it stays sharp and can fly over them
const topR = new THREE.WebGLRenderer({ antialias: true, alpha: true });
topR.setPixelRatio(Math.min(2, devicePixelRatio));
topR.setClearColor(0x000000, 0);
topR.outputColorSpace = THREE.SRGBColorSpace;
topR.toneMapping = THREE.NoToneMapping;
topR.domElement.className = 'ball-layer';
document.body.append(topR.domElement);
new EXRLoader().load('assets/3d/studio.exr', (tex) => {
  tex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(tex).texture;   // reflections only; the page stays white
  front.environment = new THREE.PMREMGenerator(topR).fromEquirectangular(tex).texture;
  tex.dispose();
});
const front = new THREE.Scene();
const frontKey = new THREE.DirectionalLight(0xffffff, 1.05);
frontKey.position.set(-1.5, 2.5, 3);
front.add(frontKey, new THREE.AmbientLight(0xffffff, 0.35));
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.4, 0.5, 1.0);   // only what is brighter than white
composer.addPass(bloom);
// the blur behind the ball: two rounds, wide then fine (off, and free, while the machine is in play)
const blurs = [[HorizontalBlurShader, 'h', 7], [VerticalBlurShader, 'v', 7], [HorizontalBlurShader, 'h', 2.5], [VerticalBlurShader, 'v', 2.5]].map(([shader, axis, px]) => {
  const pass = new ShaderPass(shader);
  pass.enabled = false;
  composer.addPass(pass);
  return { pass, axis, px };
});
composer.addPass(new OutputPass());

// the floor: white; the machine's baked soft shadow on it, and live shadows of what moves (a ball, the coin)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.07 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
new THREE.TextureLoader().load('assets/3d/floor-shadow.webp', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.0015, 0.15);   // under the machine, as baked in Blender (a 2.6 m plane at y −0.15)
  scene.add(m);
});

const machine = new THREE.Group();
scene.add(machine);
const plain = (o) => o.name.replace(/_/g, ' ');
const byName = (root, name) => { let hit = null; root.traverse((o) => { if (!hit && plain(o) === name) hit = o; }); return hit; };
const allNamed = (root, re) => { const out = []; root.traverse((o) => { if (re.test(plain(o))) out.push(o); }); return out; };
const world = (o) => o.getWorldPosition(new THREE.Vector3());
const boxOf = (list) => list.reduce((b, o) => b.union(new THREE.Box3().setFromObject(o)), new THREE.Box3());

// ---------- physics ----------
const phys = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
// every pair checked: the sweep-and-prune broadphase missed ball-to-floor pairs (a ball fell through)
phys.broadphase = new CANNON.NaiveBroadphase();
phys.allowSleep = true;
phys.solver.iterations = 20;
const ballMat = new CANNON.Material('ball'), wallMat = new CANNON.Material('wall');
// rubbery plastic balls: they grip each other and the floor, so a pile stays a pile
phys.addContactMaterial(new CANNON.ContactMaterial(ballMat, wallMat, { friction: 0.6, restitution: 0.2 }));
phys.addContactMaterial(new CANNON.ContactMaterial(ballMat, ballMat, { friction: 0.55, restitution: 0.15 }));
const ground = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Plane() });
ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
phys.addBody(ground);
const v3 = (v) => new CANNON.Vec3(v.x, v.y, v.z);
const R = 0.085;   // the balls' radius (as in Blender)

// a collider from a box-shaped part of the model; a thin one is thickened outwards (away from `inside`),
// so its inner face stays where the model has it
function boxCollider(mesh, inside) {
  mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox, size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
  mesh.updateMatrixWorld(true);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  mesh.matrixWorld.decompose(p, q, s);
  const half = size.multiply(s).multiplyScalar(0.5), shift = new THREE.Vector3();
  const centre = c.clone().multiply(s).applyQuaternion(q).add(p);
  ['x', 'y', 'z'].forEach((k) => {
    if (half[k] >= 0.014) return;
    const axis = new THREE.Vector3(k === 'x' ? 1 : 0, k === 'y' ? 1 : 0, k === 'z' ? 1 : 0).applyQuaternion(q);
    const out = Math.sign(axis.dot(centre.clone().sub(inside))) || 1;
    shift.addScaledVector(axis, out * (0.016 - half[k]));
    half[k] = 0.016;
  });
  const b = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Box(v3(half)) });
  b.position.copy(v3(centre.add(shift)));
  b.quaternion.set(q.x, q.y, q.z, q.w);
  phys.addBody(b);
  return b;
}
// a curved surface (the quarter circle at the back of the prize door): a box under each short piece of
// its curve, on its solid side, so the ball rolls on the very surface that shows
function curveColliders(obj) {
  const pts = obj.userData.curve, w = obj.userData.width;
  if (!pts) return;
  const x = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()).x;
  const P = [];
  for (let i = 0; i < pts.length; i += 2) P.push(new THREE.Vector3(x, pts[i + 1], -pts[i]));   // Blender (y, z) → here (z = -y, y = z)
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const mid = a.clone().add(b).multiplyScalar(0.5).addScaledVector(up, -0.016);
    const body = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Box(new CANNON.Vec3(w / 2, 0.016, len / 2 + 0.004)) });
    body.position.copy(v3(mid));
    body.quaternion.set(q.x, q.y, q.z, q.w);
    phys.addBody(body);
  }
}

// ---------- tweens: little timed changes, run by the render loop ----------
const tweens = new Set();
const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t,
  lin: (t) => t,
};
const PACE = 0.36;  // every timed move runs at this share of its written time (the round goes briskly)
const tween = (ms, fn, e = ease.inOut) => new Promise((res) => tweens.add({ t0: performance.now(), ms: ms * PACE, fn, e, res }));
const wait = (ms) => tween(ms, () => {});
const until = (test, maxMs = 15000) => new Promise((res) => { const t0 = performance.now(); const f = () => (test() || performance.now() - t0 > maxMs ? res() : requestAnimationFrame(f)); f(); });

// SMILE in the site's face, for the black-glass sign: all caps, spaced 8 % wider, about 70 % of the
// panel wide, warm white with a warm yellow haze behind (brighter than white, so the bloom takes it)
const SIGN_W = 0.71, SIGN_H = 0.10;
const signTexture = async () => {
  try { await document.fonts.load('200px Sticky'); } catch (e) { /* the fallback face draws it */ }
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = Math.round((2048 * SIGN_H) / SIGN_W);
  const g = c.getContext('2d');
  const word = 'SMILE', face = (px) => `${px}px Sticky, 'Comic Sans MS', cursive`;
  // the size that makes the spaced word 70 % of the width (and no taller than the panel allows)
  let px = 200;
  g.font = face(px);
  const widthAt = () => [...word].reduce((w, ch) => w + g.measureText(ch).width, 0) + 0.08 * px * (word.length - 1);
  px = Math.min(c.height * 0.72, px * ((c.width * 0.7) / widthAt()));
  g.font = face(px);
  const gap = 0.08 * px;
  let x = (c.width - widthAt()) / 2;
  g.textBaseline = 'middle';
  const draw = (blur, color, fill) => {
    g.shadowBlur = blur;
    g.shadowColor = color;
    g.fillStyle = fill;
    let cx = x;
    [...word].forEach((ch) => { g.fillText(ch, cx, c.height * 0.54); cx += g.measureText(ch).width + gap; });
  };
  draw(px * 0.45, '#ffc83d', 'rgba(255, 200, 61, 0.55)');   // the haze
  draw(px * 0.18, '#ffc83d', '#fff6dc');                   // the letters, with a tight glow
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

let ready = false, busy = false, signMat = null, inner = null, innerBase = 0;
const glows = [];
const balls = [];   // { mesh, body, home }
let prize = null;   // the ball in sunglasses
const claw = { rig: new THREE.Group(), head: new THREE.Group(), rail: null, cable: null, pivots: [], q0: [], sign: 1, h0: 0, travel: 0, top: 0, hubHalf: 0.015, home: new THREE.Vector3(), open: 0, shut: 0, idle: 0, release: 0, g: 0, parts: [], hub: null, held: null, heldAt: new THREE.Vector3() };
// a held ball's centre below the hub's centre (the prongs are made for it: see PRONG)
const HOLD = 0.11;
let rush = 1;   // how fast the physics runs against the clock
const ROLL_OUT = 0.57;   // m/s: the speed the prize leaves the foot of the curve at
let chute = null, spot = null, slot = null, coin = null, joystick = null, chuteHalf = 0.1;
let floorTop = 0.975, doorBox = null;
const caps = [], slotGlow = [];
const limits = { x: 0.2, zMin: -0.16, zMax: 0.16 };

// the model travels gzipped, 1.3 MB instead of 2.5: hosts send a .glb as it is, and it's the page's
// biggest file on a slow line. The plain .glb stays for browsers that can't unpack this
const modelUrl = async () => {
  const plain = 'assets/3d/claw-machine.glb';
  if (!('DecompressionStream' in window)) return plain;
  try {
    const r = await fetch(`${plain}.gz`);
    if (!r.ok) return plain;
    const total = +r.headers.get('content-length');
    const reader = r.body.getReader(), chunks = [];
    let got = 0;
    for (let c = await reader.read(); !c.done; c = await reader.read()) {
      chunks.push(c.value);
      got += c.value.length;
      if (total) loadPct.textContent = ` ${Math.min(99, Math.round((got / total) * 100))}%`;
    }
    const body = new Blob(chunks);
    const [a, b] = new Uint8Array(await body.slice(0, 2).arrayBuffer());
    const packed = a === 0x1f && b === 0x8b;   // a host may have unpacked it already on the way
    return URL.createObjectURL(packed ? await new Response(body.stream().pipeThrough(new DecompressionStream('gzip'))).blob() : body);
  } catch { return plain; }
};

modelUrl().then((url) => new GLTFLoader().load(url, async (gltf) => {
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isLight) {
      o.intensity /= 683;   // the exporter's photometric units back to Blender's own
      return;
    }
    if (!o.isMesh) return;
    const name = plain(o);
    const m = o.material;
    // everything solid casts a shadow: the balls and the claw inside are then shadowed by the body (no
    // shadow of theirs leaks out through it onto the floor), and the machine throws its own soft shadow
    o.castShadow = !m.transparent && !/^(Shelf cover|Sign)/.test(name);
    o.receiveShadow = true;
    // the studio's reflections, held back on paint and plastic (metal is nothing but its reflections)
    if (m.envMapIntensity !== undefined) m.envMapIntensity = m.metalness > 0.5 ? 1 : 0.65;
    if (/^Button cap/.test(m.name)) { o.material = m.clone(); o.material.emissive.set(0xffc83d); o.material.emissiveIntensity = 0; caps.push(o.material); return; }
    if (/^Slot glow/.test(m.name)) { m.emissive.set(0xffc83d); m.emissiveIntensity = 0; if (!slotGlow.includes(m)) slotGlow.push(m); return; }
    if (m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) glows.push({ m, base: m.emissiveIntensity });
    if (/Glass/.test(name)) m.depthWrite = false;
    // the shelf's frosted plastic: really frosted (it blurs what is behind it)
    if (name === 'Shelf cover') o.material = new THREE.MeshPhysicalMaterial({ color: 0xe8e4da, roughness: 0.55, transmission: 0.85, thickness: 0.004, ior: 1.45 });
  });
  machine.add(model);
  machine.updateMatrixWorld(true);
  caps.sort(() => 0);
  inner = byName(model, 'Inner light');
  if (inner && !inner.isLight) inner = inner.children.find((c) => c.isLight) || null;
  if (inner) innerBase = inner.intensity;

  const key = byName(model, 'Key light');
  const keyLight = key && (key.isLight ? key : key.children.find((c) => c.isLight));
  if (keyLight) {
    const dir = world(keyLight.target).sub(world(keyLight)).normalize();
    keyLight.position.copy(new THREE.Vector3(0, 1, 0).addScaledVector(dir, -5));
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    Object.assign(keyLight.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 14 });   // the whole shadow, to its soft end
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.radius = 10;
    keyLight.shadow.blurSamples = 16;
  }

  // the sign
  const letters = byName(model, 'SMILE');
  if (letters) letters.visible = false;
  const anchor = byName(model, 'Sign anchor');
  if (anchor) {
    signMat = new THREE.MeshBasicMaterial({ map: await signTexture(), transparent: true, toneMapped: false, depthWrite: false });
    signMat.color.setScalar(1.25);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), signMat);
    plate.position.z = 0.0015;
    anchor.add(plate);
  }

  // colliders from the model
  const centreOf = (list) => boxOf(list).getCenter(new THREE.Vector3());
  const box = allNamed(model, /^In (floor|back|top|left|right)/).filter((o) => o.isMesh), glass = byName(model, 'Glass');
  const boxMid = centreOf(box);
  box.forEach((o) => boxCollider(o, boxMid));
  if (glass) boxCollider(glass, boxMid);
  floorTop = boxOf(allNamed(model, /^In floor/).filter((o) => o.isMesh)).max.y;
  const inner3 = boxOf(box);
  // how far the claw may go: its open prongs reach about 11 cm from its middle
  Object.assign(limits, { x: inner3.max.x - 0.11, zMin: inner3.min.z + 0.11, zMax: inner3.max.z - 0.1 });
  const walls = allNamed(model, /^Chute wall/).filter((o) => o.isMesh);
  const shaftMid = centreOf(walls);
  walls.forEach((o) => boxCollider(o, shaftMid));
  const door = allNamed(model, /^Door (floor|back|top|left|right)/).filter((o) => o.isMesh);
  door.forEach((o) => boxCollider(o, centreOf(door)));   // (they are thick: nothing is thickened)
  doorBox = boxOf(door);
  const curve = byName(model, 'Door curve');
  if (curve) curveColliders(curve);
  // the clear guards round the chute's hole: thin, thickened toward the hole (never into the pile)
  allNamed(model, /^Chute guard/).forEach((o) => {
    if (!o.isMesh) return;
    const g = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    boxCollider(o, g.clone().multiplyScalar(2).sub(shaftMid).setY(g.y));
  });
  chute = byName(model, 'Chute');
  spot = byName(model, 'Prize spot');
  slot = byName(model, 'Coin target');
  joystick = byName(model, 'Joystick pivot');
  if (walls.length) chuteHalf = (boxOf(walls).max.x - boxOf(walls).min.x) / 2;

  // the balls: real bodies
  allNamed(model, /^Ball /).forEach((mesh) => {
    if (!mesh.isMesh && !mesh.children.length) return;
    if (mesh.parent && /^Ball /.test(plain(mesh.parent))) return;
    machine.attach(mesh);
    const body = new CANNON.Body({ mass: 0.15, material: ballMat, shape: new CANNON.Sphere(R), linearDamping: 0.04, angularDamping: 0.12, sleepSpeedLimit: 0.05, sleepTimeLimit: 0.6 });
    body.position.copy(v3(mesh.position));
    body.quaternion.set(mesh.quaternion.x, mesh.quaternion.y, mesh.quaternion.z, mesh.quaternion.w);
    phys.addBody(body);
    balls.push({ mesh, body, home: null });
    if (plain(mesh) === 'Ball cool') prize = balls[balls.length - 1];
  });

  // the claw: the gantry (rail) moves front to back, the carriage along it; the head hangs on a cable
  const carriage = byName(model, 'Claw carriage'), hub = byName(model, 'Claw hub'), cable = byName(model, 'Claw cable');
  claw.rail = byName(model, 'Claw rail');
  claw.pivots = [0, 1, 2].map((k) => byName(model, `Claw pivot ${k}`)).filter(Boolean);
  if (carriage && hub) {
    const g = claw.rig, h = claw.head;
    g.position.copy(world(carriage));
    machine.add(g);
    g.attach(carriage);
    h.position.copy(world(hub));
    machine.add(h);
    g.attach(h);
    h.attach(hub);
    claw.pivots.forEach((p) => h.attach(p));
    claw.q0 = claw.pivots.map((p) => p.quaternion.clone());
    const cb = new THREE.Box3().setFromObject(carriage), hb = new THREE.Box3().setFromObject(hub);
    claw.top = cb.min.y - g.position.y;                 // the cable leaves the carriage here
    claw.hubHalf = (hb.max.y - hb.min.y) / 2;
    claw.h0 = h.position.y;                             // waiting: the short cable from Blender
    claw.travel = claw.top - 0.012 - claw.hubHalf;      // travelling: drawn up, clear of the pile
    claw.home.copy(g.position);
    if (claw.rail) machine.attach(claw.rail);
    if (cable) cable.visible = false;
    claw.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 1, 10).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0x2b2b2e, metalness: 0.6, roughness: 0.4 }));
    claw.cable.castShadow = true;
    g.add(claw.cable);
    setupClawBodies();
  }

  // the coin: silver, flat faces left and right, so it goes edge first into the upright slot
  coin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 48).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xdfe2e6, metalness: 1, roughness: 0.2 }));
  coin.castShadow = true;
  coin.visible = false;
  machine.add(coin);

  if (/[?&]debug/.test(location.search)) window.__claw = { phys, balls, claw, machine, model, CANNON, play, limits, camera, view: null, canvas: renderer.domElement, draw: () => composer.render(), openSheet, closeSheet, show, prizeBall: () => prize, sheetInfo: () => colItems };
  // the ball's canvas learns the ball now, so that it does not stutter the moment it is picked up
  front.add(show.holder);
  show.holder.add(prize.mesh);
  topR.compile(front, camera);
  machine.add(prize.mesh);
  front.remove(show.holder);
  // let the pile settle before it shows; where each ball then lies is its place
  for (let i = 0; i < 600; i++) phys.step(1 / 120);
  balls.forEach((b) => { b.home = b.body.position.clone(); b.homeQ = b.body.quaternion.clone(); });
  syncBalls();
  fit();
  ready = true;
  stage.classList.add('is-ready');
  if (touch) label.classList.add('is-on');
  loading.hidden = true;
  setTimeout(() => poster.remove(), 900);   // once the scene has faded in over it
  shadowTail = 120;
}, undefined, () => { label.classList.add('is-on', 'is-flat'); loading.hidden = true; }));

// ---------- the claw as bodies: a sphere for the hub, small spheres along every prong ----------
// a prong in its pivot's frame (the Blender script's A, B, C, turned into this page's axes): A at the
// pivot, B where the plate folds, C its tip
const PRONG = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, -0.06, 0), new THREE.Vector3(0.03, -0.13, 0)];
const PLATE = 0.004;   // half the plate's thickness, and a hair
const SAMPLES = [];
for (let s = 0; s < 2; s++) for (let i = 1; i <= 5; i++) SAMPLES.push(PRONG[s].clone().lerp(PRONG[s + 1], i / 5));
const turnAt = (i, a) => claw.q0[i].clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a));
function setupClawBodies() {
  const head = claw.head;
  claw.hub = new CANNON.Body({ type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(0.04), material: wallMat });
  phys.addBody(claw.hub);
  claw.pivots.forEach(() => SAMPLES.forEach(() => { const b = new CANNON.Body({ type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(PLATE), material: wallMat }); phys.addBody(b); claw.parts.push(b); }));
  // where a prong's points are, relative to the hub, with the prong turned by `a`
  const pointsAt = (a) => {
    const out = [];
    claw.pivots.forEach((p, i) => {
      const m = new THREE.Matrix4().compose(p.position, turnAt(i, a), new THREE.Vector3(1, 1, 1));
      SAMPLES.forEach((s) => out.push(s.clone().applyMatrix4(m)));
    });
    return out;
  };
  const ballCentre = new THREE.Vector3(0, -HOLD, 0);   // a held ball, in the head's frame
  const gap = (a) => Math.min(...pointsAt(a).map((q) => q.distanceTo(ballCentre))) - PLATE;
  // how far the prongs keep from a ball they come down over: a point beside the ball keeps its sideways
  // distance; a point above it, its height over the ball's top there
  // (4 mm to spare beside it; 3 mm above it, by the hub, which stops 1 cm over the ball's top)
  const clear = (a) => Math.min(...pointsAt(a).map((q) => {
    const r = Math.hypot(q.x, q.z) - PLATE;
    return r >= R ? r - R - 0.004 : q.y - PLATE - (-HOLD + Math.sqrt(R * R - r * r)) - 0.003;
  }));
  // which way closes: the turn that brings the prongs nearer a held ball
  claw.sign = gap(0.2) < gap(-0.2) ? 1 : -1;
  // open: wide enough that the prongs go down round the ball without touching it
  let a = 0;
  while (clear(a) < 0 && Math.abs(a) < 1.2) a -= 0.01 * claw.sign;
  claw.open = a - 0.12 * claw.sign;   // and a little more, so it reads as open
  // shut: turned in until the prongs just touch the ball, and no further
  let b = a;
  while (gap(b + 0.004 * claw.sign) > R + 0.001 && Math.abs(b) < 1.2) b += 0.004 * claw.sign;
  claw.shut = b;
  // waiting: hanging closed, empty. Letting go: opened, still holding, until every part of a prong that
  // is under the ball's middle is clear of its side; only then is the ball let fall (it never sinks
  // onto the tips). Not wider: the chute is close to the side wall
  claw.idle = 0;
  const free = (a) => Math.min(...pointsAt(a).filter((q) => q.y < -HOLD).map((q) => Math.hypot(q.x, q.z) - PLATE - R));
  let f = claw.shut;
  while (free(f) < 0.004 && Math.abs(f) < 1.2) f -= 0.004 * claw.sign;
  claw.release = f;
  setGrip(claw.idle);
  head.updateMatrixWorld(true);
  syncClaw(1 / 60, true);
}
function setGrip(a) { claw.g = a; claw.pivots.forEach((p, i) => p.quaternion.copy(turnAt(i, a))); }
const tmp = new THREE.Vector3();
function syncClaw(dt, jump = false) {
  claw.rig.updateMatrixWorld(true);
  const hubPos = world(claw.head);
  const put = (b, pos) => {
    if (!jump) {
      b.velocity.set((pos.x - b.position.x) / dt, (pos.y - b.position.y) / dt, (pos.z - b.position.z) / dt);
      // on a slow machine one frame can be a long jump: the claw must not hit the pile any harder for it
      const v = b.velocity.length();
      if (v > 1.5) b.velocity.scale(1.5 / v, b.velocity);
    }
    b.position.set(pos.x, pos.y, pos.z);
  };
  if (claw.hub) put(claw.hub, hubPos);
  let k = 0;
  claw.pivots.forEach((p) => SAMPLES.forEach((s) => { put(claw.parts[k++], tmp.copy(s).applyMatrix4(p.matrixWorld)); }));
  // a held ball goes where the claw goes (where it was caught, in the claw's frame)
  if (claw.held) put(claw.held.body, tmp.copy(claw.heldAt).applyMatrix4(claw.head.matrixWorld));
}
function syncBalls() {
  balls.forEach(({ mesh, body, free }) => {
    if (free) return;   // the ball that has been picked up
    mesh.position.set(body.position.x, body.position.y, body.position.z);
    mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
  });
}

// ---------- the claw's moves (the joystick leans the way the claw goes) ----------
const clampX = (x) => Math.max(-limits.x, Math.min(limits.x, x));
const clampZ = (z) => Math.max(limits.zMin, Math.min(limits.zMax, z));
const lean = { x: 0, z: 0 };
const moveTo = (x, z, ms) => {
  const x0 = claw.rig.position.x, z0 = claw.rig.position.z;
  const d = Math.hypot(x - x0, z - z0) || 1;
  lean.x = (x - x0) / d;
  lean.z = (z - z0) / d;
  return tween(ms, (t) => {
    claw.rig.position.x = x0 + (x - x0) * t;
    claw.rig.position.z = z0 + (z - z0) * t;
    if (claw.rail) claw.rail.position.z = claw.rig.position.z;
  }).then(() => { lean.x = 0; lean.z = 0; });
};
const moveY = (y, ms) => { const y0 = claw.head.position.y; return tween(ms, (t) => { claw.head.position.y = y0 + (y - y0) * t; }); };
const gripTo = (a, ms) => { const a0 = claw.g; return tween(ms, (t) => setGrip(a0 + (a - a0) * t)); };
const glowTo = (m, v, ms) => { const v0 = m.emissiveIntensity; return tween(ms, (t) => { m.emissiveIntensity = v0 + (v - v0) * t; }); };

// a ball goes back to its place (shrinks away, comes back there, set down gently so the pile stays)
async function putBack(b, gone = false) {
  if (b.back) return;
  b.back = true;
  if (!gone) await tween(260, (t) => b.mesh.scale.setScalar(1 - t), ease.in);
  b.body.type = CANNON.Body.DYNAMIC;
  b.body.position.set(b.home.x, b.home.y + 0.003, b.home.z);
  b.body.quaternion.copy(b.homeQ);
  b.body.velocity.set(0, 0, 0);
  b.body.angularVelocity.set(0, 0, 0);
  b.body.wakeUp();
  b.chuted = false;
  syncBalls();
  await tween(300, (t) => b.mesh.scale.setScalar(t), ease.out);
  await until(() => b.body.sleepState === CANNON.Body.SLEEPING, 2500);
  b.back = false;
}

// ---------- one round ----------
async function play() {
  if (!ready || busy || !prize) return;
  busy = true;
  label.classList.remove('is-on');
  document.body.classList.add('is-playing');
  const pb = prize.body;
  // last round's ball goes back on the pile first
  if (pb.position.distanceTo(prize.home) > 0.04) await putBack(prize);

  // 1. a silver coin flies on a gravity arc into the slot, and drops in; the slot lights up
  if (coin && slot) {
    const end = world(slot), q = slot.getWorldQuaternion(new THREE.Quaternion());
    const out = new THREE.Vector3(0, 0, 1).applyQuaternion(q);   // out of the slot
    const start = end.clone().add(new THREE.Vector3(0.5, 0.35, 0.9));
    const T = 0.45, g = new THREE.Vector3(0, -9.81, 0);   // a real gravity arc, 0.45 s long
    const v0 = end.clone().sub(start).addScaledVector(g, -0.5 * T * T).divideScalar(T);
    coin.visible = true;
    slotGlow.forEach((m) => glowTo(m, 0.8, 600));
    await tween((T * 1000) / PACE, (t) => {
      const s = t * T;
      coin.position.copy(start).addScaledVector(v0, s).addScaledVector(g, 0.5 * s * s);
      coin.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (1 - t) * Math.PI * 6));
    }, ease.lin);
    await tween(240, (t) => { coin.position.copy(end).addScaledVector(out, -0.07 * t); }, ease.in);   // through the slit
    coin.visible = false;
    slotGlow.forEach((m) => { m.emissiveIntensity = 3; glowTo(m, 0, 900); });
  }
  // 2. the machine wakes: the sign flashes, the buttons light one after the other
  const flash = signMat ? tween(700, (t) => { signMat.color.setScalar(1.25 + 0.7 * Math.abs(Math.sin(t * Math.PI * 3))); }, ease.lin) : wait(700);
  for (const m of caps) { glowTo(m, 1.6, 180); await wait(220); }
  await flash;
  if (signMat) signMat.color.setScalar(1.25);

  // 3. cable up, over the ball (wherever it is now), open, down round it, close, lift
  await moveY(claw.travel, 450);
  const target = world(prize.mesh);
  const x = clampX(target.x), z = clampZ(target.z);
  await Promise.all([moveTo(x, z, 1300), wait(500).then(() => gripTo(claw.open, 600))]);
  await moveY(target.y + HOLD - claw.rig.position.y, 1100);
  await gripTo(claw.shut, 500);
  claw.head.updateMatrixWorld(true);
  claw.heldAt.copy(world(prize.mesh)).applyMatrix4(claw.head.matrixWorld.clone().invert());
  claw.held = prize;
  pb.type = CANNON.Body.KINEMATIC;
  pb.velocity.set(0, 0, 0);
  pb.angularVelocity.set(0, 0, 0);
  caps.forEach((m) => { m.emissiveIntensity = 2.4; glowTo(m, 1.6, 400); });
  await wait(200);
  await moveY(claw.travel, 1200);
  // 4. back over the chute; let go
  await moveTo(claw.home.x, claw.home.z, 1300);
  await wait(250);
  await gripTo(claw.release, 220);
  claw.held = null;
  pb.type = CANNON.Body.DYNAMIC;
  pb.velocity.set(0, 0, 0);
  pb.wakeUp();
  rush = 1.5;   // the fall and the roll out run a little quicker than real time
  // 5. the ball drops down the chute, through the prize door, onto the floor
  caps.forEach((m) => glowTo(m, 0, 600));
  await settleOut(pb);
  moveY(claw.h0, 700);
  gripTo(claw.idle, 700);
  // 6. the prize is picked up and the sheet of other work comes in; the round ends when it is closed
  rush = 1;
  openSheet();
}
function roundOver() {
  busy = false;
  document.body.classList.remove('is-playing');
  if (touch || over) label.classList.add('is-on');
}

// ---------- the sheet: the prize lifts up, the machine blurs and the camera moves aside ----------
// As if a hand picked the ball off the floor: it rises to the middle of the free side and stays there.
// The machine does not move: the camera does (show.pan), and the scene blurs behind the ball, which is
// drawn after the blur (`front`). A sheet of other work comes in from the right; the ball shows the
// picture under the mouse, and the work's name below it. A picture opens the whole page, with the
// ball's name small in a corner and a way back to the sheet.
const real = (ms) => ms / PACE;   // a time in real milliseconds, whatever the round's pace
const sheet = document.getElementById('sheet'), sheetGrid = document.getElementById('sheet-grid');
const ballName = document.getElementById('ball-name');
const lb = document.getElementById('lightbox'), lbMedia = document.getElementById('lb-media');
const lbName = document.getElementById('lb-name'), lbBack = document.getElementById('lb-back');
const lbCap = document.getElementById('lb-cap');
const show = { on: false, k: 0, pan: 0, lb: 0, holder: new THREE.Group(), from: new THREE.Vector3(), to: new THREE.Vector3(), r: 150, cx: 0, cy: 0 };
// the work's material on the ball: a skin just over its surface, printed straight on from the front; the
// sunglasses and the smile stand proud of it, so only the ball's material changes
const picGeo = new THREE.SphereGeometry(R * 1.004, 64, 48);
{
  const pos = picGeo.attributes.position, uv = picGeo.attributes.uv, d = 2 * R * 1.004;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / d + 0.5, pos.getY(i) / d + 0.5);
}
const picMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0, envMapIntensity: 0.7 });
const pic = new THREE.Mesh(picGeo, picMat);
pic.visible = false;
show.holder.add(pic);
const topMat = picMat.clone();
const picTop = new THREE.Mesh(new THREE.SphereGeometry(R * 1.006, 64, 48), topMat);
picTop.geometry.setAttribute('uv', picGeo.attributes.uv);
picTop.renderOrder = 1;
picTop.visible = false;
show.holder.add(picTop);
// each work's one material: its colour, or two of them as a gradient (BALLS in data.js)
const texOf = new Map();
function ballTexture(colors) {
  const key = colors.join();
  if (!texOf.has(key)) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'), grad = g.createLinearGradient(40, 0, 216, 256);
    colors.forEach((col, i) => grad.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, col));
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    texOf.set(key, tex);
  }
  return texOf.get(key);
}
let picAsked = '', picRun = 0;
const setSkin = (mesh, mat, tex, opacity = 1) => {
  const first = !mat.map;
  mat.map = tex;
  if (first) mat.needsUpdate = true;
  mat.opacity = opacity;
  mesh.visible = true;
};
function showPicture(it) {
  ballName.textContent = it.title;
  ballName.classList.add('is-on');
  const key = it.ball.join();
  if (picAsked === key) return;
  picAsked = key;
  const run = ++picRun, tex = ballTexture(it.ball);
  // the colour on the ball stays underneath while the new one fades in over it, quickly
  if (topMat.map && topMat.opacity > 0.5) setSkin(pic, picMat, topMat.map);
  topMat.opacity = 0;
  setSkin(picTop, topMat, tex, 0);
  tween(real(180), (t) => { if (run === picRun) topMat.opacity = t; }, ease.out).then(() => {
    if (run !== picRun) return;
    setSkin(pic, picMat, tex);
    topMat.opacity = 0;
    picTop.visible = false;
  });
}
// the other works, the five best pictures of each (SHEET in data.js), all mixed up
const shuffled = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const sheetItems = shuffled(Object.entries(SHEET).flatMap(([slug, picks]) => {
  const p = PROJECTS.find((x) => x.slug === slug);
  // thumb: the small copy the sheet shows (tools/sheet-thumbs.ps1); src: the picture itself, for the lightbox
  return picks.map((i) => ({ slug, year: p.year, title: p.title, cap: p.captions?.[i] || '', m: MEDIA[slug][i], src: MEDIA[slug][i].poster || MEDIA[slug][i].src, thumb: `assets/sheet/${slug}-${i}.jpg`, ball: BALLS[slug] }));
}));
// the sheet never ends: near its bottom the same pictures come again. Each goes to the shortest
// column, so what is already there never moves. Newer works are likelier to come first (a weighted
// draw: every year newer counts YEAR_PULL times more), and the next picture is the first in that order
// that does not sit against a picture of the same work, above it or beside it
const YEAR_PULL = 2.4;
const oldest = Math.min(...sheetItems.map((it) => it.year));
const byYear = (ids) => ids
  .map((i) => ({ i, key: Math.random() ** (1 / YEAR_PULL ** (sheetItems[i].year - oldest)) }))
  .sort((a, b) => b.key - a.key)
  .map((x) => x.i);
const colsWanted = () => (innerWidth < 720 ? 2 : 3);
let sheetCols = [], colH = [], colItems = [], waiting = [];
const clashes = (it, k) => {
  const top = colH[k], bottom = top + it.m.h / it.m.w, own = colItems[k];
  if (own.length && own[own.length - 1].slug === it.slug) return true;
  return [k - 1, k + 1].some((n) => colItems[n] && colItems[n].slice(-8).some((o) => o.slug === it.slug && o.top < bottom && o.bottom > top));
};
function addBatch(lead = []) {
  const first = sheetItems.map((it, i) => (lead.includes(it.m) ? i : -1)).filter((i) => i >= 0);
  const queue = [...shuffled(first), ...waiting, ...byYear(sheetItems.map((_, i) => i).filter((i) => !first.includes(i)))];
  waiting = [];
  while (queue.length) {
    const k = colH.indexOf(Math.min(...colH));
    const at = queue.findIndex((i) => !clashes(sheetItems[i], k));
    if (at < 0) { waiting = queue; return; }   // what fits nowhere now waits for the next batch
    const i = queue.splice(at, 1)[0], it = sheetItems[i], top = colH[k];
    sheetCols[k].insertAdjacentHTML('beforeend', `<button class="sheet-item" type="button" data-i="${i}" style="aspect-ratio:${it.m.w}/${it.m.h}" aria-label="${it.title.replace(/"/g, '&quot;')}"><img src="${it.thumb}" width="${it.m.w}" height="${it.m.h}" alt="" loading="lazy" decoding="async"></button>`);
    colH[k] += it.m.h / it.m.w;
    colItems[k].push({ slug: it.slug, top, bottom: colH[k] });
  }
}
function buildSheet() {
  const n = colsWanted();
  sheetGrid.innerHTML = '<div class="sheet-col"></div>'.repeat(n);
  sheetCols = [...sheetGrid.children];
  colH = new Array(n).fill(0);
  colItems = sheetCols.map(() => []);
  waiting = [];
  addBatch(['lotus', 'ocupus'].map((slug) => MEDIA[slug][0]));   // the two motion works open the first page
  addBatch();
}
buildSheet();
addEventListener('resize', () => { if (colsWanted() !== sheetCols.length) buildSheet(); });
sheet.addEventListener('scroll', () => { if (sheet.scrollTop + sheet.clientHeight > sheet.scrollHeight - 1600) addBatch(); }, { passive: true });
const itemOf = (e) => { const b = e.target instanceof Element && e.target.closest('.sheet-item'); return b ? sheetItems[+b.dataset.i] : null; };
sheetGrid.addEventListener('pointerover', (e) => { const it = itemOf(e); if (it) showPicture(it); });
sheetGrid.addEventListener('focusin', (e) => { const it = itemOf(e); if (it) showPicture(it); });
let lbFrom = null, lbItem = null;
const lbRect = { x: 0, y: 0, w: 0, h: 0 };
// the picture at its own shape, as big as fits under the name and over its caption; the ball sits on
// its top left corner, the cross in its top right corner, the name on a tag running out from under the
// ball, the caption on a white tag 8px under the picture (2026-11-11)
function layoutLightbox() {
  const W = innerWidth, H = innerHeight, side = W < 720 ? 16 : 40, top = 76;
  const a = lbItem.m.w / lbItem.m.h;
  const fit = (bottom) => Math.min(W - 2 * side, (H - top - bottom) * a);
  // the room the caption needs: measured as wide as the picture will be (it wraps at the picture's width)
  let w = fit(28), capBlock = 0;
  if (lbItem.cap) {
    lbCap.style.maxWidth = `${Math.max(w, 320)}px`;
    capBlock = lbCap.offsetHeight + 8;
    w = fit(28 + capBlock);
  }
  const h = w / a, bottom = 28 + capBlock;
  Object.assign(lbRect, { x: (W - w) / 2, y: top + (H - top - bottom - h) / 2, w, h });
  Object.assign(lbMedia.style, { left: `${lbRect.x}px`, top: `${lbRect.y}px`, width: `${w}px`, height: `${h}px` });
  // the cross matches the name's tag: same height, same line, both flush with the picture's top edge
  Object.assign(lbBack.style, { left: `${lbRect.x + w - 34}px`, top: `${lbRect.y}px` });
  // the name's white tag starts under the ball (which is drawn above the lightbox) and runs out from it
  Object.assign(lbName.style, { left: `${lbRect.x + 12}px`, top: `${lbRect.y}px`, maxWidth: `${w - 80}px` });
  Object.assign(lbCap.style, { left: `${lbRect.x}px`, top: `${lbRect.y + h + 8}px`, maxWidth: `${Math.max(w, 320)}px` });
}
addEventListener('resize', () => { if (lbItem && !lb.hidden) layoutLightbox(); });
sheetGrid.addEventListener('click', (e) => {
  const it = itemOf(e);
  if (!it) return;
  showPicture(it);
  lbFrom = e.target.closest('.sheet-item');
  lbMedia.innerHTML = it.m.type === 'video'
    ? `<video src="${it.m.src}" poster="${it.src}" autoplay muted loop playsinline></video>`
    : `<img src="${it.m.src}" alt="${it.title.replace(/"/g, '&quot;')}">`;
  lbName.textContent = it.title;
  lbCap.textContent = it.cap;
  lbCap.hidden = !it.cap;
  lbItem = it;
  lb.hidden = false;   // shown (still clear) before the layout, so the caption can be measured
  layoutLightbox();
  document.body.classList.add('is-lightbox');
  requestAnimationFrame(() => { lb.classList.add('is-on'); lbBack.focus(); });
  ballTo(1);
});
// the ball between its place beside the sheet (0) and the lightbox's top left corner (1)
let ballRun = 0;
function ballTo(v) {
  const run = ++ballRun, v0 = show.lb;
  tween(real(620), (t) => { if (run === ballRun) show.lb = v0 + (v - v0) * t; }, ease.inOut);
}
function closeLightbox() {
  lb.classList.remove('is-on');
  document.body.classList.remove('is-lightbox');
  ballTo(0);
  setTimeout(() => { lb.hidden = true; lbMedia.innerHTML = ''; }, 350);
  if (lbFrom) lbFrom.focus();
}
lbBack.addEventListener('click', closeLightbox);
document.getElementById('sheet-back').addEventListener('click', () => closeSheet());
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !show.on) return;
  if (!lb.hidden) closeLightbox(); else closeSheet();
});

function openSheet() {
  const b = prize, h = show.holder;
  b.free = true;
  b.body.type = CANNON.Body.KINEMATIC;
  b.body.velocity.set(0, 0, 0);
  b.body.angularVelocity.set(0, 0, 0);
  show.from.copy(world(b.mesh));
  h.position.copy(show.from);
  front.add(h);
  h.add(b.mesh);
  b.mesh.position.set(0, 0, 0);
  b.mesh.traverse((o) => { o.castShadow = false; });
  show.on = true;
  topR.domElement.classList.add('is-on');
  blurs.forEach((x) => { x.pass.enabled = true; });
  document.body.classList.add('is-sheet');
  setOver(false);
  // it lifts a little slowly at first, as a hand takes the weight, and settles at the top
  tween(real(1000), (t) => { show.k = t; show.pan = t; }, ease.inOut);
  sheet.hidden = false;
  setTimeout(() => sheet.classList.add('is-on'), 180);
}
async function closeSheet() {
  if (!show.on || show.closing) return;
  show.closing = true;
  const b = prize;
  sheet.classList.remove('is-on');
  ballName.classList.remove('is-on');
  document.body.classList.remove('is-sheet');
  await tween(real(650), (t) => { show.pan = 1 - t; b.mesh.scale.setScalar(1 - t); show.holder.scale.setScalar(1 - t); }, ease.inOut);
  show.on = false;
  topR.domElement.classList.remove('is-on');
  show.closing = false;
  show.k = 0;
  blurs.forEach((x) => { x.pass.enabled = false; });
  sheet.hidden = true;
  front.remove(show.holder);
  show.holder.scale.setScalar(1);
  pic.visible = false;
  picMat.opacity = 0;
  picAsked = '';
  picRun++;
  picTop.visible = false;
  topMat.opacity = 0;
  machine.add(b.mesh);
  b.mesh.traverse((o) => { o.castShadow = true; });
  b.free = false;
  await putBack(b, true);
  roundOver();
}
// where the ball hangs: on the free side of the page, at a size that fits it, whatever the window
const toWorld = new THREE.Vector3();
function ballSpot(out) {
  const W = stage.clientWidth, H = stage.clientHeight, narrow = W < 720;
  show.cx = narrow ? W / 2 : sheet.offsetLeft / 2;
  show.cy = narrow ? sheet.offsetTop / 2 + 24 : H * 0.5;
  show.r = narrow ? Math.min(W * 0.2, sheet.offsetTop * 0.26) : Math.min(sheet.offsetLeft * 0.38, H * 0.24);
  // on the way to, or on, the top left corner of the picture in the lightbox
  show.cx += (lbRect.x + 12 - show.cx) * show.lb;
  show.cy += (lbRect.y + 17 - show.cy) * show.lb;
  show.r += (26 - show.r) * show.lb;
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const d = (R * H) / (2 * show.r * tan);   // the distance at which the ball is that big
  toWorld.set(((show.cx / W) * 2 - 1) * d * tan * camera.aspect, (1 - (show.cy / H) * 2) * d * tan, -d);
  return out.copy(toWorld).applyMatrix4(camera.matrixWorld);
}
const camQ = new THREE.Quaternion();
function stepSheet(t) {
  if (!show.on) return;
  const h = show.holder;
  ballSpot(show.to);
  show.to.y += Math.sin(t * 1.4) * 0.006 * show.k;   // it hangs, breathing a little
  h.position.lerpVectors(show.from, show.to, show.k);
  camera.getWorldQuaternion(camQ);
  prize.mesh.quaternion.slerp(camQ, 0.08);
  pic.quaternion.copy(camQ);
  picTop.quaternion.copy(camQ);
  const W = stage.clientWidth * renderer.getPixelRatio(), H = stage.clientHeight * renderer.getPixelRatio();
  blurs.forEach((x) => { x.pass.uniforms[x.axis].value = (x.px * renderer.getPixelRatio() * show.pan) / (x.axis === 'h' ? W : H); });
  ballName.style.left = `${show.cx}px`;
  ballName.style.top = `${show.cy + show.r + 18}px`;
}
// wait for the prize to come out: the moment it leaves the prize door and starts to fall, it is picked
// up. If it ever stalls on the way (it should not), give it the push a real machine's chute would
async function settleOut(pb) {
  const t0 = performance.now();
  let still = 0;
  await until(() => {
    const p = pb.position, v = pb.velocity.length();
    if (p.y < R + 0.03 || (doorBox && p.z > doorBox.max.z)) return true;
    still = v < 0.03 ? still + 1 : 0;
    if (still > 90) {
      still = 0;
      if (p.y > floorTop - 0.02) { p.set(chute.getWorldPosition(tmp).x, floorTop - R - 0.05, tmp.z); pb.velocity.set(0, -0.5, 0); }
      else pb.velocity.set(0, 0.2, 0.9);   // in the door: out it goes
      pb.wakeUp();
    }
    return performance.now() - t0 > 20000;
  }, 21000);
}

// ---------- framing ----------
const look = new THREE.Vector3(0, 0.9, 0.05);
let base = { r: 5.5 };
const WIN_MID = 1.21;   // the camera's height: the window's middle
// ---------- staying smooth on any machine ----------
// The page draws at most BUDGET pixels (a phone or a 13-inch laptop keeps its full sharpness, a big
// 4K screen is drawn a little softer). If frames still come slowly, it steps down by itself, and on the
// last step lets go of the bloom. Nothing is drawn that has not changed: the shadows and the physics
// rest while the machine is idle, and the blurred scene behind the sheet is drawn once and kept.
const BUDGET = [3.7e6, 2.1e6, 1.1e6];
let quality = 0, sampleSum = 0, sampleN = 0, dirty = true, stillDraws = 0, shadowTail = 120;
const pixelRatio = (w, h) => Math.max(Math.min(1, devicePixelRatio), Math.min(2, devicePixelRatio, Math.sqrt(BUDGET[quality] / (w * h))));
function watchSpeed(ms) {
  if (ms > 250 || !ready || show.k === 1) return;   // a hidden tab's gap, or nothing being drawn
  sampleSum += ms;
  if (++sampleN < 50) return;
  const avg = sampleSum / sampleN;
  sampleSum = sampleN = 0;
  if (avg > 36 && quality < BUDGET.length - 1) {    // under about 28 frames a second
    quality++;
    bloom.enabled = quality < BUDGET.length - 1;
    fit();
  }
}
function fit() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const pr = pixelRatio(w, h);
  renderer.setPixelRatio(pr);
  composer.setPixelRatio(pr);
  dirty = true;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  topR.setSize(w, h);
  bloom.setSize(w, h);
  camera.aspect = w / h;
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const byH = 2.0 / (2 * Math.tan(vfov / 2) * 0.84);                    // the machine is 1.80 tall
  const byW = 1.05 / (2 * Math.tan(vfov / 2) * camera.aspect * 0.8);    // the desk is 0.89 wide
  base = { r: Math.max(byH, byW) };
  camera.updateProjectionMatrix();
}
addEventListener('resize', fit);
fit();

// ---------- the mouse ----------
const ndc = new THREE.Vector2(9, 9);
let aim = { x: 0, y: 0 }, over = false;
const cur = { x: 0, y: 0 };
const ray = new THREE.Raycaster();
addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  aim = { x: Math.max(-1, Math.min(1, ndc.x)), y: Math.max(-1, Math.min(1, ndc.y)) };
});
document.addEventListener('pointerleave', () => { ndc.set(9, 9); aim = { x: 0, y: 0 }; });
const setOver = (v) => {
  if (v === over) return;
  over = v;
  document.body.classList.toggle('is-over-machine', v && !busy);
  if (!touch && !busy) label.classList.toggle('is-on', v);
};
label.addEventListener('click', (e) => { e.preventDefault(); play(); });
stage.addEventListener('click', () => { if (over || touch) play(); });

// COIN ME sits just right of the hood (under the machine on a narrow screen)
const anchorPt = new THREE.Vector3();
const place = () => {
  const narrow = stage.clientWidth < 720;
  anchorPt.set(narrow ? 0 : 0.52, narrow ? 0.02 : 1.7, narrow ? 0.7 : 0).project(camera);
  label.style.left = `${((anchorPt.x + 1) / 2) * stage.clientWidth}px`;
  label.style.top = `${((1 - anchorPt.y) / 2) * stage.clientHeight}px`;
  label.classList.toggle('is-narrow', narrow);
};

const clock = new THREE.Clock();
let last = performance.now();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime(), now = performance.now();
  watchSpeed(now - last);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tweens.forEach((tw) => {
    const p = Math.min(1, (now - tw.t0) / tw.ms);
    tw.fn(tw.e(p));
    if (p >= 1) { tweens.delete(tw); tw.res(); }
  });
  if (ready) {
    // the claw's head sways a little on its cable while it waits
    claw.head.rotation.z = busy ? claw.head.rotation.z * 0.9 : Math.sin(t * 1.3) * 0.02;
    shadowTail = busy ? 90 : Math.max(0, shadowTail - 1);   // a little longer than the round: it settles
    renderer.shadowMap.needsUpdate = shadowTail > 0;
    if (shadowTail > 0) syncClaw(dt);
    if (shadowTail > 0) phys.step(1 / 120, dt * rush, 14);
    const c = chute && world(chute), s = spot && world(spot);
    balls.forEach((b) => {
      const p = b.body.position;
      // down the chute: out of sight, the padded chute takes the speed out of the fall
      if (c && s && !b.chuted && Math.abs(p.x - c.x) < chuteHalf && Math.abs(p.z - c.z) < chuteHalf && p.y < s.y && p.y > s.y - 0.1) {
        b.chuted = true;
        b.body.velocity.set(0, -1.5, 0);
        b.body.angularVelocity.set(0, 0, 0);
      }
      if (p.y > floorTop) { b.chuted = false; b.rolled = false; }
      // on the door's floor: the curve sends it out at one steady speed, rolling, the same every round
      // (a ball that falls straight onto the foot of the curve would otherwise leave at a chance speed)
      if (b.chuted && !b.rolled && doorBox && p.y < doorBox.min.y + 0.03 + R + 0.03) {
        b.rolled = true;
        b.body.velocity.set(0, 0, ROLL_OUT);
        b.body.angularVelocity.set(ROLL_OUT / R, 0, 0);
      }
      // how it slows: settles in the pile, rolls out of the door on its felt, slows on the floor
      const inDoor = doorBox && doorBox.containsPoint(tmp.set(p.x, p.y, p.z));
      const [lin, ang] = p.y > floorTop - 0.02 ? [0.2, 0.45] : inDoor ? [0.22, 0.27] : p.y < R + 0.03 ? [0.93, 0.95] : [0.02, 0.05];
      b.body.linearDamping = lin;
      b.body.angularDamping = ang;
      // a ball that is not this round's prize and ends up outside the box goes back to its place
      if (b !== prize && p.y < floorTop - 0.05 && !b.back) putBack(b);
    });
    syncBalls();
    if (claw.cable) {
      claw.cable.position.y = claw.top;
      claw.cable.scale.y = Math.max(0.005, claw.top - (claw.head.position.y + claw.hubHalf));
    }
    // the joystick leans the way the claw is going, and springs back
    if (joystick) {
      joystick.rotation.z += (-lean.x * 0.32 - joystick.rotation.z) * 0.12;
      joystick.rotation.x += (lean.z * 0.32 - joystick.rotation.x) * 0.12;
    }
    // COIN ME waiting: the slot breathes when the mouse is on the machine
    if (!busy) slotGlow.forEach((m) => { m.emissiveIntensity += ((over ? 0.5 + 0.35 * Math.sin(t * 4) : 0) - m.emissiveIntensity) * 0.15; });
  }
  cur.x += (aim.x - cur.x) * 0.05;
  cur.y += (aim.y - cur.y) * 0.05;
  const turn = 0.12 + cur.x * 0.12 * (1 - show.pan);
  camera.position.set(Math.sin(turn) * base.r, WIN_MID + cur.y * 0.18 * (1 - show.pan), Math.cos(turn) * base.r);
  // the sheet is open: the camera moves aside, so the machine slides off to the free side
  const span = base.r * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  const narrow = stage.clientWidth < 720;
  const aside = tmp.set(narrow ? 0 : 0.64 * span * camera.aspect * show.pan, narrow ? -0.62 * span * show.pan : 0, 0);
  camera.position.add(aside);
  camera.lookAt(look.x + aside.x, look.y + aside.y, look.z);
  const dv = window.__claw && window.__claw.view;   // ?debug: look from anywhere
  if (dv) { camera.position.fromArray(dv.pos); camera.lookAt(new THREE.Vector3().fromArray(dv.look)); }
  ray.setFromCamera(ndc, camera);
  setOver(ready && !show.on && ray.intersectObject(machine, true).length > 0);
  camera.updateMatrixWorld();
  stepSheet(t);
  const k = over && !busy ? 1.5 : 1;
  glows.forEach((g) => { g.m.emissiveIntensity += (g.base * k - g.m.emissiveIntensity) * 0.12; });
  if (inner) inner.intensity += (innerBase * k - inner.intensity) * 0.12;
  place();
  // the scene behind the sheet stands still once the camera has moved aside: a few draws, then it is kept
  const still = show.on && show.k === 1 && !show.closing;
  if (!still || stillDraws < 3 || dirty) {
    composer.render();
    stillDraws = still ? stillDraws + 1 : 0;
    dirty = false;
  }
  if (show.on) topR.render(front, camera);
});
