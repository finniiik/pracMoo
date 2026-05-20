import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const USER_ID   = localStorage.getItem('moomin.userId');
const NICKNAME  = localStorage.getItem('moomin.nickname') || '';
if (!USER_ID) {
  location.replace('/login.html');
  throw new Error('redirect to login');
}

const NETWORK_ERROR_MSG = 'Не удалось связаться с питомцем';

const API = {
  async req(path, opts = {}) {
    let res;
    try {
      res = await fetch(`/api${path}`, {
        method: opts.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': USER_ID,
        },
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      });
    } catch {
      throw new Error(NETWORK_ERROR_MSG);
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      localStorage.removeItem('moomin.userId');
      localStorage.removeItem('moomin.nickname');
      location.replace('/login.html');
      throw new Error('unauthorized');
    }
    if (!res.ok) throw new Error(data.error || NETWORK_ERROR_MSG);
    return data;
  },
  getPet: () => API.req('/pet'),
  action: (type) => API.req('/pet/action', { method: 'POST', body: { type } }),
  reset:  () => API.req('/pet/reset',  { method: 'POST' }),
};

const ui = {
  healthBar: document.getElementById('healthBar'),
  happinessBar: document.getElementById('happinessBar'),
  hungerBar: document.getElementById('hungerBar'),
  energyBar: document.getElementById('energyBar'),
  healthVal: document.getElementById('healthVal'),
  happinessVal: document.getElementById('happinessVal'),
  hungerVal: document.getElementById('hungerVal'),
  energyVal: document.getElementById('energyVal'),
  toast: document.getElementById('toast'),
  nickLabel: document.getElementById('nickLabel'),
  logoutBtn: document.getElementById('logoutBtn'),
};

ui.nickLabel.textContent = NICKNAME || '—';
ui.logoutBtn.onclick = () => {
  localStorage.removeItem('moomin.userId');
  localStorage.removeItem('moomin.nickname');
  location.replace('/login.html');
};

function renderStats(pet) {
  if (!pet) return;
  ui.healthBar.style.width    = pet.health    + '%';
  ui.happinessBar.style.width = pet.happiness + '%';
  ui.hungerBar.style.width    = pet.hunger    + '%';
  ui.energyBar.style.width    = (pet.energy ?? 100) + '%';
  ui.healthVal.textContent    = pet.health;
  ui.happinessVal.textContent = pet.happiness;
  ui.hungerVal.textContent    = pet.hunger;
  ui.energyVal.textContent    = pet.energy ?? 100;
}

let toastTimer = null;
function toast(text) {
  ui.toast.textContent = text;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 1800);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 6, 14);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(2, 1.5, -4);
controls.enableZoom = true;
controls.enablePan = false;

const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(5, 10, 5);
sun.castShadow = true;
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.55));

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0x8ccf7a })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const loader = new GLTFLoader();
let moominRoot = null;
let houseRoot  = null;

function normalizeModel(model, targetSize = 2) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  const scale = targetSize / size.y;
  model.scale.setScalar(scale);

  model.position.x -= center.x * scale;
  model.position.y -= box.min.y * scale;
  model.position.z -= center.z * scale;

  model.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  return model;
}

loader.load('/moomin.glb', (gltf) => {
  moominRoot = normalizeModel(gltf.scene, 2.2);
  moominRoot.position.set(1, 0.85, -3.5);
  moominRoot.rotation.y = -Math.PI / 2;
  scene.add(moominRoot);
});

loader.load('/moomin_house.glb', (gltf) => {
  houseRoot = normalizeModel(gltf.scene, 7);
  houseRoot.position.set(5, 0, -8);
  scene.add(houseRoot);
});

const playSound = new Audio('/mumei-oh-hi.mp3');

const buttons = {
  feed:  document.getElementById('feedBtn'),
  pet:   document.getElementById('petBtn'),
  play:  document.getElementById('playBtn'),
  reset: document.getElementById('resetBtn'),
};

function setBusy(busy) {
  Object.values(buttons).forEach((b) => { if (b) b.disabled = busy; });
}

async function doAction(type, animate) {
  setBusy(true);
  try {
    if (moominRoot && animate) animate();
    const { pet, delta } = await API.action(type);
    renderStats(pet);
    const parts = [];
    if (delta.health)    parts.push(`здоровье ${delta.health > 0 ? '+' : ''}${delta.health}`);
    if (delta.happiness) parts.push(`счастье ${delta.happiness > 0 ? '+' : ''}${delta.happiness}`);
    if (delta.hunger)    parts.push(`голод ${delta.hunger > 0 ? '+' : ''}${delta.hunger}`);
    if (parts.length) toast(parts.join(' · '));
  } catch (e) {
    toast(e.message || NETWORK_ERROR_MSG);
  } finally {
    setBusy(false);
  }
}

async function doReset() {
  setBusy(true);
  try {
    const { pet } = await API.reset();
    renderStats(pet);
    toast('Питомец сброшен к стартовым значениям');
  } catch (e) {
    toast(e.message || NETWORK_ERROR_MSG);
  } finally {
    setBusy(false);
  }
}

buttons.feed.onclick = () => doAction('feed', () => {
  spawnFoods();
});

buttons.pet.onclick = () => doAction('pet', () => {
  spawnHearts();
});

buttons.play.onclick = () => doAction('play', () => {
  playSound.currentTime = 0;
  playSound.play().catch(() => {});
  startSpin();
});

buttons.reset.onclick = () => doReset();

function focusCameraOnMoomin() {
  if (!moominRoot) return;
  const offset = new THREE.Vector3(0, 3, 8);
  const target = moominRoot.position.clone();
  camera.position.copy(target).add(offset);
  camera.lookAt(target);
}

const hearts = [];
const heartGeometry = new THREE.SphereGeometry(0.1, 8, 8);
const heartMaterial = new THREE.MeshStandardMaterial({
  color: 0xff4d6d,
  transparent: true,
});

function spawnHearts() {
  if (!moominRoot) return;
  const origin = moominRoot.position.clone();
  origin.y += 1.5;
  for (let i = 0; i < 10; i++) {
    const heart = new THREE.Mesh(heartGeometry, heartMaterial.clone());
    heart.position.set(
      origin.x + (Math.random() - 0.5) * 0.4,
      origin.y,
      origin.z + (Math.random() - 0.5) * 0.4
    );
    heart.velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 0.01,
      0.03 + Math.random() * 0.02,
      (Math.random() - 0.5) * 0.01
    );
    hearts.push(heart);
    scene.add(heart);
  }
}

const spinState = { active: false, startTime: 0, baseRotY: 0, duration: 1100 };

function startSpin() {
  if (!moominRoot || spinState.active) return;
  spinState.active    = true;
  spinState.startTime = performance.now();
  spinState.baseRotY  = moominRoot.rotation.y;
}

function updateSpin(now) {
  if (!spinState.active || !moominRoot) return;
  const t = (now - spinState.startTime) / spinState.duration;
  if (t >= 1) {

    moominRoot.rotation.y = spinState.baseRotY;
    spinState.active = false;
    return;
  }

  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  moominRoot.rotation.y = spinState.baseRotY + eased * Math.PI * 2;
}

const foods = [];

function makeApple() {
  const g = new THREE.SphereGeometry(0.18, 16, 12);
  const m = new THREE.MeshStandardMaterial({
    color: 0xd62828, roughness: 0.4, transparent: true, opacity: 0,
  });
  return new THREE.Mesh(g, m);
}
function makeBanana() {

  const g = new THREE.SphereGeometry(0.12, 16, 12);
  const m = new THREE.MeshStandardMaterial({
    color: 0xffd23f, roughness: 0.5, transparent: true, opacity: 0,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.scale.set(1, 0.55, 2.2);
  mesh.rotation.z = Math.PI / 5;
  return mesh;
}

function spawnFoods() {
  if (!moominRoot) return;
  const origin = moominRoot.position.clone();
  origin.y += 2.1;
  const total = 8;
  for (let i = 0; i < total; i++) {
    const isApple = i % 2 === 0;
    const food = isApple ? makeApple() : makeBanana();
    food.position.set(
      origin.x + (Math.random() - 0.5) * 0.7,
      origin.y + Math.random() * 0.2,
      origin.z + (Math.random() - 0.5) * 0.7,
    );
    food.userData = {
      birth: performance.now(),
      life: 1400 + Math.random() * 400,
      vy: 0.012 + Math.random() * 0.01,
      vx: (Math.random() - 0.5) * 0.006,
      vz: (Math.random() - 0.5) * 0.006,
      spin: (Math.random() - 0.5) * 0.08,
    };
    foods.push(food);
    scene.add(food);
  }
}

function updateFoods(now) {
  for (let i = foods.length - 1; i >= 0; i--) {
    const f = foods[i];
    const age = now - f.userData.birth;
    const t = age / f.userData.life;
    if (t >= 1) {
      scene.remove(f);
      f.geometry.dispose();
      f.material.dispose();
      foods.splice(i, 1);
      continue;
    }
    f.position.x += f.userData.vx;
    f.position.y += f.userData.vy;
    f.position.z += f.userData.vz;
    f.rotation.y += f.userData.spin;

    f.material.opacity = t < 0.2 ? t / 0.2 : (1 - (t - 0.2) / 0.8);
  }
}

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();

  if (moominRoot && !spinState.active) {
    moominRoot.position.y += Math.sin(Date.now() * 0.003) * 0.002;
  }

  updateSpin(now);
  updateFoods(now);

  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    h.position.add(h.velocity);
    h.material.opacity -= 0.02;
    if (h.material.opacity <= 0) {
      scene.remove(h);
      hearts.splice(i, 1);
    }
  }

  focusCameraOnMoomin();
  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

(async () => {
  try {
    const pet = await API.getPet();
    renderStats(pet);
  } catch {
    toast(NETWORK_ERROR_MSG);
  }
})();

setInterval(async () => {
  try {
    const pet = await API.getPet();
    renderStats(pet);
  } catch {  }
}, 15000);
