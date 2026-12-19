import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  EquirectangularReflectionMapping,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  WebGLRenderer,
  PMREMGenerator,
  Vector3,
} from "./engine/three.module.js";
import { makeProduct } from "./optics-model.js";
import { cameraOnTrack, clamp } from "./flight-path.js?v=6";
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

const glassVS = `
varying vec3 vNormal;
varying vec3 vEye;
void main(){
  vNormal=normalMatrix*normal;
  vec4 point=modelViewMatrix*vec4(position,1.0);
  vEye=-point.xyz;
  gl_Position=projectionMatrix*point;
}`;
const glassFS = `
uniform sampler2D lookThrough;
uniform vec2 resolution;
uniform float imageAspect;
uniform float reveal;
uniform float ready;
varying vec3 vNormal;
varying vec3 vEye;
void main(){
 vec3 n=normalize(vNormal);
 float dir=gl_FrontFacing?1.:-1.;
 float facing=clamp(dot(n*dir,normalize(vEye)),0.,1.);
 float rim=pow(1.-facing,2.4);
 vec2 p=gl_FragCoord.xy/max(resolution,vec2(1.));
 float a=resolution.x/max(1.,resolution.y);
 vec2 fill=vec2(min(1.,a/imageAspect),min(1.,imageAspect/a));
 vec2 uv=.5+(p-.5)*fill;
 vec3 photo=texture2D(lookThrough,uv).rgb;
 vec3 room=mix(vec3(.16,.29,.26),vec3(.69,.80,.73),smoothstep(-.22,.55,n.y+.16*n.x));
 float stripe=exp(-pow((n.y+.37*n.x-.26)*7.0,2.));
 vec3 optical=mix(room,photo*vec3(.78,.93,.87),ready*.32);
 optical+=rim*vec3(.24,.34,.31)
   +stripe*(.07+.19*(1.-facing));
 gl_FragColor=vec4(mix(optical,photo,reveal*ready),1.0);
 #include <colorspace_fragment>
}
`;

export function mountFlight(
  canvas,
  context,
  element,
  onRender,
  onStop,
  { raster = false } = {},
) {
  const ext = context.getExtension("WEBGL_debug_renderer_info");
  const adapter = ext ? context.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "";
  const software = /swiftshader|llvmpipe|softpipe|software/i.test(adapter);
  const small = matchMedia("(max-width:760px)");
  const renderer = new WebGLRenderer({ canvas, context });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene();
  scene.background = new Color(0xf2f5f5);
  const prefilter = new PMREMGenerator(renderer);
  const panel = lightMap();
  const env = prefilter.fromEquirectangular(panel);
  scene.environment = env.texture;
  prefilter.dispose();
  panel.dispose();
  const camera = new PerspectiveCamera(37, 1, 0.021, 110);
  const ambient = new HemisphereLight(0xe8f5ff, 0xb7c298, 2.1);
  scene.add(ambient);
  const key = new DirectionalLight(0xf8ffff, 3.8);
  key.position.set(-4, 7, 3);
  scene.add(key);
  const back = new DirectionalLight(0xf8f8e2, 1.65);
  back.position.set(3, 3, -4);
  scene.add(back);
  const edge = new DirectionalLight(0xe1f8ed, 0.85);
  edge.position.set(4, 1, 1);
  scene.add(edge);
  const shade = tabletop(scene);
  const glasses = makeProduct(true);
  scene.add(glasses);
  const rightLens = glasses.children[0].children[1];
  const standard = rightLens.material;
  const uniforms = {
    lookThrough: { value: null },
    imageAspect: { value: 1.6 },
    resolution: { value: new Vector2(1, 1) },
    reveal: { value: 0 },
    ready: { value: 0 },
  };
  const aperture = new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    toneMapped: false,
    vertexShader: glassVS,
    fragmentShader: glassFS,
  });
  const imageLoader = new TextureLoader();
  let dead = false,
    texture = null,
    ticket = 0;
  let p = 0,
    prev = 0,
    raf = 0,
    target = 0,
    paint = true,
    visible = true;
  let width = 1,
    height = 1,
    dpi = 1,
    world = false,
    manual = null,
    samples = 0;
  let quality = 1,
    longFrames = 0;
  const look = new Vector3();
  const coordinate = new Vector3();
  let sharp = false;
  function size(high=false) {
    sharp = high === true;
    const w = element.clientWidth,
      h = element.clientHeight;
    if (!w || !h || dead) return;
    width = w;
    height = h;
    const cap = sharp ? (small.matches ? 1550000 : 2950000) : software ? 290000 : small.matches ? 565000 : 1420000;
    dpi = raster
      ? 1
      : Math.min(
          devicePixelRatio || 1,
          sharp ? 2.2 : small.matches ? 1.36 : 1.55,
          Math.sqrt(cap / (w * h)),
        ) * (sharp ? 1 : quality);
    renderer.setPixelRatio(dpi);
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(uniforms.resolution.value);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    paint = true;
    wake();
  }
  function landscape(url) {
    const id = ++ticket;
    imageLoader.load(
      url,
      (value) => {
        if (dead || ticket !== id) {
          value.dispose();
          return;
        }
        value.colorSpace = SRGBColorSpace;
        texture?.dispose();
        texture = value;
        uniforms.lookThrough.value = value;
        uniforms.imageAspect.value = value.image.width / value.image.height;
        uniforms.ready.value = 1;
        paint = true;
        wake();
      },
      undefined,
      () => {},
    );
  }
  function useFrame(now) {
    raf = 0;
    if (dead || !visible || document.hidden) return;
    const dt = Math.min(48, prev ? now - prev : 17);
    const frameDelta = prev ? now - prev : 0;
    prev = now;
    const moving = Math.abs(p - target) > 0.0005;
    p = moving && Math.abs(p-target)<.7 ? p + (target - p) * (1 - Math.exp(-0.023 * dt)) : target;
    if(!raster && sharp === moving) size(!moving);
    if (!moving && !paint) {
      prev = 0;
      return;
    }
    paint = false;
    const pose = cameraOnTrack(p, width <= height);
    world = pose.world && !manual;
    if (world) {
      // At the cut the right optical surface is larger than the entire frame.
      // The DOM viewfinder uses exactly its same photo crop.
      onRender({ p, world, software, frameDelta, ready: !!texture });
    } else {
      if (manual) {
        const { yaw, zoom, center } = manual;
        const dist = (small.matches ? 8.4 : 6.25) / zoom;
        camera.position.set(
          center[0] + Math.sin(yaw) * dist,
          center[1] + dist * 0.21,
          center[2] + Math.cos(yaw) * dist,
        );
        look.set(...center);
      } else {
        camera.position.set(...pose.eye);
        look.set(...pose.look);
      }
      camera.lookAt(look);
      camera.fov = manual ? 37 : pose.fov;
      camera.updateProjectionMatrix();
      key.position.x = -4 + pose.settle * 4;
      rightLens.material = manual ? standard : aperture;
      uniforms.reveal.value = pose.reveal;
      try {
        renderer.render(scene, camera);
      } catch {
        onStop();
        return;
      }
      camera.updateMatrixWorld();
      const anchors = [
        [2.1, 0.19, -1.2],
        [1.75, 0.34, 0.17],
        [-1.45, 0.12, 0],
      ].map((pos) =>
        coordinate
          .set(...pos)
          .project(camera)
          .toArray(),
      );
      samples++;
      if (!raster && moving && frameDelta > 0) {
        longFrames =
          frameDelta > 34 ? longFrames + 1 : Math.max(0, longFrames - 1);
        if (longFrames >= 5 && quality > 0.7) {
          quality = Math.max(0.68, quality * 0.81);
          longFrames = 0;
          size();
        }
      }
      onRender({
        p,
        world,
        software,
        frameDelta,
        ready: !!texture,
        source: raster ? texture?.image.src : undefined,
        samples,
        anchors,
        eye: camera.position.toArray(),
        tris: renderer.info.render.triangles,
      });
    }
    if (moving) wake();
    else prev = 0;
  }
  function wake() {
    if (!raf && !dead && visible && !document.hidden)
      raf = requestAnimationFrame(useFrame);
  }
  function visibility(on) {
    visible = on;
    prev = 0;
    paint = true;
    if (on) wake();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  function documentVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      prev = 0;
    } else wake();
  }
  const watcher = new ResizeObserver(size);
  watcher.observe(element);
  document.addEventListener("visibilitychange", documentVisibility);
  const lost = (e) => {
    e.preventDefault();
    onStop();
  };
  canvas.addEventListener("webglcontextlost", lost);
  return {
    camera(pose, snap = false) {
      target = clamp(pose,0,6);
      if (snap) p = target;
      paint = true;
      wake();
    },
    landscape,
    visibility,
    manual(view) {
      manual = view;
      paint = true;
      prev = 0;
      wake();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      watcher.disconnect();
      document.removeEventListener("visibilitychange", documentVisibility);
      canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((n) => {
        n.geometry?.dispose();
        n.material?.dispose();
      });
      standard.dispose();
      aperture.dispose();
      texture?.dispose();
      shade.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
