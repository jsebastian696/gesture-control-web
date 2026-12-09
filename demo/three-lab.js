// Full-screen 3D lab driven by gesture-control-web. Loaded on demand by the demo.
// Hand: 🤏 drag = rotate · 🙌 two-hand pinch = zoom · ✊ fist = move · 👋 palm sideways = next model
//       ✌️ reset · 👍 auto-rotate · 🤘 colours · 👎 exit. Mouse: drag, wheel, right-drag.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Sensitivity (radians per pixel of hand / mouse movement, and radians per second of auto-spin).
const ROTATE_HAND = 0.0035;
const ROTATE_MOUSE = 0.005;
const AUTO_SPIN = 0.18;

const TEXT = {
  en: {
    title: '3D lab', models: ['Chess knight', 'Quantum knot', 'Glass crystal'], close: 'Exit',
    legend: ['🤏 rotate', '🙌 zoom', '✊ move', '👋 next model', '✌️ reset', '👍 auto-spin', '🤘 colours', '👎 exit'],
    mouse: 'mouse: drag · wheel · right-drag',
  },
  es: {
    title: 'Laboratorio 3D', models: ['Caballo de ajedrez', 'Nudo cuántico', 'Cristal'], close: 'Salir',
    legend: ['🤏 girar', '🙌 zoom', '✊ mover', '👋 otro modelo', '✌️ reiniciar', '👍 auto-giro', '🤘 colores', '👎 salir'],
    mouse: 'mouse: arrastrar · rueda · clic derecho',
  },
};

const CSS = `
.lab{position:fixed;inset:0;z-index:2147482000;background:#05070b;color:#e8ebf0;font-family:"Space Grotesk",system-ui,sans-serif;animation:labIn .35s ease-out}
@keyframes labIn{from{transform:scale(1.03)}}
.lab canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}
.lab .bar{position:absolute;left:20px;top:18px;display:flex;align-items:center;gap:12px;pointer-events:none}
.lab .bar b{font-size:22px}
.lab .bar span{font:600 12px "JetBrains Mono",monospace;background:#c6f432;color:#0a0c10;padding:4px 9px;border-radius:6px}
.lab .x{position:absolute;right:18px;top:16px;font:700 15px "Space Grotesk",sans-serif;padding:10px 16px;border-radius:10px;border:1px solid #2a3140;background:rgba(17,21,28,.8);color:#e8ebf0;cursor:pointer}
.lab .nav{position:absolute;top:50%;transform:translateY(-50%);width:54px;height:54px;border-radius:50%;border:1px solid #2a3140;background:rgba(17,21,28,.7);color:#e8ebf0;font-size:22px;cursor:pointer}
.lab .prev{left:18px}.lab .next{right:18px}
.lab .legend{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:min(980px,calc(100vw - 340px));pointer-events:none}
.lab .legend i{font:600 12px "JetBrains Mono",monospace;font-style:normal;background:rgba(17,21,28,.82);border:1px solid #2a3140;padding:6px 10px;border-radius:999px;white-space:nowrap}
.lab .mouse{position:absolute;left:20px;bottom:22px;font:400 11px "JetBrains Mono",monospace;color:#8a93a3}
.lab .name{position:absolute;left:50%;top:70px;transform:translateX(-50%);font:700 16px "JetBrains Mono",monospace;color:#c6f432;letter-spacing:.04em;pointer-events:none;transition:opacity .3s}
@media (max-width:900px){.lab .legend{max-width:calc(100vw - 40px);bottom:70px}}
`;

function addStars(scene) {
  const n = 1800;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = 35 + Math.random() * 45;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.85 }));
  scene.add(stars);
  return stars;
}

function knotModel() {
  const group = new THREE.Group();
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1, 0.32, 320, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x3fb8d8, metalness: 0.9, roughness: 0.22, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 900], clearcoat: 0.6, clearcoatRoughness: 0.15 }),
  );
  const halo = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1, 0.34, 160, 12),
    new THREE.MeshBasicMaterial({ color: 0xc6f432, wireframe: true, transparent: true, opacity: 0.08 }),
  );
  group.add(knot, halo);
  group.userData.tint = knot.material;
  return group;
}

function knightModel() {
  const group = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: 0x15181f, metalness: 0.25, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.6, sheenColor: new THREE.Color(0x3a4a5a) });

  // Turned base (lathe profile: radius, height)
  const profile = [
    [0, -0.95], [0.95, -0.95], [0.99, -0.88], [0.93, -0.8], [0.86, -0.74], [0.9, -0.64], [0.74, -0.54],
    [0.64, -0.38], [0.6, -0.22], [0.68, -0.14], [0.66, -0.06], [0.58, 0], [0, 0],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const base = new THREE.Mesh(new THREE.LatheGeometry(profile, 128), body);

  // Head: a horse profile (snout to the left), extruded with rounded edges
  const v = (x, y) => new THREE.Vector2(x, y);
  const shape = new THREE.Shape();
  shape.moveTo(-0.52, 0.02);
  shape.lineTo(0.56, 0.02);
  shape.splineThru([v(0.66, 0.5), v(0.6, 1.05), v(0.46, 1.5), v(0.32, 1.82)]);
  shape.lineTo(0.24, 2.1); // ear
  shape.lineTo(0.08, 1.84);
  shape.splineThru([v(-0.2, 1.74), v(-0.5, 1.52), v(-0.7, 1.24)]);
  shape.lineTo(-0.74, 1.08);
  shape.splineThru([v(-0.62, 0.97), v(-0.44, 0.97)]); // mouth
  shape.splineThru([v(-0.28, 0.9), v(-0.13, 0.74), v(-0.2, 0.52), v(-0.4, 0.3), v(-0.52, 0.02)]); // throat and chest
  const headGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.44, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 8, curveSegments: 64,
  });
  headGeo.translate(0, 0, -0.22);
  const head = new THREE.Mesh(headGeo, body);

  // Mane: a row of small ridges along the back of the neck
  const mane = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const tt = i / 6;
    const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.22, 6, 12), body);
    ridge.position.set(0.6 - tt * 0.3 + Math.sin(tt * 3) * 0.05, 0.45 + tt * 1.3, 0);
    ridge.rotation.z = -0.5 - tt * 0.5;
    mane.add(ridge);
  }

  // Glowing eyes and a lime ring around the foot
  const glow = new THREE.MeshStandardMaterial({ color: 0x0a0c10, emissive: 0xc6f432, emissiveIntensity: 1.6 });
  const eyeGeo = new THREE.SphereGeometry(0.055, 20, 16);
  const eyeL = new THREE.Mesh(eyeGeo, glow);
  const eyeR = new THREE.Mesh(eyeGeo, glow);
  eyeL.position.set(-0.24, 1.5, 0.33);
  eyeR.position.set(-0.24, 1.5, -0.33);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.97, 0.025, 16, 160), glow);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.9;

  const piece = new THREE.Group();
  piece.add(base, head, mane, eyeL, eyeR, rim);
  piece.position.y = -0.55;
  piece.scale.setScalar(0.95);
  group.add(piece);
  group.userData.tint = glow;
  return group;
}

function crystalModel() {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.25, 0),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transmission: 1, thickness: 1.6, ior: 1.6, flatShading: true, iridescence: 0.4 }),
  );
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 2), new THREE.MeshStandardMaterial({ color: 0x0a0c10, emissive: 0xc6f432, emissiveIntensity: 1.25 }));
  const shards = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), new THREE.MeshStandardMaterial({ color: 0x0a0c10, emissive: 0x2dc8ff, emissiveIntensity: 1.3 }));
    const a = (i / 9) * Math.PI * 2;
    s.position.set(Math.cos(a) * 2, Math.sin(a * 2) * 0.35, Math.sin(a) * 2);
    shards.add(s);
  }
  group.add(shell, core, shards);
  group.userData.spin = (dt, t) => {
    shards.rotation.y += dt * 0.3;
    core.scale.setScalar(1 + Math.sin(t * 3) * 0.08);
  };
  group.userData.tint = core.material;
  return group;
}

/**
 * Opens the lab. Returns a function that closes it.
 * @param {{ lang?: 'en'|'es', onClose?: () => void }} opts
 */
export function openLab(opts = {}) {
  const t = TEXT[opts.lang] || TEXT.en;
  const root = document.createElement('div');
  root.className = 'lab';
  root.innerHTML = `<style>${CSS}</style><canvas></canvas>
    <div class="bar"><b>${t.title}</b><span>gesture-control-web</span></div>
    <div class="name"></div>
    <button class="x" type="button">✕ ${t.close}</button>
    <button class="nav prev" type="button" aria-label="previous">‹</button>
    <button class="nav next" type="button" aria-label="next">›</button>
    <div class="legend">${t.legend.map((l) => `<i>${l}</i>`).join('')}</div>
    <div class="mouse">${t.mouse}</div>`;
  document.body.append(root);
  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';
  const canvas = root.querySelector('canvas');
  const nameEl = root.querySelector('.name');

  // ---- Renderer, scene, camera, post-processing ----
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070b);
  scene.fog = new THREE.Fog(0x05070b, 30, 90);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  camera.position.set(0, 0.4, 7);
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(4, 6, 5);
  scene.add(key);
  const handLight = new THREE.PointLight(0xc6f432, 6, 14, 1.8);
  handLight.position.set(0, 1, 3);
  scene.add(handLight);
  const stars = addStars(scene);
  const floor = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.74, 96), new THREE.MeshBasicMaterial({ color: 0xc6f432, transparent: true, opacity: 0.2, side: THREE.DoubleSide }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.1;
  scene.add(floor);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.4, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---- Models ----
  const builders = [knightModel, knotModel, crystalModel];
  const holder = new THREE.Group();
  scene.add(holder);
  let index = 0;
  let model = null;
  let swap = 0; // 0..1 transition progress
  function showModel(i) {
    index = (i + builders.length) % builders.length;
    if (model) {
      holder.remove(model);
      model.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
    }
    model = builders[index]();
    holder.add(model);
    swap = 0;
    nameEl.textContent = `${index + 1}/3 · ${t.models[index]}`;
  }
  showModel(0);

  // ---- Interaction state (targets are eased towards) ----
  const target = { rx: 0.12, ry: 0.5, scale: 1, x: 0, y: 0 };
  const cur = { ...target };
  let auto = true;
  let hue = 0;
  function reset() {
    Object.assign(target, { rx: 0.12, ry: 0.5, scale: 1, x: 0, y: 0 });
  }
  const clampScale = (s) => Math.min(3.2, Math.max(0.35, s));

  // Hand: listen to the library's actions while the lab is open.
  let dragFrom = null;
  let zoomBase = 1;
  const onGesture = (e) => {
    const a = e.detail;
    switch (a.type) {
      case 'move':
        handLight.position.set((a.x / innerWidth - 0.5) * 8, -(a.y / innerHeight - 0.5) * 5, 3);
        break;
      case 'drag-start':
        dragFrom = { x: a.x, y: a.y };
        auto = false;
        break;
      case 'drag-move':
        if (dragFrom) {
          target.ry += (a.x - dragFrom.x) * ROTATE_HAND;
          target.rx += (a.y - dragFrom.y) * ROTATE_HAND;
          dragFrom = { x: a.x, y: a.y };
        }
        break;
      case 'drag-end':
        dragFrom = null;
        break;
      case 'zoom-start':
        zoomBase = target.scale;
        break;
      case 'zoom':
        target.scale = clampScale(zoomBase * a.scale);
        break;
      case 'scroll':
        // The fist "grab": dx/dy are positive when the hand moves left/up.
        target.x = Math.max(-3, Math.min(3, target.x - a.dx * 0.006));
        target.y = Math.max(-2, Math.min(2, target.y + a.dy * 0.006));
        break;
      case 'gesture':
        if (a.name === 'swipe-left') showModel(index + 1);
        else if (a.name === 'swipe-right') showModel(index - 1);
        else if (a.name === 'peace') reset();
        else if (a.name === 'thumbs-up') auto = !auto;
        else if (a.name === 'rock') hue = (hue + 0.17) % 1;
        else if (a.name === 'thumbs-down') close();
        break;
      default:
        break;
    }
  };
  window.addEventListener('gesture-control', onGesture);

  // Mouse / touch (only real input: the hand's synthetic events are handled above).
  let mouse = null;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted) return;
    mouse = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey };
    auto = false;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!e.isTrusted || !mouse) return;
    const dx = e.clientX - mouse.x;
    const dy = e.clientY - mouse.y;
    if (mouse.pan) {
      target.x = Math.max(-3, Math.min(3, target.x + dx * 0.006));
      target.y = Math.max(-2, Math.min(2, target.y - dy * 0.006));
    } else {
      target.ry += dx * ROTATE_MOUSE;
      target.rx += dy * ROTATE_MOUSE;
    }
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  canvas.addEventListener('pointerup', () => (mouse = null));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    target.scale = clampScale(target.scale * (e.deltaY < 0 ? 1.1 : 0.9));
  }, { passive: false });
  root.querySelector('.x').addEventListener('click', () => close());
  root.querySelector('.prev').addEventListener('click', () => showModel(index - 1));
  root.querySelector('.next').addEventListener('click', () => showModel(index + 1));
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') showModel(index + 1);
    if (e.key === 'ArrowLeft') showModel(index - 1);
  };
  document.addEventListener('keydown', onKey);

  // ---- Size and loop ----
  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let raf = 0;
  let closed = false;
  function frame() {
    if (closed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    if (auto) target.ry += dt * AUTO_SPIN;
    const k = 1 - Math.pow(0.0015, dt); // smooth easing, frame-rate independent
    for (const key of Object.keys(cur)) cur[key] += (target[key] - cur[key]) * k;
    swap = Math.min(1, swap + dt * 2.4);
    const pop = 1 - Math.pow(1 - swap, 3);
    holder.rotation.set(cur.rx, cur.ry + (1 - pop) * 0.9, 0);
    holder.position.set(cur.x, cur.y + Math.sin(time * 1.2) * 0.06, 0);
    holder.scale.setScalar(cur.scale * (0.25 + 0.75 * pop));
    model.userData.spin?.(dt, time);
    const tint = model.userData.tint;
    if (tint && hue) (tint.emissive && tint.emissiveIntensity >= 1 ? tint.emissive : tint.color).setHSL((0.22 + hue) % 1, 0.85, 0.55);
    stars.rotation.y += dt * 0.005;
    floor.material.opacity = 0.14 + Math.sin(time * 2) * 0.06;
    composer.render();
  }
  frame();

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('gesture-control', onGesture);
    window.removeEventListener('resize', resize);
    document.removeEventListener('keydown', onKey);
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose?.();
    });
    pmrem.dispose();
    composer.dispose?.();
    renderer.dispose();
    root.remove();
    document.documentElement.style.overflow = prevOverflow;
    opts.onClose?.();
  }
  return close;
}
