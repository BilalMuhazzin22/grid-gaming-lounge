/* GRID hero controller: the Blender-made model (assets/3d/controller.glb) floating over
   the pixel GRID word. It drops in when the start lights go out, bobs gently, tilts
   toward the pointer and turns a little as the hero scrolls away.
   If WebGL or the module CDN is unavailable, the rendered PNG stays in place. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const DRACO_PATH = "https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/libs/draco/gltf/";

const host = document.querySelector("[data-hero-3d]");
const hero = document.querySelector(".hero");
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) {
    return false;
  }
}

if (host && hero && webglOK()) start();
else if (host) host.classList.add("no-3d");

function start() {
  const canvas = host.querySelector("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-2.5, 3.5, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(2, 1.5, -3);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  const rig = new THREE.Group(); // float + entrance
  const tilt = new THREE.Group(); // pointer + scroll
  rig.add(tilt);
  scene.add(rig);

  let model = null;
  let lightMats = [];
  const glowDots = [];
  let fitDist = 6;

  // light-bar colour: data-light on the hero element (GRID red by default; "#2f5bff" is PS5 blue)
  const lightColor = new THREE.Color(host.dataset.light || "#ff2a14");
  const draco = new DRACOLoader().setDecoderPath(DRACO_PATH);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  loader.load(host.dataset.model, (gltf) => {
    model = gltf.scene;
    // centre the model on its bounding box
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    model.position.sub(centre);
    tilt.add(model);
    model.updateMatrixWorld(true);
    const bars = [];
    // The finish: glossy, clear-coated plastics so the room reflections read as soft highlights.
    const finishes = {
      white: { roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.16, envMapIntensity: 1.1 },
      black: { roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.7 },
      button: { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.75 },
      rubber: { roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.3, envMapIntensity: 0.65 },
    };
    const kindOf = (n) => (/shell|touchpad/i.test(n) ? "white" : /button|gloss/i.test(n) ? "button"
      : /stick/i.test(n) ? "rubber" : /core|trigger|grille/i.test(n) ? "black" : null);
    const cache = {};
    model.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const m = o.material;
      if (m.emissive && m.emissive.getHex() !== 0) { bars.push(o); return; }
      const kind = kindOf(m.name || "");
      if (!kind) return;
      cache[m.name] = cache[m.name] || new THREE.MeshPhysicalMaterial({ name: m.name, color: m.color, metalness: 0, ...finishes[kind] });
      o.material = cache[m.name];
    });

    // A small glow: soft dots hugging each light bar, and a faint tint on the touchpad edge
    const glowTex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d");
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, "rgba(255,255,255,.9)");
      grd.addColorStop(0.4, "rgba(255,255,255,.35)");
      grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    for (const o of bars) {
      // the light-bar strips: pure colour, not washed out by tone mapping
      o.material.color.copy(lightColor);
      o.material.emissive.copy(lightColor);
      o.material.toneMapped = false;
      if (!lightMats.includes(o.material)) lightMats.push(o.material);
      // points along the bar (its own vertices at a few heights), in model space
      const pos = o.geometry.attributes.position;
      const pts = [];
      for (let i = 0; i < pos.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
      pts.sort((a, b) => a.y - b.y);
      for (const f of [0.12, 0.38, 0.64, 0.9]) {
        const p = model.worldToLocal(pts[Math.floor(f * (pts.length - 1))].clone());
        const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: lightColor, transparent: true, opacity: 0.3, depthWrite: false, depthTest: false, toneMapped: false }));
        dot.scale.set(0.11, 0.11, 1);
        dot.position.copy(p).add(new THREE.Vector3(0, 0, 0.02));
        dot.renderOrder = 5;
        model.add(dot);
        glowDots.push(dot);
      }
      // faint coloured light on the touchpad edge
      const mid = model.worldToLocal(pts[Math.floor(pts.length / 2)].clone());
      const tint = new THREE.PointLight(lightColor, 0.07, 0.35, 2);
      tint.position.copy(mid).add(new THREE.Vector3(0, 0, 0.05));
      model.add(tint);
    }
    modelSize = size;
    resize();
    host.classList.add("is-3d");
    t0 = performance.now();
    kick();
  }, undefined, () => host.classList.add("no-3d"));

  // ------------------------------------------------------------ sizing
  // The canvas is 120% of the host box so the model can tilt without clipping;
  // the camera frames the model to fill the host box itself.
  let modelSize = null;
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    if (modelSize) {
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      const fitW = (modelSize.x * 0.6) / tan / camera.aspect;
      const fitH = (modelSize.y * 0.6) / tan;
      fitDist = Math.max(fitW, fitH);
    }
    camera.position.set(0, fitDist * 0.06, fitDist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    kick();
  }
  new ResizeObserver(resize).observe(canvas);

  // ------------------------------------------------------------ input
  let px = 0, py = 0, tx = 0, ty = 0;
  if (!reduced) {
    hero.addEventListener("pointermove", (e) => {
      const r = host.getBoundingClientRect();
      px = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2)));
      py = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2)));
      kick();
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { px = 0; py = 0; kick(); });
  }

  // ------------------------------------------------------------ loop (runs only while visible)
  let visible = true, raf = 0, t0 = performance.now(), entered = reduced;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(host);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
  window.addEventListener("scroll", kick, { passive: true });

  function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  const ease = (x) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
  let startAt = null;

  function frame(now) {
    raf = 0;
    if (!model) return;
    const ready = root.classList.contains("is-ready");
    if (ready && startAt === null) startAt = now;

    // entrance: drop in and settle once the start lights go out
    const e = reduced ? 1 : startAt === null ? 0 : ease((now - startAt) / 1300);
    const t = (now - t0) / 1000;
    const bob = reduced ? 0 : Math.sin(t * 1.6) * 0.035;
    rig.position.y = (1 - e) * 0.9 + bob;
    rig.rotation.z = (1 - e) * -0.5 + (reduced ? 0 : Math.sin(t * 0.8) * 0.02);
    const s = 0.82 + 0.18 * e;
    rig.scale.setScalar(s);
    host.style.setProperty("--shadow", String(e * (1 - bob * 4)));

    // pointer tilt, eased
    tx += (px - tx) * 0.06;
    ty += (py - ty) * 0.06;
    const heroRect = hero.getBoundingClientRect();
    const scrolled = Math.min(Math.max(-heroRect.top / heroRect.height, 0), 1);
    // resting pose: face tipped up towards the viewer, grips coming forward
    tilt.rotation.y = tx * 0.45 + (reduced ? 0 : Math.sin(t * 0.5) * 0.06);
    tilt.rotation.x = -0.34 + ty * 0.14 + scrolled * 0.8;

    // light bars breathe, their small glow with them
    const glow = reduced ? 1 : 0.85 + Math.sin(t * 2.2) * 0.25;
    for (const m of lightMats) m.emissiveIntensity = glow;
    for (const d of glowDots) d.material.opacity = 0.3 * glow;

    renderer.render(scene, camera);
    const moving = !reduced || Math.abs(px - tx) > 0.001 || Math.abs(py - ty) > 0.001;
    if (visible && !document.hidden && moving) raf = requestAnimationFrame(frame);
  }
  resize();
}
