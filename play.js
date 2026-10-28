/* =========================================================
   PLAY AREA: the claw machine in 3D (play.html, an ES module). The model is made in Blender by
   tools/blender/claw_machine.py and exported to assets/3d/claw-machine.glb, with its lights and with
   ambient occlusion baked into every fixed part; the machine's soft shadow on the floor is baked too
   (assets/3d/floor-shadow.png).
   - Lit as in Blender: its studio image (assets/3d/studio.exr) for reflections, the sun and point
     lights from the GLB (turned back from the exporter's photometric units), no tone curve. A soft
     bloom on what glows (the sign).
   - Physics (cannon-es): every ball is a body; the box's walls, the glass, the chute, the prize door
     and the curved slope are taken from the model as colliders. Nothing passes through anything: the
     claw is a moving (kinematic) body too, it opens wider than a ball before it goes down and closes
     only until its prongs touch the ball; a ball it brushes is pushed aside.
   - COIN ME: a silver coin flies on a gravity arc into the coin slot (a real opening), the sign
     flashes, the claw's gantry moves over the ball in sunglasses, goes down, closes and lifts it,
     carries it over the chute and lets go. The ball drops down the chute, comes out of the prize door,
     rolls down the curved slope and slows to a stop on the floor. The page stays here; COIN ME comes
     back, and the next round first drops that ball back into the machine.
   ========================================================= */
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const stage = document.getElementById('stage');
const label = document.getElementById('see-work');
const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
if (touch) label.classList.add('is-on', 'is-touch');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
} catch (e) {
  label.classList.add('is-flat');
  throw e;
}
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setClearColor(0xffffff, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;   // as Blender's "Standard" view
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
const pmrem = new THREE.PMREMGenerator(renderer);
new EXRLoader().load('assets/3d/studio.exr', (tex) => {
  tex.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(tex).texture;   // reflections only; the page stays white
  tex.dispose();
});
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.5, 1.0);   // only what is brighter than white
composer.addPass(bloom);
composer.addPass(new OutputPass());

// the floor: white; the machine's baked soft shadow on it, and live shadows of what moves (a ball, the coin)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.14 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
new THREE.TextureLoader().load('assets/3d/floor-shadow.png', (tex) => {
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.0015, 0.15);   // under the machine, as baked in Blender
  scene.add(m);
});

const machine = new THREE.Group();
scene.add(machine);
const plain = (o) => o.name.replace(/_/g, ' ');
const byName = (root, name) => { let hit = null; root.traverse((o) => { if (!hit && plain(o) === name) hit = o; }); return hit; };
const allNamed = (root, re) => { const out = []; root.traverse((o) => { if (re.test(plain(o))) out.push(o); }); return out; };
const world = (o) => o.getWorldPosition(new THREE.Vector3());

// ---------- physics ----------
const phys = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
phys.broadphase = new CANNON.SAPBroadphase(phys);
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
const R = 0.068;   // the balls' radius (as in Blender)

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
function curveColliders(obj, rails = false) {
  const pts = obj.userData.curve, w = obj.userData.width;
  if (!pts) return;
  const P = [];
  for (let i = 0; i < pts.length; i += 2) P.push(new THREE.Vector3(0, pts[i + 1], -pts[i]));   // Blender (y, z) → here (z = -y, y = z)
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], d = b.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize());
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const add = (half, pos) => { const body = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Box(v3(half)) }); body.position.copy(v3(pos)); body.quaternion.set(q.x, q.y, q.z, q.w); phys.addBody(body); };
    add(new THREE.Vector3(w / 2, 0.016, len / 2 + 0.004), mid.clone().addScaledVector(up, -0.016));
    if (rails) [-1, 1].forEach((s) => add(new THREE.Vector3(0.006, 0.02, len / 2 + 0.004), mid.clone().addScaledVector(up, 0.02).add(new THREE.Vector3(s * (w / 2 + 0.006), 0, 0))));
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
const tween = (ms, fn, e = ease.inOut) => new Promise((res) => tweens.add({ t0: performance.now(), ms, fn, e, res }));
const wait = (ms) => tween(ms, () => {});
const until = (test, maxMs = 15000) => new Promise((res) => { const t0 = performance.now(); const f = () => (test() || performance.now() - t0 > maxMs ? res() : requestAnimationFrame(f)); f(); });

// SMILE in the site's face, drawn for the head's display (brighter than white, so the bloom takes it)
const signTexture = async () => {
  try { await document.fonts.load('200px Sticky'); } catch (e) { /* the fallback face draws it */ }
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.font = `190px Sticky, 'Comic Sans MS', cursive`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff6dc';
  g.fillText('SMILE', 512, 136);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

let ready = false, busy = false, signMat = null, inner = null, innerBase = 0;
const glows = [];
const balls = [];   // { mesh, body }
let prize = null;   // the ball in sunglasses
const claw = { rig: new THREE.Group(), head: new THREE.Group(), rail: null, cable: null, pivots: [], q0: [], sign: 1, h0: 0, home: new THREE.Vector3(), open: 0, shut: 0, g: 0, parts: [], hub: null, held: null };
const HOLD = 0.12;   // a held ball's centre, below the hub
let chute = null, spot = null, slot = null, coin = null, shaftBottom = 0.85;
const limits = { x: 0.18, zMin: -0.17, zMax: 0.1 };

new GLTFLoader().load('assets/3d/claw-machine.glb', async (gltf) => {
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isLight) {
      o.intensity /= 683;   // the exporter's photometric units back to Blender's own
      if (o.isPointLight) { inner = o; innerBase = o.intensity; }
      return;
    }
    if (!o.isMesh) return;
    const name = plain(o);
    o.castShadow = /^(Claw|Ball)/.test(name);   // the machine's own shadow is baked
    o.receiveShadow = true;
    const m = o.material;
    if (m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) glows.push({ m, base: m.emissiveIntensity });
    if (/Glass/.test(name)) m.depthWrite = false;
  });
  machine.add(model);
  machine.updateMatrixWorld(true);

  const key = byName(model, 'Key light');
  if (key) {
    const dir = world(key.target).sub(world(key)).normalize();
    key.position.copy(new THREE.Vector3(0, 1, 0).addScaledVector(dir, -5));
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.8, bottom: -1.8, near: 0.5, far: 12 });
    key.shadow.bias = -0.0004;
    key.shadow.radius = 6;
  }

  // the head's display
  const letters = byName(model, 'SMILE');
  if (letters) letters.visible = false;
  const anchor = byName(model, 'Sign anchor');
  if (anchor) {
    signMat = new THREE.MeshBasicMaterial({ map: await signTexture(), transparent: true, toneMapped: false });
    signMat.color.setScalar(1.25);
    anchor.add(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155), signMat));
  }
  const top = byName(model, 'In top');
  if (top && inner) { const b = new THREE.Box3().setFromObject(top); inner.position.set((b.min.x + b.max.x) / 2, b.min.y - 0.06, (b.min.z + b.max.z) / 2); }

  // colliders from the model
  const centreOf = (list) => list.reduce((a, o) => a.add(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())), new THREE.Vector3()).divideScalar(Math.max(1, list.length));
  const box = allNamed(model, /^In (floor|back|top|left|right)/), glass = byName(model, 'Glass');
  const boxMid = centreOf(box);
  box.forEach((o) => boxCollider(o, boxMid));
  if (glass) boxCollider(glass, boxMid);
  const walls = allNamed(model, /^Chute wall/);
  const shaftMid = centreOf(walls);
  walls.forEach((o) => boxCollider(o, shaftMid));
  if (walls.length) {
    shaftBottom = Math.min(...walls.map((o) => new THREE.Box3().setFromObject(o).min.y));
    // the chute has a bottom (inside the body, out of sight)
    const b = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Box(new CANNON.Vec3(0.1, 0.02, 0.1)) });
    b.position.set(shaftMid.x, shaftBottom - 0.02, shaftMid.z);
    phys.addBody(b);
  }
  const door = allNamed(model, /^Door (floor|back|top|left|right)/);
  const doorMid = centreOf(door);
  door.forEach((o) => boxCollider(o, doorMid));
  const curve = byName(model, 'Door curve');
  if (curve) curveColliders(curve);
  // the clear guard round the chute's hole
  allNamed(model, /^Chute guard/).forEach((o) => { if (o.isMesh) boxCollider(o, shaftMid); });
  chute = byName(model, 'Chute');
  spot = byName(model, 'Prize spot');
  slot = byName(model, 'Coin target');

  // the balls: real bodies
  allNamed(model, /^Ball /).forEach((mesh) => {
    machine.attach(mesh);
    const body = new CANNON.Body({ mass: 0.12, material: ballMat, shape: new CANNON.Sphere(R), linearDamping: 0.04, angularDamping: 0.12, sleepSpeedLimit: 0.05, sleepTimeLimit: 0.6 });
    body.position.copy(v3(mesh.position));
    body.quaternion.set(mesh.quaternion.x, mesh.quaternion.y, mesh.quaternion.z, mesh.quaternion.w);
    phys.addBody(body);
    balls.push({ mesh, body });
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
    claw.h0 = h.position.y;
    claw.home.copy(g.position);
    if (claw.rail) machine.attach(claw.rail);
    if (cable) cable.visible = false;
    claw.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 10).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.5 }));
    claw.cable.castShadow = true;
    g.add(claw.cable);
    setupClawBodies();
  }

  // the coin: silver, flat faces left and right, so it goes edge first into the upright slot
  coin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 48).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xdfe2e6, metalness: 1, roughness: 0.2 }));
  coin.castShadow = true;
  coin.visible = false;
  machine.add(coin);

  if (/[?&]debug/.test(location.search)) window.__claw = { phys, balls, claw, machine, model, CANNON };
  // let the pile settle before it shows
  for (let i = 0; i < 600; i++) phys.step(1 / 120);
  syncBalls();
  fit();
  ready = true;
  stage.classList.add('is-ready');
}, undefined, () => label.classList.add('is-on', 'is-flat'));

// ---------- the claw as bodies: a sphere for the hub, small spheres along every prong ----------
// a prong in its pivot's frame (from the Blender script, turned into this page's axes): A at the
// pivot, B where it bends, C its tip
const PRONG = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.04, -0.06, 0), new THREE.Vector3(0.016, -0.118, 0)];
const SAMPLES = [];
for (let s = 0; s < 2; s++) for (let i = 1; i <= 4; i++) SAMPLES.push(PRONG[s].clone().lerp(PRONG[s + 1], i / 4));
const turnAt = (i, a) => claw.q0[i].clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a));
function setupClawBodies() {
  const head = claw.head;
  claw.hub = new CANNON.Body({ type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(0.04), material: wallMat });
  phys.addBody(claw.hub);
  claw.pivots.forEach(() => SAMPLES.forEach(() => { const b = new CANNON.Body({ type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(0.009), material: wallMat }); phys.addBody(b); claw.parts.push(b); }));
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
  const gap = (a) => Math.min(...pointsAt(a).map((q) => q.distanceTo(ballCentre))) - 0.009;
  // which way closes: the turn that brings the prongs nearer a held ball
  claw.sign = gap(0.2) < gap(-0.2) ? 1 : -1;
  // open: wide enough that the prongs go down round a ball without touching it
  let a = 0;
  while (gap(a) < R + 0.02 && Math.abs(a) < 1.2) a -= 0.01 * claw.sign;
  claw.open = a;
  // shut: turned in until the prongs just touch the ball, and no further
  let b = a;
  while (gap(b + 0.005 * claw.sign) > R + 0.002 && Math.abs(b) < 1.2) b += 0.005 * claw.sign;
  claw.shut = b;
  claw.g = claw.open;
  setGrip(claw.open);
  head.updateMatrixWorld(true);
  syncClaw(1 / 60, true);
}
function setGrip(a) { claw.g = a; claw.pivots.forEach((p, i) => p.quaternion.copy(turnAt(i, a))); }
const tmp = new THREE.Vector3();
function syncClaw(dt, jump = false) {
  claw.rig.updateMatrixWorld(true);
  const hubPos = world(claw.head);
  const put = (b, pos) => {
    if (!jump) b.velocity.set((pos.x - b.position.x) / dt, (pos.y - b.position.y) / dt, (pos.z - b.position.z) / dt);
    b.position.set(pos.x, pos.y, pos.z);
  };
  if (claw.hub) put(claw.hub, hubPos);
  let k = 0;
  claw.pivots.forEach((p) => SAMPLES.forEach((s) => { put(claw.parts[k++], tmp.copy(s).applyMatrix4(p.matrixWorld)); }));
  // a held ball goes where the claw goes
  if (claw.held) put(claw.held.body, tmp.set(0, -HOLD, 0).applyMatrix4(claw.head.matrixWorld));
}
function syncBalls() {
  balls.forEach(({ mesh, body }) => {
    mesh.position.set(body.position.x, body.position.y, body.position.z);
    mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
  });
}

// ---------- the claw's moves ----------
const clampX = (x) => Math.max(-limits.x, Math.min(limits.x, x));
const clampZ = (z) => Math.max(limits.zMin, Math.min(limits.zMax, z));
const moveTo = (x, z, ms) => {
  const x0 = claw.rig.position.x, z0 = claw.rig.position.z;
  return tween(ms, (t) => {
    claw.rig.position.x = x0 + (x - x0) * t;
    claw.rig.position.z = z0 + (z - z0) * t;
    if (claw.rail) claw.rail.position.z = claw.rig.position.z;
  });
};
const moveY = (y, ms) => { const y0 = claw.head.position.y; return tween(ms, (t) => { claw.head.position.y = y0 + (y - y0) * t; }); };
const gripTo = (a, ms) => { const a0 = claw.g; return tween(ms, (t) => setGrip(a0 + (a - a0) * t)); };

// ---------- one round ----------
async function play() {
  if (!ready || busy || !prize) return;
  busy = true;
  label.classList.remove('is-on');
  document.body.classList.add('is-playing');
  const pb = prize.body;
  // last round's ball goes back into the machine first: it drops in from above the pile
  if (pb.position.y < 1.0) {
    await tween(260, (t) => prize.mesh.scale.setScalar(1 - t), ease.in);
    pb.type = CANNON.Body.DYNAMIC;
    pb.position.set(0.04, 1.47, -0.05);
    pb.velocity.set(0, 0, 0);
    pb.angularVelocity.set(0, 0, 0);
    pb.quaternion.set(0, 0, 0, 1);
    pb.wakeUp();
    await tween(300, (t) => prize.mesh.scale.setScalar(t), ease.out);
    await until(() => pb.sleepState === CANNON.Body.SLEEPING, 3000);
  }

  // 1. a silver coin flies on a gravity arc into the coin slot, and drops in
  if (coin && slot) {
    const end = world(slot), q = slot.getWorldQuaternion(new THREE.Quaternion());
    const out = new THREE.Vector3(0, 0, 1).applyQuaternion(q);   // out of the coin door
    const start = end.clone().add(new THREE.Vector3(0.5, 0.35, 0.9));
    const T = 0.9, g = new THREE.Vector3(0, -9.81, 0);
    const v0 = end.clone().sub(start).addScaledVector(g, -0.5 * T * T).divideScalar(T);
    coin.visible = true;
    await tween(T * 1000, (t) => {
      const s = t * T;
      coin.position.copy(start).addScaledVector(v0, s).addScaledVector(g, 0.5 * s * s);
      coin.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (1 - t) * Math.PI * 6));
    }, ease.lin);
    await tween(260, (t) => { coin.position.copy(end).addScaledVector(out, -0.07 * t); }, ease.in);   // through the slit
    coin.visible = false;
  }
  // the sign flashes: the machine wakes
  if (signMat) await tween(700, (t) => { signMat.color.setScalar(1.25 + 0.7 * Math.abs(Math.sin(t * Math.PI * 3))); }, ease.lin);
  if (signMat) signMat.color.setScalar(1.25);

  // 2. over the ball, down round it, close, lift
  const target = world(prize.mesh);
  const x = clampX(target.x), z = clampZ(target.z);
  await moveTo(x, z, 1200);
  await moveY(target.y + HOLD - claw.rig.position.y, 1100);
  await gripTo(claw.shut, 500);
  const offset = Math.hypot(target.x - x, target.z - z);
  const caught = offset < 0.03 && Math.abs(world(prize.mesh).y - target.y) < 0.03;
  if (caught) { claw.held = prize; pb.type = CANNON.Body.KINEMATIC; pb.velocity.set(0, 0, 0); pb.angularVelocity.set(0, 0, 0); }
  await wait(200);
  await moveY(claw.h0, 1200);
  // 3. back over the chute; let go
  await moveTo(claw.home.x, claw.home.z, 1200);
  await wait(250);
  if (claw.held) {
    claw.held = null;
    pb.type = CANNON.Body.DYNAMIC;
    pb.velocity.set(0, 0, 0);
    pb.wakeUp();
  }
  await gripTo(claw.open, 300);
  // 4. the ball drops down the chute, out of the prize door, down the slope, onto the floor
  if (caught) {
    await until(() => pb.position.y < 0.11 && pb.velocity.length() < 0.02, 16000);
  }
  busy = false;
  document.body.classList.remove('is-playing');
  if (touch || over) label.classList.add('is-on');
}

// ---------- framing ----------
const look = new THREE.Vector3(0, 0.95, 0.1);
let base = { r: 4.4, h: 1.2 };
function fit() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  camera.aspect = w / h;
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const byH = 2.45 / (2 * Math.tan(vfov / 2) * 0.82);
  const byW = 1.3 / (2 * Math.tan(vfov / 2) * camera.aspect * 0.8);
  base = { r: Math.max(byH, byW), h: 1.2 };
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

// COIN ME sits just right of the head (under the machine on a narrow screen)
const anchorPt = new THREE.Vector3();
const place = () => {
  const narrow = stage.clientWidth < 720;
  anchorPt.set(narrow ? 0 : 0.5, narrow ? 0.02 : 1.72, narrow ? 0.9 : 0).project(camera);
  label.style.left = `${((anchorPt.x + 1) / 2) * stage.clientWidth}px`;
  label.style.top = `${((1 - anchorPt.y) / 2) * stage.clientHeight}px`;
  label.classList.toggle('is-narrow', narrow);
};

const clock = new THREE.Clock();
let last = performance.now();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime(), now = performance.now();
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
    syncClaw(dt);
    phys.step(1 / 120, dt, 8);
    balls.forEach((b) => {
      const p = b.body.position;
      // down the chute: at its bottom, inside the body, the ball comes in above the prize door's curve
      if (spot && chute && p.y < shaftBottom + R + 0.02 && p.y > 0.6) {
        const s = world(spot);
        p.set(s.x, s.y, s.z);
        b.body.velocity.set(0, -0.3, 0);
        b.body.angularVelocity.set(0, 0, 0);
      }
      // how it slows: settles in the pile, rolls freely down the curve and out, slows on the floor
      const [lin, ang] = p.y > 1.1 ? [0.2, 0.45] : p.y > 0.11 ? [0.02, 0.05] : [0.45, 0.6];
      b.body.linearDamping = lin;
      b.body.angularDamping = ang;
      // a ball that is not this round's prize and ends up out on the floor goes back into the machine
      if (b !== prize && p.y < 0.11 && !b.back) {
        b.back = true;
        tween(300, (k) => b.mesh.scale.setScalar(1 - k), ease.in).then(() => {
          p.set(0.05 + (Math.random() - 0.5) * 0.12, 1.47, -0.08 + (Math.random() - 0.5) * 0.1);
          b.body.velocity.set(0, 0, 0);
          b.body.angularVelocity.set(0, 0, 0);
          b.body.wakeUp();
          return tween(300, (k) => b.mesh.scale.setScalar(k), ease.out);
        }).then(() => { b.back = false; });
      }
    });
    syncBalls();
    if (claw.cable) {
      claw.cable.position.y = -0.015;
      claw.cable.scale.y = Math.max(0.01, -0.015 - (claw.head.position.y + 0.025));
    }
  }
  cur.x += (aim.x - cur.x) * 0.05;
  cur.y += (aim.y - cur.y) * 0.05;
  const turn = 0.32 + cur.x * 0.12;
  camera.position.set(Math.sin(turn) * base.r, base.h + 0.3 + cur.y * 0.18, Math.cos(turn) * base.r);
  camera.lookAt(look);
  ray.setFromCamera(ndc, camera);
  setOver(ready && ray.intersectObject(machine, true).length > 0);
  const k = over && !busy ? 1.5 : 1;
  glows.forEach((g) => { g.m.emissiveIntensity += (g.base * k - g.m.emissiveIntensity) * 0.12; });
  if (inner) inner.intensity += (innerBase * k - inner.intensity) * 0.12;
  place();
  composer.render();
});
