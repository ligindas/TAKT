import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  PMREMGenerator,
  MathUtils,
} from "./engine/three.module.js";
import { makeProduct } from "./optics-model.js";

const keyframes = [
  { yaw: 0.43, lift: 0.295, distance: 6.24, focus: [0, -0.08, -0.57] },
  { yaw: 1.12, lift: 0.35, distance: 6.75, focus: [0.18, -0.045, -1.04] },
  { yaw: 0.58, lift: 0.18, distance: 1.96, focus: [1.69, 0.325, 0.235] },
];

function lightMap() {
  const panel = document.createElement("canvas");
  panel.width = 512;
  panel.height = 256;
  const c = panel.getContext("2d");
  const sky = c.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, "#ecf5ff");
  sky.addColorStop(0.31, "#b7d2df");
  sky.addColorStop(0.5, "#5b7567");
  sky.addColorStop(0.7, "#777e61");
  sky.addColorStop(1, "#e7e6d9");
  c.fillStyle = sky;
  c.fillRect(0, 0, 512, 256);
  for (const [x, y, w, h, tone] of [
    [44, 39, 90, 81, "#ffffff"],
    [137, 39, 71, 81, "#f0f9ff"],
    [285, 64, 69, 60, "#d4eefe"],
    [380, 112, 81, 12, "#d2e8de"],
    [12, 103, 23, 24, "#aacfad"],
    [218, 158, 121, 68, "#494e37"],
  ]) {
    c.fillStyle = tone;
    c.fillRect(x, y, w, h);
  }
  const tex = new CanvasTexture(panel);
  tex.mapping = EquirectangularReflectionMapping;
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function tabletop(scene) {
  const base = new Mesh(
    new PlaneGeometry(180, 180),
    new MeshStandardMaterial({ color: 0xe9eeeb, roughness: 0.83 }),
  );
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.61;
  base.receiveShadow = true;
  scene.add(base);
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  const shade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  shade.addColorStop(0, "rgba(16,30,26,.36)");
  shade.addColorStop(0.44, "rgba(16,30,26,.19)");
  shade.addColorStop(0.84, "rgba(16,30,26,.034)");
  shade.addColorStop(1, "rgba(16,30,26,0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(c);
  const material = new MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    opacity: 0.73,
  });
  for (const [x, z, width, depth] of [
    [0.06, -0.66, 5.25, 2.85],
    [-1.11, 0.2, 1.85, 0.56],
    [1.11, 0.2, 1.85, 0.56],
    [-1.99, -2.36, 0.74, 1.01],
    [1.99, -2.36, 0.74, 1.01],
  ]) {
    const ground = new Mesh(new PlaneGeometry(width, depth), material);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(x, -0.605, z);
    scene.add(ground);
  }
  return map;
}

export function mountOptics(
  canvas,
  context,
  field,
  fast,
  onDraw,
  onLoss,
  onSlow,
) {
  const extension = context.getExtension("WEBGL_debug_renderer_info");
  const adapter = extension
    ? context.getParameter(extension.UNMASKED_RENDERER_WEBGL)
    : "";
  const software = /swiftshader|llvmpipe|softpipe|software/i.test(adapter);
  const light = fast || software;
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.transmissionResolutionScale = 0.65;

  const scene = new Scene();
  scene.background = new Color(0xf2f5f5);
  const env = lightMap();
  const prefilter = new PMREMGenerator(renderer);
  const indirect = prefilter.fromEquirectangular(env);
  scene.environment = indirect.texture;
  env.dispose();
  prefilter.dispose();
  const camera = new PerspectiveCamera(35, 1, 0.05, 110);
  const ambient = new HemisphereLight(0xe8f5ff, 0xb7c298, 2.15);
  scene.add(ambient);
  for (const [color, intensity, position] of [
    [0xf8ffff, 3.8, [-4, 7, 3]],
    [0xf8f8e2, 1.65, [3, 3, -4]],
    [0xe1f8ed, 0.85, [4, 1, 1]],
  ]) {
    const light = new DirectionalLight(color, intensity);
    light.position.set(...position);
    scene.add(light);
  }
  const shadow = tabletop(scene);
  const piece = makeProduct(light);
  scene.add(piece);
  const focus = new Vector3();
  const mean = { phase: 0, turn: 0, zoom: 1 };
  let goal = { ...mean };
  let raf = 0,
    visible = true,
    dead = false,
    ready = false,
    last = 0;
  let geometry = 0,
    vertices = 0;
  const target = new Vector3();
  // Known software renderers only. Sample one small window of real motion
  // (not startup shader compilation, idle, or hidden frames).
  let watchMotion = software && typeof onSlow === "function";
  let lastMotion = null,
    measured = 0,
    slow = 0;

  function useFrame(time) {
    raf = 0;
    if (dead || !visible || document.hidden) return;
    const blend = Math.min(
      1,
      1 - Math.exp(-Math.min(time - last || 16, 50) * 0.017),
    );
    last = time;
    let pending = false;
    for (const channel of ["phase", "turn", "zoom"]) {
      const error = goal[channel] - mean[channel];
      if (Math.abs(error) < 0.0008) mean[channel] = goal[channel];
      else {
        mean[channel] += error * blend;
        pending = true;
      }
    }
    const index = Math.min(1, Math.floor(mean.phase));
    const a = keyframes[index],
      b = keyframes[index + 1],
      t = MathUtils.smoothstep(mean.phase - index, 0, 1);
    const yaw = MathUtils.lerp(a.yaw, b.yaw, t) + mean.turn;
    const lift = MathUtils.lerp(a.lift, b.lift, t);
    const fit = Math.max(1, 1.56 / camera.aspect);
    const distance =
      (MathUtils.lerp(a.distance, b.distance, t) / mean.zoom) *
      (1 + (fit - 1) * 0.84);
    focus.set(...a.focus).lerp(target.set(...b.focus), t);
    camera.position.set(
      focus.x + distance * Math.cos(lift) * Math.sin(yaw),
      focus.y + distance * Math.sin(lift),
      focus.z + distance * Math.cos(lift) * Math.cos(yaw),
    );
    camera.lookAt(focus);
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      scene.traverse((n) => {
        if (n.geometry) {
          geometry++;
          vertices += n.geometry.attributes.position.count;
        }
      });
      onDraw({
        meshes: geometry,
        vertices,
        triangles: renderer.info.render.triangles,
        tier: software ? "software" : light ? "light" : "full",
      });
    }
    if (watchMotion && pending) {
      if (lastMotion !== null) {
        measured++;
        if (time - lastMotion > 67) slow++;
        if (measured === 9) {
          watchMotion = false;
          if (slow >= 6) {
            onSlow();
            return;
          }
        }
      }
      lastMotion = time;
    } else {
      lastMotion = null;
    }
    if (pending) start();
  }

  function start() {
    if (!raf && !dead && visible && !document.hidden)
      raf = requestAnimationFrame(useFrame);
  }
  function size() {
    const w = field.clientWidth,
      h = field.clientHeight;
    if (!w || !h) return;
    const limit = software ? 398 : fast ? 920 : 1540;
    const areaLimit = software ? 90_000 : fast ? 460_000 : 1_200_000;
    renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        fast ? 1.15 : 1.55,
        limit / w,
        Math.sqrt(areaLimit / (w * h)),
      ),
    );
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    start();
  }
  function dispose() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    canvas.removeEventListener("webglcontextlost", lost);
    document.removeEventListener("visibilitychange", onVisibility);
    listener.disconnect();
    const seen = new Set();
    function release(resource) {
      if (resource && !seen.has(resource)) {
        seen.add(resource);
        resource.dispose();
      }
    }
    scene.traverse((item) => {
      if (item.isMesh) {
        release(item.geometry);
        for (const m of [item.material].flat()) {
          release(m?.map);
          release(m);
        }
      }
    });
    release(shadow);
    indirect.dispose();
    renderer.dispose();
  }
  function lost(event) {
    event.preventDefault();
    dispose();
    onLoss();
  }
  const listener = new ResizeObserver(size);
  listener.observe(field);
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", onVisibility);
  function onVisibility() {
    if (document.hidden) pause();
    else start();
  }
  function pause() {
    lastMotion = null;
    cancelAnimationFrame(raf);
    raf = 0;
  }
  size();
  return {
    pose(next, immediate) {
      goal = { ...next };
      if (immediate) Object.assign(mean, next);
      start();
    },
    visibility(shown) {
      visible = shown;
      if (shown) start();
      else pause();
    },
    dispose,
  };
}
