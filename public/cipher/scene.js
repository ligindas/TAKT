/* Cipher / Between us. The sculptures are editable closed parametric meshes. */
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v) => {
  const mag = Math.hypot(...v) || 1;
  return v.map((x) => x / mag);
};
const power = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);

function ribbon(isNear, loops, sides) {
  function spine(t) {
    return isNear
      ? [
          0.63 * Math.cos(t) + 0.13 * Math.sin(2 * t),
          1.14 * Math.sin(t) + 0.1 * Math.cos(2 * t),
          0.28 * Math.sin(2 * t) + 0.2 * Math.cos(t),
        ]
      : [
          0.55 * power(Math.cos(t), 0.9) - 0.17 * Math.cos(2 * t + 0.5),
          0.94 * Math.sin(t) + 0.055 * Math.sin(3 * t),
          0.27 * Math.cos(2 * t + 0.4) - 0.17 * Math.cos(t),
        ];
  }
  function frame(t) {
    const center = spine(t);
    const tangent = unit(sub(spine(t + 0.001), spine(t - 0.001)));
    const side = unit(cross(tangent, [0, 0, 1]));
    const bin = cross(side, tangent);
    const twist = t * (isNear ? 1 : -1) + 0.7 * Math.sin(t + 0.2);
    const width = (isNear ? 0.24 : 0.22) + 0.078 * Math.sin(t + 0.24);
    const thick = 0.077 + 0.07 * (1 + Math.cos(2 * t));
    const a = side.map(
      (x, i) => width * (x * Math.cos(twist) + bin[i] * Math.sin(twist)),
    );
    const b = side.map(
      (x, i) => thick * (-x * Math.sin(twist) + bin[i] * Math.cos(twist)),
    );
    return { center, a, b };
  }
  const rings = Array.from({ length: loops }, (_, i) =>
    frame((TAU * i) / loops),
  );
  const rows = rings.map(({ center, a, b }) =>
    Array.from({ length: sides }, (_, j) => {
      const t = (TAU * j) / sides;
      return center.map(
        (v, k) =>
          v + a[k] * power(Math.cos(t), 0.64) + b[k] * power(Math.sin(t), 0.64),
      );
    }),
  );
  const points = [];
  const indices = [];
  for (let i = 0; i <= loops; i++) {
    for (let j = 0; j <= sides; j++) {
      const i0 = i % loops,
        j0 = j % sides;
      const p = rows[i0][j0];
      const a = sub(
        rows[(i0 + 1) % loops][j0],
        rows[(i0 + loops - 1) % loops][j0],
      );
      const b = sub(
        rows[i0][(j0 + 1) % sides],
        rows[i0][(j0 + sides - 1) % sides],
      );
      let n = unit(cross(a, b));
      if (sub(p, rings[i0].center).reduce((s, v, k) => s + v * n[k], 0) < 0)
        n = n.map((v) => -v);
      points.push(...p, ...n, i / loops, j / sides);
      if (i < loops && j < sides) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  return {
    points: new Float32Array(points),
    indices: new Uint16Array(indices),
  };
}

const projection = `
uniform vec3 uEye, uForward, uRight, uUp;
uniform vec2 uLens;
vec4 project(vec3 w){
  vec3 q=w-uEye;
  float z=dot(q,uForward);
  return vec4(dot(q,uRight)*uLens.x,dot(q,uUp)*uLens.y,1.008032*z-.2008032,z);
}`;
const vertex = `
attribute vec3 aPoint,aNormal;
attribute vec2 aUV;
uniform vec3 uCenter,uTurn;
varying vec3 vPoint,vNormal;
varying vec2 vUV;
${projection}
vec3 turn(vec3 p){
  float c=cos(uTurn.z),s=sin(uTurn.z);
  p.xy=mat2(c,s,-s,c)*p.xy;
  c=cos(uTurn.y);s=sin(uTurn.y);
  p.xz=mat2(c,-s,s,c)*p.xz;
  c=cos(uTurn.x);s=sin(uTurn.x);
  p.yz=mat2(c,s,-s,c)*p.yz;
  return p;
}
void main(){
  vNormal=turn(aNormal);
  vPoint=turn(aPoint)+uCenter;
  vUV=aUV;
  gl_Position=project(vPoint);
}`;
const fragment = `
precision highp float;
varying vec3 vPoint,vNormal;
varying vec2 vUV;
uniform vec3 uEye,uPulse,uTone;
uniform float uCharge,uHeat;
uniform vec3 uRelay;
float panel(vec3 r, vec3 axis, vec3 normal, float width, float hard){
  float side=dot(r,axis);
  return exp(-width*side*side)*pow(max(dot(r,normal),0.),hard);
}
vec3 room(vec3 r){
  float key=panel(r,vec3(.69,.72,.03),vec3(-.66,.58,.47),33.,6.);
  float edge=panel(r,vec3(.82,.01,.57),vec3(.24,.89,-.39),65.,7.);
  float fill=panel(r,vec3(-.17,.97,.17),vec3(.68,.02,.73),11.,5.);
  float ground=pow(max(-r.y,0.),4.);
  return vec3(.025,.038,.057)+key*vec3(.86,1.03,1.14)
    +edge*vec3(.29,.64,.98)+fill*vec3(.22,.39,.61)+ground*vec3(.034,.12,.19);
}
void main(){
  vec3 V=normalize(uEye-vPoint);
  vec3 N=normalize(vNormal);
  vec3 visibleN=faceforward(N,-V,N);
  float ndv=clamp(dot(visibleN,V),0.,1.);
  vec3 R=reflect(-V,visibleN);
  vec3 T=refract(-V,visibleN,.682);
  vec3 reflected=room(R);
  vec3 transmitted=room(T);
  transmitted *= vec3(.92,1.,1.15);
  float rim=pow(1.-ndv,2.7);
  float caustic=pow(abs(sin(13.*vUV.y+9.*vUV.x)),16.);
  float band=sin(6.28318*(4.*vUV.y+2.*vUV.x));
  float bevel=pow(abs(band),20.);
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*.008;
  vec3 overhead=max(dot(visibleN,normalize(vec3(-.43,.75,.49))),0.)*vec3(.02,.055,.092);
  vec3 lit=uCharge*vec3(.48,.81,1.)/(1.+13.*dot(vPoint-uPulse,vPoint-uPulse));
  vec3 col=vec3(.018,.034,.056)+overhead+uTone*(transmitted*(.58-.24*rim)
    +reflected*(.38+rim*.96)+vec3(.067,.115,.167)*rim);
  col+=bevel*(reflected*.28+vec3(.013,.031,.053))+caustic*transmitted*.11+grain;
  col+=lit*(.35+.75*rim)+uHeat*(.13+.75*rim)*vec3(.24,.59,.79);
  if(uRelay.x>.001){
    // Directional studio strip reflected in the real surface normal; no sprite.
    vec3 widthAxis=mix(vec3(.69,.72,.03),vec3(.82,.01,.57),uRelay.z);
    vec3 lightAxis=mix(vec3(-.66,.58,.47),vec3(.24,.89,-.39),uRelay.z);
    float across=dot(R,widthAxis)+uRelay.y;
    float toward=max(dot(R,lightAxis),0.);
    float strip=exp(-106.*across*across)*toward*toward*toward;
    col+=uRelay.x*strip*(.38+.62*rim)*vec3(.70,.85,1.0);
  }
  gl_FragColor=vec4(clamp(col,0.,1.),.86+.14*rim);
}`;
const pointsVertex = `
attribute vec3 aPoint;
attribute vec2 aInfo;
uniform float uScale;
varying float vGlow;
${projection}
void main(){
  gl_Position=project(aPoint);
  gl_PointSize=clamp(aInfo.x*uScale/gl_Position.w,1.,128.);
  vGlow=aInfo.y;
}`;
const pointsFragment = `
precision mediump float;
varying float vGlow;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  float veil=exp(-6.*r)*(1.-smoothstep(.51,1.,r));
  float core=exp(-22.*r)*.74;
  gl_FragColor=vec4(mix(vec3(.20,.54,.91),vec3(.85,.96,1.),exp(-14.*r)),(veil*.65+core)*vGlow);
}`;
const backgroundVertex = `
attribute vec2 aPoint;
varying vec2 vUV;
void main(){vUV=aPoint;gl_Position=vec4(aPoint,0.,1.);}
`;
const backgroundFragment = `
precision mediump float;
varying vec2 vUV;
uniform float uCharge;
void main(){
  vec2 p=vUV;
  float pool=exp(-2.8*dot(p*vec2(.73,1.16)+vec2(-.03,.16),p*vec2(.73,1.16)+vec2(-.03,.16)));
  float returnLight=exp(-12.*pow(p.y+.44+.045*sin(p.x*3.1),2.)-2.6*p.x*p.x);
  float vignette=smoothstep(.35,1.30,length(p*vec2(.84,.80)));
  float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)*.004;
  vec3 color=vec3(.018,.030,.055)+pool*vec3(.025,.052,.086)
    +returnLight*vec3(.003,.018,.034)*(1.+uCharge*.7);
  gl_FragColor=vec4(color*(1.-.72*vignette)+grain,1.);
}`;

function makeProgram(gl, vs, fs, buffers) {
  const shader = (type, source) => {
    const el = gl.createShader(type);
    buffers.shaders.push(el);
    gl.shaderSource(el, source);
    gl.compileShader(el);
    if (!gl.getShaderParameter(el, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(el));
    return el;
  };
  if (
    !gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision
  )
    fs = fs.replace("precision highp float;", "precision mediump float;");
  const prog = gl.createProgram();
  buffers.programs.push(prog);
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(prog));
  const loc = {};
  const attribs = {};
  for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(prog, i).name;
    loc[name] = gl.getUniformLocation(prog, name);
  }
  for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_ATTRIBUTES); i++) {
    const name = gl.getActiveAttrib(prog, i).name;
    attribs[name] = gl.getAttribLocation(prog, name);
  }
  return { prog, loc, attribs };
}

// Two local optical shapes, two separate positions and a freely reversible path.
const beats = [0, 0.2, 0.45, 0.7, 1];
const shots = {
  wide: {
    eye: [
      [0.52, 0.55, 7.36],
      [0.54, 0.21, 4.52],
      [0.73, -0.02, 1.82],
      [0.58, 0.08, -0.24],
      [1.37, 0.35, 0.59],
    ],
    look: [
      [-0.88, 0.26, -1.7],
      [-0.03, -0.08, -1.37],
      [0.26, -0.04, -2.62],
      [0.93, 0.12, -4.75],
      [0.69, 0.06, -4.63],
    ],
    near: [
      [0.25, -0.2, 1.08],
      [-0.4, -0.13, 1.11],
      [-0.42, 0.09, 1.24],
      [-1.42, -0.45, 1.18],
      [-1.6, 0.02, -2.46],
    ],
    far: [
      [1.86, 0.24, -3.92],
      [1.48, 0.21, -3.92],
      [1.3, 0.22, -4.12],
      [1.7, 0.21, -4.92],
      [2.46, 0.06, -5.22],
    ],
    lens: [43, 44, 49, 44, 47],
  },
  phone: {
    eye: [
      [0.15, 0.42, 8.78],
      [0.44, 0.22, 5.29],
      [0.65, -0.13, 2.4],
      [0.59, 0.05, -0.03],
      [1.04, 0.63, 1.02],
    ],
    look: [
      [0.2, 0.88, -1.68],
      [0.29, 0.49, -1.6],
      [0.26, 0.12, -3.04],
      [1.23, 0.43, -4.71],
      [1.52, -0.61, -4.05],
    ],
    near: [
      [-0.16, -0.76, 1.04],
      [-0.36, -0.43, 1.01],
      [-0.37, 0.0, 1.27],
      [-1.32, -0.5, 1.24],
      [-0.97, 0.23, -2.38],
    ],
    far: [
      [1.46, -0.27, -4.07],
      [1.27, 0.05, -4],
      [1.09, 0.24, -4.22],
      [1.37, 0.26, -4.88],
      [2.31, 0.45, -5.12],
    ],
    lens: [52, 51, 55, 49, 52],
  },
};
function spline(values, i, t) {
  const b = values[i],
    c = values[i + 1];
  const a = values[Math.max(0, i - 1)],
    d = values[Math.min(4, i + 2)];
  const tsq = t * t,
    cube = tsq * t;
  const one = (q, w, e, r) =>
    (2 * w +
      (e - q) * t +
      (2 * q - 5 * w + 4 * e - r) * tsq +
      (3 * w - q - 3 * e + r) * cube) *
    0.5;
  return Array.isArray(b)
    ? b.map((_, j) => one(a[j], b[j], c[j], d[j]))
    : one(a, b, c, d);
}
export function shotAt(progress, portrait) {
  if(progress>1) {
    // Orbit the two ribbons, cross between them, then fold them into one silhouette.
    const pose=shotAt(1,portrait), i=Math.min(2,Math.floor(progress-1)),t=clamp(progress-1-i);
    const path=(a,b,c,d)=>spline([a,b,c,d,d],i,t);
    const [near,far]=pose.centers;
    pose.eye=path(pose.eye,[1.76,.48,.35],[-1.28,-.38,1.58],[-.65,.94,3.54]);
    pose.focus=path(pose.focus,[.32,portrait?1.52:0,-3.9],[-.15,portrait?-.78:.15,-4.55],[0,portrait?-.55:.96,-4.5]);
    pose.centers=[
      path(near, [portrait?-.34:2.24, -.35,-3.15],[-1.84,.12,-2.14],[-.59,-.34,-3.25]),
      path(far,[portrait?.41:3.64,.35,-5.67],[-2.15,1,-5.24],[.68,-.22,-3.86])
    ];
    pose.rotations=[
      path(pose.rotations[0],[-.63,1.08,-1.23],[.21,2.73,-.82],[.04,3.25,-.36]),
      path(pose.rotations[1],[.62,-1.34,.9],[-.21,-.57,1.36],[-.11,.2,.4])
    ];
    pose.fov=path(pose.fov,portrait?60:43,portrait?61:47,portrait?65:46);
    return pose;
  }
  const p = clamp(progress);
  const i = p < 0.2 ? 0 : p < 0.45 ? 1 : p < 0.7 ? 2 : 3;
  const t = (p - beats[i]) / (beats[i + 1] - beats[i]);
  const path = portrait ? shots.phone : shots.wide;
  return {
    eye: spline(path.eye, i, t),
    focus: spline(path.look, i, t),
    centers: [spline(path.near, i, t), spline(path.far, i, t)],
    fov: spline(path.lens, i, t),
    rotations: [
      spline(
        [
          [0.2, 0.16, -0.36],
          [0.32, 0.56, -0.44],
          [0.28, 0.92, -0.29],
          [0.06, 1.01, -0.44],
          [0.23, -0.33, -0.46],
        ],
        i,
        t,
      ),
      spline(
        [
          [-0.17, -0.41, 0.4],
          [-0.12, -0.36, 0.4],
          [-0.17, -0.24, 0.39],
          [-0.2, -0.61, 0.39],
          [-0.18, -0.21, 0.42],
        ],
        i,
        t,
      ),
    ],
  };
}
function wave(t, centers) {
  const [a, b] = centers;
  return [
    mix(a[0] + 0.48, b[0] - 0.42, t),
    mix(a[1] + 0.09, b[1] + 0.15, t) + Math.sin(Math.PI * t) * 0.22,
    mix(a[2] + 0.16, b[2] + 0.34, t) + Math.sin(Math.PI * t) * 0.31,
  ];
}
// The two planes re-resolve from the camera's settled p. Only the original
// words in the runway are semantic; the compositor copies are decorative.
const voiceMarks = {
  wide: [
    [
      [0.214, 0.374, 0.453, 0.57, -26],
      [0.254, 0.348, 0.426, 1, 0],
      [0.342, 0.275, 0.392, 1, 0],
      [0.45, 0.205, 0.435, 1.13, 17],
    ],
    [
      [0.504, 0.742, 0.512, 0.64, 21],
      [0.566, 0.799, 0.467, 1, 0],
      [0.674, 0.798, 0.444, 1, 0],
      [0.769, 0.662, 0.477, 1.065, -19],
    ],
  ],
  phone: [
    [
      [0.207, 0.343, 0.61, 0.56, -30],
      [0.247, 0.245, 0.55, 1, 0],
      [0.342, 0.204, 0.395, 1, 0],
      [0.45, 0.159, 0.43, 1.12, 14],
    ],
    [
      [0.504, 0.794, 0.318, 0.61, 22],
      [0.566, 0.704, 0.268, 1, 0],
      [0.674, 0.708, 0.281, 1, 0],
      [0.769, 0.663, 0.402, 1.075, -15],
    ],
  ],
};
const voiceDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Project a small copy of the exact ribbon surface once per visible cue frame.
// Each scanline crops the type at the real rim. Keeping only the visible side
// also prevents the fragment from reappearing past the other side of the glass.
function voiceRim(mesh, shot, form, profile, absolute) {
  const { eye, focus, centers, rotations, fov } = shot;
  const forward = unit(sub(focus, eye));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const lens = 0.5 / Math.tan((fov * Math.PI) / 360);
  const [sx, sy, sz] = rotations[form].map(Math.sin);
  const [cx, cy, cz] = rotations[form].map(Math.cos);
  const origin = sub(centers[form], eye);
  const { points, indices } = mesh;
  const projected = new Float32Array((points.length / 8) * 3);
  const { w, h, drawH } = profile;
  for (let i = 0, j = 0; i < points.length; i += 8, j += 3) {
    const x0 = cz * points[i] - sz * points[i + 1];
    const y0 = sz * points[i] + cz * points[i + 1];
    const x1 = cy * x0 + sy * points[i + 2];
    const z1 = -sy * x0 + cy * points[i + 2];
    const ray = [
      x1 + origin[0],
      cx * y0 - sx * z1 + origin[1],
      sx * y0 + cx * z1 + origin[2],
    ];
    const z = voiceDot(ray, forward);
    // Shader projection is in units of canvas height; on an atlas the optical
    // image can extend beyond the box and is center cropped.
    const magnification = (drawH * lens) / Math.max(0.1, z);
    projected[j] = 0.5 + (voiceDot(ray, right) * magnification) / w;
    projected[j + 1] = 0.5 - (voiceDot(ray, up) * magnification) / h;
    projected[j + 2] = z;
  }
  const along = absolute === "top" ? 0 : 1;
  const across = 1 - along;
  return (scan) => {
    let edge = absolute === "right" ? -1 : 2;
    const intervals = [];
    for (let i = 0; i < indices.length; i += 3) {
      let a, b;
      for (let t = 0; t < 3; t++) {
        const u = indices[i + t] * 3;
        const v = indices[i + ((t + 1) % 3)] * 3;
        if (projected[u + 2] <= 0.1 || projected[v + 2] <= 0.1) continue;
        const A = projected[u + along];
        const B = projected[v + along];
        if (A < scan === B < scan) continue;
        const U = projected[u + across];
        const V = projected[v + across];
        const hit = mix(U, V, (scan - A) / (B - A));
        if (a === undefined) a = hit;
        else b = hit;
      }
      if (b === undefined) continue;
      if (absolute === "right") edge = Math.max(edge, a, b);
      else if (absolute === "top") edge = Math.min(edge, a, b);
      else intervals.push(a < b ? [a, b] : [b, a]);
    }
    if (absolute !== "inside" || !intervals.length) return edge;
    // The question exits into the rightmost band of the near ribbon. Use the
    // aperture-facing edge of that band, not the silhouette as a whole.
    intervals.sort((a, b) => b[1] - a[1]);
    let lip = intervals[0][0];
    for (const [left, right] of intervals) {
      if (right < lip - 0.0004) break;
      lip = Math.min(lip, left);
    }
    return lip;
  };
}
function connectVoices(stage, journey) {
  const words = journey.querySelectorAll(".flight-dialogue p");
  if (words.length !== 2) return {};
  const forcedColors = matchMedia("(forced-colors: active)");
  const probe = document.createElement("i");
  probe.className = "flight-type-scale";
  stage.append(probe);
  const shapes = [];
  const layers = [...words].map((word, i) => {
    const wrap = document.createElement("div");
    const text = document.createElement("span");
    wrap.className = "flight-voice" + (i ? " flight-voice--answer" : "");
    wrap.hidden = true;
    wrap.setAttribute("aria-hidden", "true");
    text.textContent = word.textContent;
    wrap.append(text);
    stage.append(wrap);
    return { wrap, text };
  });
  const point = (x, y) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`;
  let live = -1;
  let quietType = false;
  function measure() {
    quietType =
      probe.offsetWidth >= 28 ||
      forcedColors.matches ||
      (window.visualViewport?.scale || 1) >= 1.55;
  }
  measure();
  function paint(progress, portrait, rect, atlas = false, shot) {
    const w = rect?.width;
    const h = rect?.height;
    // Preserve full typographic enlargement in flow, instead of squeezing
    // larger letters through the same optical aperture.
    if (!(w >= 300 && h >= 250) || quietType) {
      if (live >= 0) layers[live].wrap.hidden = true;
      live = -1;
      delete journey.dataset.voices;
      return;
    }
    if (journey.dataset.voices !== "spatial")
      journey.dataset.voices = "spatial";
    journey.style.setProperty(
      "--conversation-arrival",
      String(smooth(0.7, 0.815, progress)),
    );
    const i = progress < 0.48 ? 0 : 1;
    const marks = voiceMarks[portrait ? "phone" : "wide"][i];
    const [start, inFull, outFull, end] = marks.map((mark) => mark[0]);
    if (progress <= start || progress >= end) {
      if (live >= 0) layers[live].wrap.hidden = true;
      live = -1;
      return;
    }
    const { wrap, text } = layers[i];
    if (live !== i) {
      if (live >= 0) layers[live].wrap.hidden = true;
      wrap.hidden = false;
      live = i;
    }
    const j = progress < inFull ? 0 : progress < outFull ? 1 : 2;
    const a = marks[j];
    const b = marks[j + 1];
    const phase = smooth(a[0], b[0], progress);
    let x = mix(a[1], b[1], phase);
    const y = mix(a[2], b[2], phase);
    const scale = mix(a[3], b[3], phase);
    const turn = mix(a[4], b[4], phase);
    const drawH = atlas ? Math.max(h, w * (portrait ? 2.1375 : 0.625)) : h;
    if (!portrait) {
      const aspect = w / h;
      x += i
        ? 0
        : -0.105 * (1 - smooth(0.82, 1.48, aspect)) +
          0.023 * smooth(1.68, 2.17, aspect);
      // A low landscape atlas is center-cropped more than live WebGL. Use
      // its spare left-hand space while reading, then still pass behind the rim.
      if (!i && atlas)
        x -=
          0.051 *
          smooth(1, 1.3, drawH / h) *
          smooth(0.238, 0.29, progress) *
          (1 - smooth(0.343, 0.398, progress));
    }
    const layer = layers[i];
    if (layer.w !== w || layer.h !== h || layer.fontHeight === undefined) {
      layer.w = w;
      layer.h = h;
      layer.fontHeight = text.offsetHeight;
      layer.fontWidth = text.offsetWidth;
    }
    const lineH = layer.fontHeight * scale;
    const lineW = layer.fontWidth * scale;
    x=clamp(x,(lineW/2+14)/w,1-(lineW/2+14)/w);
    const padX = Math.min(0.44, (lineW * 0.5 + 6) / w);
    const padY = Math.min(0.34, (lineH * 0.74 + 6) / h);
    const direction = i ? (portrait ? "top" : "right") : "inside";
    shapes[i] ||= ribbon(i === 0, 36, 10);
    const rim = voiceRim(
      shapes[i],
      shot || shotAt(progress, portrait),
      i,
      { w, h, drawH },
      direction,
    );
    const scans = Array.from({ length: 7 }, (_, row) => {
      const column = direction === "top";
      const axis = column ? x : y;
      const pad = column ? padX : padY;
      const at = mix(axis - pad, axis + pad, row / 6);
      const edge = clamp(
        rim(at) + (direction === "right" ? 0.0015 : -0.0015),
        -0.02,
        1.02,
      );
      return column ? point(at, edge) : point(edge, at);
    });
    let vertices;
    if (direction === "top") {
      vertices = [point(x - padX, 0), point(x + padX, 0), ...scans.reverse()];
    } else {
      const side = direction === "right" ? 1 : 0;
      vertices = [point(side, y - padY), ...scans, point(side, y + padY)];
    }
    wrap.style.clipPath = j === 1 ? "none" : `polygon(${vertices.join(",")})`;
    wrap.style.opacity = String(
      smooth(start, mix(start, inFull, 0.76), progress) *
        (1 - smooth(mix(outFull, end, 0.73), end, progress)),
    );
    // Only composition and paint change as p advances; the text box stays
    // fixed at the stage origin rather than laying out new left/top values.
    text.style.transform = `translate3d(${x * w}px, ${y * h}px, 0) translate(-50%, -50%) perspective(680px) rotateY(${turn}deg) scale(${scale})`;
  }
  return { paint, measure, probe };
}

if (typeof document !== "undefined") {
  const root = document.querySelector(".flight-scene");
  if (root) connect(root);
}
function connect(stage) {
  const canvas = stage.querySelector("canvas");
  const journey = stage.closest(".flight");
  const chat = journey.querySelector(".conversation");
  const frames = stage.querySelectorAll(".flight-frame");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 760px)");
  const voices = connectVoices(stage, journey);
  const presentVoices = voices.paint || (() => {});
  const lite = narrow.matches || (navigator.hardwareConcurrency || 4) <= 4;
  let gl,
    parts,
    resize,
    observer,
    restorations = 0,
    gpuFailed = false,
    software = false;
  let atlas,
    atlasMode,
    atlasSerial = 0,
    atlasFailed = false;
  let onscreen = false,
    raf = 0,
    started = -1,
    disposed = false;
  let target = 0,
    progress = -1,
    timeBefore = 0,
    quality = 1,
    slowFrames = 0;
  let delayed = 0,
    last = 0;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const handles = { shaders: [], programs: [], buffers: [] };
  const background = new Float32Array([-1, -1, 3, -1, -1, 3]);
  const samples = new Float32Array(64 * 5);
  if (!reduced.matches) {
    // Reserve the runway before browser fragment navigation, including cold WebGL startup.
    journey.dataset.travel = "on";
    presentVoices(0, narrow.matches, stage.getBoundingClientRect());
  }
  // Distances are local to the chapter, so expanding the FAQ cannot move the chat.
  const stops = [chat, ...journey.querySelectorAll("#privacy,#download,.support")];
  const entry = [[0,0],[.155,.21],[.205,.257],[.395,.331],[.49,.45],
                 [.54,.525],[.59,.57],[.795,.666],[.86,.774],[1,1]];
  function wanted() {
    const start = journey.getBoundingClientRect().top - Math.min(92, journey.offsetTop) * .87;
    const chatY = chat.getBoundingClientRect().top;
    const raw = clamp(-start / Math.max(1,chatY - start));
    const i = entry.findIndex(([at]) => at >= raw);
    if(i <= 0) target = 0;
    else {
      const [x0,p0]=entry[i-1], [x1,p1]=entry[i];
      target=mix(p0,p1,(raw-x0)/(x1-x0));
    }
    if (chatY < 0 && stops.length === 4) {
      for (let k=0;k<3;k++) {
        const y=stops[k].getBoundingClientRect().top;
        if(y>=0) break;
        const span=stops[k+1].getBoundingClientRect().top-y;
        target=1+k+clamp(-y/Math.max(1,span));
      }
    }
    if (reduced.matches) target=0;
  }
  function buf(target, data, usage) {
    const object = gl.createBuffer();
    handles.buffers.push(object);
    gl.bindBuffer(target, object);
    gl.bufferData(target, data, usage);
    return object;
  }
  function initialise() {
    if (disposed || gpuFailed) return false;
    gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: !lite,
      depth: true,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
      stencil: false,
    });
    if (!gl) {
      gpuFailed = true;
      return false;
    }
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    software =
      !!debug &&
      /swiftshader|llvmpipe|software renderer/i.test(
        gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      );
    try {
      parts = {
        background: makeProgram(
          gl,
          backgroundVertex,
          backgroundFragment,
          handles,
        ),
        mesh: makeProgram(gl, vertex, fragment, handles),
        points: makeProgram(gl, pointsVertex, pointsFragment, handles),
        plane: buf(gl.ARRAY_BUFFER, background, gl.STATIC_DRAW),
        dots: buf(gl.ARRAY_BUFFER, samples, gl.DYNAMIC_DRAW),
        forms: [true, false].map((near) => {
          const { points, indices } = ribbon(
            near,
            lite || software ? 92 : 144,
            lite || software ? 14 : 22,
          );
          return {
            vertices: buf(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW),
            indices: buf(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW),
            length: indices.length,
          };
        }),
      };
    } catch (error) {
      // Loss during compilation is handled by the canvas context events.
      if (!gl.isContextLost()) {
        gpuFailed = true;
        cleanup();
        console.warn(
          "Cipher scene switched to its rendered fallback",
          error.message,
        );
      }
      return false;
    }
    return true;
  }
  function cleanup() {
    if (!gl) return;
    for (const object of handles.shaders) gl.deleteShader(object);
    for (const object of handles.programs) gl.deleteProgram(object);
    for (const object of handles.buffers) gl.deleteBuffer(object);
    for (const values of Object.values(handles)) values.length = 0;
    parts = null;
  }
  // The atlas is the rendered optical scene, never a flat zoom on its poster.
  // Fetch it only if this browser cannot draw the scene.
  function showFallback() {
    const mode = narrow.matches ? "phone" : "wide";
    if (atlasMode !== mode) {
      atlasMode = mode;
      atlas = null;
      atlasFailed = false;
      const serial = ++atlasSerial;
      const img = new Image();
      const url = new URL(`./art/flight-${mode}-frames.webp`, import.meta.url);
      img.src = url.href;
      img.decode().then(
        () => {
          if (serial !== atlasSerial || disposed) return;
          atlas = img;
          for (const layer of frames)
            layer.style.backgroundImage = `url("${url.href}")`;
          draw();
        },
        () => {
          if (serial !== atlasSerial || disposed) return;
          atlasFailed = true;
          journey.dataset.travel = "off";
          journey.style.setProperty("--intro-exit", "0");
          journey.style.setProperty("--pass", "0");
          delete stage.dataset.render;
          draw();
        },
      );
    }
    if (!atlas) return false;
    const frame = clamp(progress>1 ? 1-.27*Math.sin((progress-1)*Math.PI/2)**2 : progress) * 35;
    const i = Math.floor(frame);
    for (const [layer, index] of [
      [frames[0], i],
      [frames[1], Math.min(i + 1, 35)],
    ]) {
      layer.style.backgroundPosition = `${(index % 6) * 20}% ${Math.floor(index / 6) * 20}%`;
    }
    frames[1].style.opacity = String(frame - i);
    stage.dataset.render = "frames";
    return true;
  }
  function frame(time) {
    raf = 0;
    if (disposed || !onscreen || document.hidden || reduced.matches) return;
    if (
      (!gpuFailed || atlasFailed === false) &&
      journey.dataset.travel !== "on"
    )
      journey.dataset.travel = "on";
    wanted();
    const dt = timeBefore ? time - timeBefore : 16;
    timeBefore = time;
    // If a draw was late, land on the user's scroll instead of queuing
    // extra frames at positions the native input has already passed.
    progress =
      progress < 0 || dt > 72
        ? target
        : mix(progress, target, 1 - Math.exp(-dt * 0.028));
    if (Math.abs(progress - target) < 0.0012) progress = target;
    stage.dataset.progress = progress.toFixed(4);
    if (!parts && !initialise()) {
      if (!showFallback()) {
        if (atlasFailed) presentVoices(0, false);
        timeBefore = 0;
        return;
      }
    }
    journey.style.setProperty("--pass", String(smooth(0.04, 0.44, progress)));
    journey.style.setProperty(
      "--intro-exit",
      String(smooth(0.012, 0.275, progress)),
    );
    const rect = canvas.getBoundingClientRect();
    const turn = smooth(1.95,2.84,progress)-smooth(3.2,4,progress);
    journey.style.setProperty("--fold",turn.toFixed(3));
    journey.style.setProperty("--veil",smooth(2.85,3.87,progress).toFixed(3));
    if (!parts) {
      presentVoices(progress, narrow.matches, rect, true);
      stage.dataset.motion = progress !== target ? "active" : "still";
      if (progress !== target) draw();
      else timeBefore = 0;
      return;
    }
    if (rect.width < 2 || rect.height < 2) return;
    const aspect = rect.width / rect.height;
    const settled = progress === target && started < 0;
    const maxPixels = settled ? (lite ? 725000 : 1750000) : software
      ? lite
        ? 130000
        : 205000
      : lite
        ? 250000
        : 675000;
    const scale =
      Math.min(
        devicePixelRatio || 1,
        lite ? 1 : 1.45,
        Math.sqrt(maxPixels / (rect.width * rect.height)),
      ) * (settled ? 1 : quality);
    const w = Math.round(rect.width * scale),
      h = Math.round(rect.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const shot = shotAt(progress, narrow.matches);
    presentVoices(progress, narrow.matches, rect, false, shot);
    const { centers, eye, focus } = shot;
    const p0 = started < 0 ? -1 : (time - started) / 1450;
    const sent = p0 >= 0 && p0 < 1;
    if(p0>=1) started=-1;
    const p = sent
      ? smooth(0.02, 0.94, clamp(p0))
      : smooth(0.46, 0.93, progress);
    const forward = unit(sub(focus, eye));
    const cameraRight = unit(cross(forward, [0, 1, 0]));
    const cameraUp = cross(cameraRight, forward);
    const focal = 1 / Math.tan((shot.fov * Math.PI) / 360);
    function camera({ loc }) {
      gl.uniform3fv(loc.uEye, eye);
      gl.uniform3fv(loc.uForward, forward);
      gl.uniform3fv(loc.uRight, cameraRight);
      gl.uniform3fv(loc.uUp, cameraUp);
      gl.uniform2f(loc.uLens, focal / aspect, focal);
    }
    function attribute(slot, size, stride, offset) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride, offset);
    }
    function disable(attributes) {
      for (const slot of Object.values(attributes))
        gl.disableVertexAttribArray(slot);
    }
    const charge = sent
      ? (0.15 + 0.85 * smooth(0.0, 0.11, p0)) * (1 - smooth(0.83, 1, p0))
      : 0.12;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const bg = parts.background;
    gl.useProgram(bg.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, parts.plane);
    attribute(bg.attribs.aPoint, 2, 0, 0);
    gl.uniform1f(bg.loc.uCharge, charge);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    disable(bg.attribs);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const mesh = parts.mesh;
    gl.useProgram(mesh.prog);
    camera(mesh);
    gl.uniform3fv(mesh.loc.uPulse, wave(p, centers));
    gl.uniform1f(mesh.loc.uCharge, charge);
    // A scroll cue is a surface reflection. Only a deliberate demo send uses the packet.
    const heats = sent
      ? [
          smooth(0, 0.13, p0) * (1 - smooth(0.17, 0.43, p0)) * 0.44,
          smooth(0.64, 0.82, p0) * (1 - smooth(0.87, 1, p0)) * 0.86,
        ]
      : [
          smooth(0.11, 0.38, progress) *
            (1 - smooth(0.43, 0.64, progress)) *
            0.24,
          smooth(0.58, 0.82, progress) * (1 - smooth(0.91, 1, progress)) * 0.23,
        ];
    for (const i of centers[0][2] > centers[1][2] ? [1, 0] : [0, 1]) {
      const form = parts.forms[i];
      gl.uniform3fv(mesh.loc.uCenter, centers[i]);
      gl.uniform3fv(mesh.loc.uTurn, shot.rotations[i]);
      gl.uniform3fv(mesh.loc.uTone, i ? [0.74, 0.94, 1.1] : [0.86, 0.94, 1.01]);
      gl.uniform1f(mesh.loc.uHeat, heats[i]);
      const reveal = i
        ? smooth(0.5, 0.625, progress)
        : smooth(0.3, 0.44, progress);
      const veil =
        1 - (i ? smooth(0.71, 0.88, progress) : smooth(0.5, 0.607, progress));
      const cross = i
        ? smooth(0.5, 0.79, progress)
        : smooth(0.31, 0.6, progress);
      const strength = i ? 1.15 + 0.43 * smooth(1.64, 2.13, aspect) : 0.96;
      gl.uniform3f(
        mesh.loc.uRelay,
        strength * reveal * veil * (sent ? 0 : 1),
        i ? mix(0.145, -0.11, cross) : mix(-0.145, 0.125, cross),
        i,
      );
      gl.bindBuffer(gl.ARRAY_BUFFER, form.vertices);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, form.indices);
      attribute(mesh.attribs.aPoint, 3, 32, 0);
      attribute(mesh.attribs.aNormal, 3, 32, 12);
      attribute(mesh.attribs.aUV, 2, 32, 24);
      gl.drawElements(gl.TRIANGLES, form.length, gl.UNSIGNED_SHORT, 0);
    }
    disable(mesh.attribs);
    // A sparse static light trace, plus the moving packet and its deep falloff.
    let count = 0;
    function dot(position, size, glow) {
      samples.set([...position, size, glow], 5 * count++);
    }
    if (!sent) {
      for (let i = 0; i < 16; i++)
        dot(
          wave(0.32 + (i * 0.34) / 15, centers),
          0.041,
          0.16 * Math.sin((Math.PI * i) / 15),
        );
    } else {
      for (let i = 24; i >= 0; i--) {
        const q = clamp(p - i * 0.013);
        if (q > 0)
          dot(
            wave(q, centers),
            0.09 + (1 - i / 25) * 0.051,
            charge * (1 - i / 27) * 0.62,
          );
      }
      const point = wave(p, centers);
      dot(point, 0.78, charge * 0.68);
      dot(point, 0.2, charge);
      if (sent && p0 > 0.67) {
        const out = smooth(0.67, 1, p0);
        for (let i = 0; i < 23; i++) {
          const a = (TAU * i) / 23;
          dot(
            [
              centers[1][0] + Math.cos(a) * out * 0.54,
              centers[1][1] + Math.sin(a) * out * 0.88,
              centers[1][2] + out * 0.2,
            ],
            0.07,
            0.42 * (1 - out) * smooth(0, 0.24, out),
          );
        }
      }
    }
    const ps = parts.points;
    gl.useProgram(ps.prog);
    camera(ps);
    gl.uniform1f(ps.loc.uScale, h * focal * 0.8);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER, parts.dots);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, samples.subarray(0, count * 5));
    attribute(ps.attribs.aPoint, 3, 20, 0);
    attribute(ps.attribs.aInfo, 2, 20, 12);
    gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.depthMask(true);
    disable(ps.attribs);
    stage.dataset.render = "3d";
    const moving = progress !== target;
    stage.dataset.motion = sent || moving ? "active" : "still";
    if ((moving || sent) && last && time - last > 26) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames >= 5 && quality > 0.56) {
      quality = Math.max(0.56, quality * 0.77);
      slowFrames = 0;
      stage.dataset.quality = quality.toFixed(2);
    }
    last = moving || sent ? time : 0;
    if (moving || sent) draw();
    else timeBefore = 0;
  }
  function draw() {
    if (!raf && onscreen && !disposed && !document.hidden)
      raf = requestAnimationFrame(frame);
  }
  function pulse() {
    stage.dataset.blink = "on";
    clearTimeout(delayed);
    delayed = setTimeout(
      () => delete stage.dataset.blink,
      reduced.matches ? 500 : 1750,
    );
    if (reduced.matches) return;
    started = performance.now();
    draw();
  }
  function reset() {
    started = -1;
    clearTimeout(delayed);
    delete stage.dataset.blink;
    draw();
  }
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      if (onscreen) draw();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    observer.observe(stage);
  } else {
    onscreen = true;
    draw();
  }
  function resizeScene() {
    voices.measure?.();
    draw();
  }
  if ("ResizeObserver" in window) {
    resize = new ResizeObserver(resizeScene);
    resize.observe(stage);
    if (voices.probe) resize.observe(voices.probe);
  } else window.addEventListener("resize", resizeScene, options);
  window.addEventListener("scroll", draw, { ...options, passive: true });
  window.visualViewport?.addEventListener("resize", resizeScene, options);
  matchMedia("(forced-colors: active)").addEventListener(
    "change",
    resizeScene,
    options,
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else {
        progress = -1;
        draw();
      }
    },
    options,
  );
  reduced.addEventListener(
    "change",
    () => {
      if (reduced.matches) {
        reset();
        presentVoices(0, false);
        delete stage.dataset.render;
        cleanup();
        journey.dataset.travel = "off";
      }
      progress = -1;
      draw();
    },
    options,
  );
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      // Preserve layout during context loss, especially when opening #chat.
      if (restorations < 1) e.preventDefault();
      delete stage.dataset.render;
      cleanup();
      gpuFailed = true;
      draw();
    },
    options,
  );
  window.addEventListener(
    "pagehide",
    (e) => {
      if (!e.persisted) dispose();
    },
    options,
  );
  window.addEventListener(
    "pageshow",
    () => {
      progress = -1;
      draw();
    },
    options,
  );
  document.addEventListener("cipher:pulse", pulse, options);
  document.addEventListener("cipher:reset", reset, options);
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      if (restorations++ >= 1) return;
      gpuFailed = false;
      progress = -1;
      draw();
    },
    options,
  );
  function dispose() {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    clearTimeout(delayed);
    observer?.disconnect();
    resize?.disconnect();
    controller.abort();
    atlasSerial++;
    atlas = null;
    cleanup();
  }
}
