import {
  BufferGeometry,
  Float32BufferAttribute,
  CatmullRomCurve3,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

// Screen-space control points: x, y, depth relative to the type, stroke radius, twist.
type Knot = [number, number, number, number, number];
const top: Knot[] = [
  [583, 244, -46, 0.2, 0],
  [451, 304, -50, 13, -0.35],
  [324, 343, -41, 18, 0.2],
  [250, 346, -24, 14, 0.9],
  [216, 315, 12, 10, 1.9],
  [247, 258, 33, 23, 2.4],
  [385, 205, 49, 32, 2.8],
  [590, 196, 57, 38, 3.55],
  [855, 205, 65, 41, 3.1],
  [1100, 202, 48, 25, 2.42],
  [1340, 183, 12, 14, 2.98],
  [1542, 134, 0, 0.2, 3.7],
];
const stem: Knot[] = [
  [975, 201, 4, 0.1, 1.5],
  [893, 224, 4, 26, 1],
  [797, 298, -21, 53, 0.28],
  [728, 430, -96, 62, -0.25],
  [653, 582, -66, 66, -0.83],
  [568, 741, 35, 53, -0.42],
  [477, 822, 66, 34, 0.2],
  [390, 836, 73, 18, 1.15],
  [355, 798, 51, 13, 1.65],
  [399, 744, 40, 28, 2.95],
  [526, 669, 90, 42, 3.42],
  [679, 563, 110, 24, 3.85],
  [828, 395, 72, 0.25, 4.52],
];
// The mobile signature has a tall stem, with the tip tucked behind the word.
const tallTop: Knot[] = [
  [364, 287, -60, 0.1, 0],
  [247, 363, -45, 25, -0.6],
  [111, 398, -24, 19, 0.3],
  [63, 344, 18, 15, 1.65],
  [125, 248, 32, 39, 2.9],
  [315, 199, 66, 54, 3.4],
  [599, 190, 75, 47, 2.85],
  [847, 176, 38, 33, 2.68],
  [1005, 115, 5, 16, 3.4],
  [1063, 53, 0, 0.1, 3.75],
];
const tallStem: Knot[] = [
  [855, 172, 3, 0.2, 1.25],
  [692, 263, -6, 57, 0.7],
  [567, 458, -50, 95, 0.04],
  [482, 732, -136, 94, -0.65],
  [405, 1065, -9, 74, -0.45],
  [325, 1271, 38, 61, 0.05],
  [199, 1370, 50, 24, 0.9],
  [142, 1322, 40, 21, 1.87],
  [182, 1206, 85, 42, 2.85],
  [313, 1097, 105, 30, 3.77],
  [497, 983, 35, 0.1, 4.3],
];

function sweep(points: Knot[], width: number, height: number) {
  const path = new CatmullRomCurve3(
    points.map(([x, y, z]) => new Vector3(x - width / 2, height / 2 - y, z)),
    false,
    "catmullrom",
  );
  const profile = new CatmullRomCurve3(
    points.map((p, i) => new Vector3(i, p[3], p[4])),
    false,
    "catmullrom",
  );
  const vertices: number[] = [],
    triangles: number[] = [],
    uv: number[] = [];
  const rings = 240,
    sides = 36;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings,
      center = path.getPoint(t),
      tangent = path.getTangent(t);
    const side = new Vector3(-tangent.y, tangent.x, 0).normalize(),
      depth = tangent.clone().cross(side);
    const { y: r, z: twist } = profile.getPoint(t);
    for (let j = 0; j < sides; j++) {
      const angle = (2 * Math.PI * j) / sides;
      const u = r * Math.cos(angle),
        v = r * (0.48 * Math.sin(angle) + 0.09 * Math.sin(3 * angle + t * 15));
      const point = center
        .clone()
        .addScaledVector(side, u * Math.cos(twist) - v * Math.sin(twist))
        .addScaledVector(depth, u * Math.sin(twist) + v * Math.cos(twist));
      vertices.push(point.x, point.y, point.z);
      uv.push(t, j / sides);
      if (i < rings) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides);
        triangles.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

function lettering(h: number, tall: boolean) {
  const contours = [
    [
      50, 371, 426, 371, 426, 460, 289, 460, 289, 697, 187, 697, 187, 460, 50,
      460,
    ],
    [
      304, 697, 481, 371, 607, 371, 785, 697, 663, 697, 632, 637, 452, 637, 422,
      697,
    ],
    [
      792, 371, 889, 371, 889, 492, 1034, 371, 1189, 371, 1007, 525, 1198, 697,
      1031, 697, 888, 563, 888, 697, 792, 697,
    ],
    [
      1190, 371, 1537, 371, 1537, 460, 1416, 460, 1416, 697, 1314, 697, 1314,
      460, 1190, 460,
    ],
  ];
  const shape = (p: number[]) => {
    const result = new Shape();
    for (let i = 0; i < p.length; i += 2) {
      const x = (p[i] - 793) * (tall ? 0.697 : 1);
      const y = h / 2 - (tall ? 544 + (p[i + 1] - 371) * 1.066 : p[i + 1]);
      if (!i) result.moveTo(x, y);
      else result.lineTo(x, y);
    }
    result.closePath();
    return result;
  };
  const shapes = contours.map(shape);
  shapes[1].holes.push(shape([494, 553, 592, 553, 543, 453]));
  return new ShapeGeometry(shapes);
}

const vertexShader = `
varying vec3 vN; varying float along;
void main(){
 vN=normalMatrix*normal; along=uv.x;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader = `
varying vec3 vN; varying float along;
uniform vec2 pointer;
uniform float time;
float box(float x,float w,float blur){return 1.-smoothstep(w,w+blur,abs(x));}
void main(){
 vec3 n=normalize(vN);
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 float a=.44*pointer.x+.09*sin(.64*time)+.12*sin(14.*along);
 float y=r.y*cos(a)+r.x*sin(a)+.21*pointer.y+.075*sin(r.x*6.+3.*r.z+along*16.);
 float x=r.x*cos(a)-r.y*sin(a);
 float f=pow(1.-abs(n.z),2.3);
 float silver=.036+.12*abs(x)+.07*r.z;
 silver+=box(y-.45,.11,.25)*(.74+.25*r.z);
 silver+=box(y+.63,.055,.17)*(.64-.38*x);
 silver+=box(y+.32,.012,.046)*.58;
 silver+=box(x+.79,.009,.085)*.42;
 silver+=.45*pow(max(0.,r.z),16.)+.7*pow(max(0.,r.x),22.);
 silver*=1.-.86*box(y+.01,.10,.12);
 silver=mix(silver,.96,f*.93);
 vec3 col=vec3(silver)*vec3(1.,.992,1.01);
 float edge=box(abs(n.z)-.38,.023,.058)*smoothstep(.15,.83,abs(n.y+.35*n.x));
 col=mix(col,vec3(1.28,.165,.025),edge*.96);
 float flash=exp(-pow(abs(along-(.52+.36*pointer.x+.18*sin(time*.8)))*16.,2.));
 col+=vec3(.55,.41,.32)*flash*box(y-.21,.018,.06);
 gl_FragColor=vec4(col,1.);
}`;
export function mount(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  if (!context) return;
  const renderer = new WebGLRenderer({
    canvas,
    context,
    alpha: true,
    antialias: true,
  });
  const holder = canvas.parentElement!,
    hero = holder.parentElement!;
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 1, 4000),
    metal = new Group();
  const pointer = new Vector2(),
    target = new Vector2();
  camera.position.z = 1700;
  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { pointer: { value: pointer }, time: { value: 0 } },
    vertexShader,
    fragmentShader,
  });
  const white = new MeshBasicMaterial({ color: 0xf9f8f8, side: DoubleSide });
  const word = new Mesh(new BufferGeometry(), white);
  scene.add(metal, word);
  let sampleStart = 0,
    samples = 0,
    resolution = 1,
    still = false,
    stopped = false;
  let tall: boolean | undefined,
    visible = false,
    raf = 0,
    previous = 0,
    scroll = 0;
  const clear = () => {
    word.geometry.dispose();
    for (const mesh of metal.children) (mesh as Mesh).geometry.dispose();
    metal.clear();
  };
  const resize = () => {
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    const portrait = matchMedia("(max-aspect-ratio:4/5)").matches;
    const w = portrait ? 1086 : 1586,
      h = portrait ? 1448 : 992;
    if (portrait !== tall) {
      clear();
      tall = portrait;
      word.geometry = lettering(h, tall);
      for (const points of tall ? [tallTop, tallStem] : [top, stem])
        metal.add(new Mesh(sweep(points, w, h), material));
    }
    const scale = Math.max(w / width, h / height) / 2;
    camera.left = -width * scale;
    camera.right = width * scale;
    camera.top = height * scale;
    camera.bottom = -height * scale;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      resolution *
        Math.min(window.devicePixelRatio, portrait ? 1.8 : 1.5, 2200 / width),
    );
    renderer.setSize(width, height, false);
    previous = 0;
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = now - previous;
    const progress = Math.min(
      1,
      Math.max(0, window.scrollY / hero.clientHeight),
    );
    const moving =
      pointer.distanceTo(target) > 0.006 || Math.abs(progress - scroll) > 0.001;
    if (still && previous && !moving) return;
    if (dt < (moving ? 14 : 32)) return;
    previous = now;
    // Measure rendered frames only while the scene is visible. Reduce fill
    // cost first, then render only when scrolling or using the pointer.
    if (!sampleStart) sampleStart = now;
    if (now - sampleStart >= 2200) {
      const fps = (samples * 1000) / (now - sampleStart);
      samples = sampleStart = 0;
      if (fps < 19) {
        if (resolution < 1) still = true;
        else {
          resolution = 0.72;
          resize();
        }
      }
    }
    samples++;
    pointer.lerp(target, 1 - Math.exp(-dt * 0.008));
    scroll += (progress - scroll) * (1 - Math.exp(-dt * 0.022));
    // The logotype recedes as the chrome signature passes the camera.
    const turn = scroll * scroll * (3 - 2 * scroll);
    word.scale.setScalar(1 - 0.42 * turn);
    word.position.y = turn * 145;
    white.color.setScalar(Math.max(0, 0.94 - scroll * 1.6));
    word.visible = scroll < 0.59;
    metal.scale.setScalar(1 + turn * 1.32);
    material.uniforms.time.value = now / 1000;
    metal.rotation.set(
      pointer.y * 0.105 + turn * 0.64 + 0.015 * Math.cos(now / 1600),
      pointer.x * 0.15 + turn * 1.12 + 0.012 * Math.sin(now / 2200),
      -0.018 * pointer.x - turn * 0.56,
    );
    metal.position.y = turn * 160;
    renderer.render(scene, camera);
    holder.classList.add("live");
  };
  const update = () => {
    cancelAnimationFrame(raf);
    samples = sampleStart = 0;
    if (!stopped && visible && !document.hidden)
      raf = requestAnimationFrame(frame);
  };
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  const move = (e: PointerEvent) =>
    target.set(
      (e.clientX / hero.clientWidth) * 2 - 1,
      (e.clientY / hero.clientHeight) * 2 - 1,
    );
  const reset = () => target.set(0, 0);
  resize();
  observer.observe(hero);
  const sizing = new ResizeObserver(resize);
  sizing.observe(canvas);
  hero.addEventListener("pointermove", move);
  hero.addEventListener("pointerdown", move);
  hero.addEventListener("pointerleave", reset);
  document.addEventListener("visibilitychange", update);
  canvas.addEventListener("webglcontextlost", dispose);
  function dispose() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    holder.classList.remove("live");
    sizing.disconnect();
    observer.disconnect();
    hero.removeEventListener("pointermove", move);
    hero.removeEventListener("pointerdown", move);
    hero.removeEventListener("pointerleave", reset);
    document.removeEventListener("visibilitychange", update);
    canvas.removeEventListener("webglcontextlost", dispose);
    clear();
    material.dispose();
    white.dispose();
    renderer.dispose();
  }
  return dispose;
}
