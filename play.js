/* =========================================================
   PLAY AREA: the claw machine in 3D (play.html, an ES module). The model is made in Blender by
   tools/blender/claw_machine.py and exported to assets/3d/claw-machine.glb.
   - A plain white floor (only its soft shadow shows), lit after the "SMILE" reference: a soft key
     light from above at the front, a gentle fill, the yellow box glowing from inside, the sign lit.
   - SMILE on the sign is drawn here in the site's Sticky face (the face's overlapping strokes do not
     survive as 3D letters), on a glowing plane in front of the sign panel.
   - The camera follows the mouse a little; the claw and the ball in it sway on their cable.
   - With the mouse on the machine, SEE MY WORK pops up beside it, the sign and the box glow a little
     brighter, and a click goes to WORK (through the lid, like every link). On a phone the words are
     always there and a tap on the machine goes too.
   ========================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const stage = document.getElementById('stage');
const label = document.getElementById('see-work');
const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
if (touch) label.classList.add('is-on', 'is-touch');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
} catch (e) {
  label.classList.add('is-on', 'is-flat');   // no WebGL: just the way to the work
  throw e;
}
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setClearColor(0xffffff, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
// a soft studio round the machine for the metal to reflect (without it, metal reads as black)
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

// the floor: white, so only the machine's soft shadow on it shows
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.14 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// the light, after the reference
scene.add(new THREE.HemisphereLight(0xffffff, 0xe9e9ec, 1.15));
const key = new THREE.DirectionalLight(0xffffff, 2.1);
key.position.set(-1.8, 4.2, 3.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.6, bottom: -0.6, near: 0.5, far: 12 });
key.shadow.radius = 6;
key.shadow.bias = -0.0004;
scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 0.55);
fill.position.set(2.5, 2, 2.2);
scene.add(fill);
const inner = new THREE.PointLight(0xffe7a0, 0.9, 1.2, 2);   // the box lit from inside
scene.add(inner);

const machine = new THREE.Group();
scene.add(machine);
let sway = null, signMat = null;
const glows = [];   // emissive materials that brighten under the mouse
const byName = (root, name) => {
  let hit = null;
  root.traverse((o) => { if (!hit && o.name.replace(/_/g, ' ') === name) hit = o; });
  return hit;
};

// SMILE in the site's face, on a glowing plane in front of the sign panel
const signTexture = async () => {
  try { await document.fonts.load('200px Sticky'); } catch (e) { /* the fallback face draws it */ }
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.font = `190px Sticky, 'Comic Sans MS', cursive`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = 'rgba(255, 220, 140, .9)';
  g.shadowBlur = 28;
  g.fillStyle = '#fff6dc';
  g.fillText('SMILE', 512, 136);
  g.shadowBlur = 0;
  g.fillText('SMILE', 512, 136);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

new GLTFLoader().load('assets/3d/claw-machine.glb', async (gltf) => {
  const model = gltf.scene;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !/Glass|Inside/.test(o.name.replace(/_/g, ' '));
    o.receiveShadow = true;
    const m = o.material;
    if (m.emissive && (m.emissiveIntensity > 0) && m.emissive.getHex() !== 0) glows.push({ m, base: m.emissiveIntensity });
    if (/Glass/.test(o.name)) { m.depthWrite = false; m.roughness = 0.05; }
  });
  // the Blender letters give way to the drawn ones
  const letters = byName(model, 'SMILE');
  if (letters) letters.visible = false;
  machine.add(model);

  const panel = byName(model, 'Sign panel');
  if (panel) {
    const box = new THREE.Box3().setFromObject(panel), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    signMat = new THREE.MeshBasicMaterial({ map: await signTexture(), transparent: true, toneMapped: false });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 0.96, size.x * 0.24), signMat);
    sign.position.set(mid.x, mid.y, box.max.z + 0.004);
    machine.add(sign);
  }
  // the inner light under the box's ceiling
  const inside = byName(model, 'Inside');
  if (inside) {
    const b = new THREE.Box3().setFromObject(inside);
    inner.position.set((b.min.x + b.max.x) / 2, b.max.y - 0.08, (b.min.z + b.max.z) / 2 + 0.05);
  }
  // the claw and its ball hang from the carriage and sway together
  const claw = byName(model, 'Claw'), cable = byName(model, 'Claw cable'), cool = byName(model, 'Ball cool'), carriage = byName(model, 'Claw carriage');
  if (claw && carriage) {
    const top = new THREE.Box3().setFromObject(carriage).getCenter(new THREE.Vector3());
    sway = new THREE.Group();
    sway.position.copy(top);
    model.add(sway);
    [claw, cable, cool].filter(Boolean).forEach((o) => sway.attach(o));
  }
  fit();
  stage.classList.add('is-ready');
}, undefined, () => label.classList.add('is-on', 'is-flat'));

// framing: the whole machine in view, a little to the left of the middle on a wide screen
const look = new THREE.Vector3(0, 1.0, 0);
let base = { r: 4.4, h: 1.25 };
function fit() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  // keep the 2.1 m machine about three quarters of the height, and wide enough on a narrow screen
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const byH = 2.25 / (2 * Math.tan(vfov / 2) * 0.82);
  const byW = 1.05 / (2 * Math.tan(vfov / 2) * camera.aspect * 0.8);
  base = { r: Math.max(byH, byW), h: 1.2 };
  camera.updateProjectionMatrix();
}
addEventListener('resize', fit);
fit();

// the mouse: the view leans a little after it; over the machine, the words pop up
const ndc = new THREE.Vector2(9, 9);
let aim = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, over = false;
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
  document.body.classList.toggle('is-over-machine', v);
  if (!touch) label.classList.toggle('is-on', v);
};
stage.addEventListener('click', () => { if (over || touch) label.click(); });
stage.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse') return;
  const r = stage.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.intersectObject(machine, true).length) label.click();
});

// where the words go: just right of the sign (under the machine on a narrow screen)
const anchor = new THREE.Vector3();
const place = () => {
  const box = new THREE.Box3().setFromObject(machine);
  if (box.isEmpty()) return;
  const narrow = stage.clientWidth < 720;
  anchor.set(narrow ? 0 : box.max.x + 0.06, narrow ? box.min.y - 0.06 : box.max.y - 0.22, narrow ? box.max.z : box.max.z * 0.2).project(camera);
  label.style.left = `${((anchor.x + 1) / 2) * stage.clientWidth}px`;
  label.style.top = `${((1 - anchor.y) / 2) * stage.clientHeight}px`;
  label.classList.toggle('is-narrow', narrow);
};

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  cur.x += (aim.x - cur.x) * 0.05;
  cur.y += (aim.y - cur.y) * 0.05;
  const turn = 0.32 + cur.x * 0.12;           // a three-quarter view that leans after the mouse
  camera.position.set(Math.sin(turn) * base.r, base.h + 0.25 + cur.y * 0.18, Math.cos(turn) * base.r);
  camera.lookAt(look);
  if (sway) {
    sway.rotation.z = Math.sin(t * 1.3) * 0.045;
    sway.rotation.x = Math.sin(t * 0.9 + 1) * 0.025;
  }
  ray.setFromCamera(ndc, camera);
  setOver(ray.intersectObject(machine, true).length > 0);
  // under the mouse the sign and the box glow a little brighter
  const k = over ? 1.6 : 1;
  glows.forEach((g) => { g.m.emissiveIntensity += (g.base * k - g.m.emissiveIntensity) * 0.12; });
  inner.intensity += ((over ? 1.6 : 0.9) - inner.intensity) * 0.12;
  if (signMat) signMat.color.setScalar(over ? 1.15 : 1);
  place();
  renderer.render(scene, camera);
});
