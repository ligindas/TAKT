// Aether optical study: original, editable procedural geometry; no engineering dimensions.
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from "./engine/three.module.js";

const V = (x, y, z) => new Vector3(x, y, z);
const perimeter = [
  [0.24, 0.2],
  [0.4, 0.41],
  [0.76, 0.49],
  [1.23, 0.51],
  [1.66, 0.47],
  [1.81, 0.32],
  [1.79, -0.08],
  [1.62, -0.36],
  [1.26, -0.53],
  [0.83, -0.52],
  [0.55, -0.37],
  [0.36, -0.1],
];
const spine = new CatmullRomCurve3(
  perimeter.map(([x, y]) => V(x, y, 0.23 - (0.13 * x * x) / 3)),
  true,
);

function surface(rows, cols, at, closeRows = false, clockwise = false) {
  const values = [],
    triangles = [];
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const point = at(i, j);
      values.push(point.x, point.y, point.z);
      if (!closeRows && i + 1 === rows) continue;
      const a = i * cols + j,
        b = i * cols + ((j + 1) % cols),
        c = ((i + 1) % rows) * cols + j,
        d = ((i + 1) % rows) * cols + ((j + 1) % cols);
      if (clockwise) triangles.push(a, b, c, c, b, d);
      else triangles.push(a, c, b, c, d, b);
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(values, 3));
  geo.setIndex(triangles);
  geo.computeVertexNormals();
  return geo;
}

function sweep(
  path,
  shape,
  { rings = 54, faces = 10, closed = false, axis = V(0, 0, 1) } = {},
) {
  return surface(
    rings,
    faces,
    (row, col) => {
      const t = row / (closed ? rings : rings - 1);
      const origin = path.getPoint(t);
      const tangent = path.getTangent(t);
      const normal = tangent.clone().cross(axis).normalize();
      const depth = normal.clone().cross(tangent).normalize();
      const a = (2 * Math.PI * col) / faces;
      const [width, thickness] = shape(t);
      return origin
        .addScaledVector(normal, width * Math.cos(a))
        .addScaledVector(depth, thickness * Math.sin(a));
    },
    closed,
  );
}

function glass() {
  const bands = 12,
    contour = 64;
  return surface(
    bands * 2 + 2,
    contour,
    (row, col) => {
      const front = row <= bands;
      const r = front ? row / bands : (2 * bands + 1 - row) / bands;
      const edge = spine.getPoint(col / contour);
      const center = V(1.02, -0.007, 0.172);
      const pos = center.lerp(edge, r * 0.972);
      pos.z += (1 - r * r) * (front ? 0.092 : 0.035) + (front ? 0.011 : -0.025);
      return pos;
    },
    false,
    true,
  );
}

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const node = new Mesh(geometry, material);
  node.position.set(x, y, z);
  node.castShadow = material.transmission !== 1;
  node.receiveShadow = true;
  return node;
}

function zCylinder(r1, r2, depth, n = 24) {
  return new CylinderGeometry(r1, r2, depth, n).rotateX(Math.PI / 2);
}

function addLegend() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.font = "400 34px monospace";
  ctx.fillStyle = "#a5b1a3";
  ctx.textBaseline = "middle";
  ctx.fillText("A E T H E R", 12, 33);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
}

export function makeProduct(fast) {
  const body = fast
    ? new MeshStandardMaterial({
        color: 0x19211d,
        roughness: 0.29,
        metalness: 0.34,
        envMapIntensity: 1.2,
      })
    : new MeshPhysicalMaterial({
        color: 0x151b18,
        roughness: 0.31,
        metalness: 0.27,
        clearcoat: 0.32,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.04,
      });
  const hinge = new MeshStandardMaterial({
    color: 0x7d8b83,
    metalness: 0.8,
    roughness: 0.21,
  });
  const inset = new MeshStandardMaterial({
    color: 0x161b18,
    metalness: 0.5,
    roughness: 0.38,
  });
  const soft = new MeshStandardMaterial({ color: 0x242b24, roughness: 0.74 });
  const accent = new MeshStandardMaterial({
    color: 0x6ba786,
    metalness: 0.38,
    roughness: 0.28,
  });
  // The light tier uses a reflective coating instead of a second
  // scene render pass. The full tier uses curved refractive glass.
  const lens = fast
    ? new MeshStandardMaterial({
        color: 0xa1b7ae,
        roughness: 0.09,
        metalness: 0.47,
        envMapIntensity: 1.38,
      })
    : new MeshPhysicalMaterial({
        color: 0xdcf1e7,
        roughness: 0.065,
        transmission: 1,
        thickness: 0.16,
        ior: 1.44,
        attenuationColor: 0x89bdae,
        attenuationDistance: 0.72,
        clearcoat: 0.64,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.24,
      });
  const iris = new MeshPhysicalMaterial({
    color: 0x122629,
    metalness: 0.27,
    roughness: 0.13,
    clearcoat: 0.9,
    envMapIntensity: 1.7,
  });
  const capGeo = new SphereGeometry(1, 16, 10);
  const wrap = new Group();

  for (const side of [1, -1]) {
    const assembly = new Group();
    assembly.scale.x = side;
    wrap.add(assembly);
    assembly.add(
      mesh(
        sweep(
          spine,
          (t) => [0.087 + 0.028 * Math.sin(t * 2 * Math.PI + 0.62), 0.095],
          { closed: true, rings: 70, faces: 12 },
        ),
        body,
      ),
    );
    assembly.add(mesh(glass(), lens));

    const arm = new CatmullRomCurve3([
      V(1.75, 0.34, 0.118),
      V(1.92, 0.345, -0.25),
      V(2.07, 0.27, -0.82),
      V(2.13, 0.14, -1.34),
      V(2.06, 0.02, -1.88),
      V(1.99, -0.13, -2.36),
      V(1.89, -0.29, -2.68),
      V(1.81, -0.37, -2.76),
    ]);
    const thickness = (t) => [
      0.13 * (1 - 0.43 * t) * (1 - Math.pow(t, 12) * 0.85),
      (0.107 - 0.052 * t) * (1 - Math.pow(t, 16) * 0.76),
    ];
    assembly.add(
      mesh(
        sweep(arm, thickness, { rings: 36, faces: 12, axis: V(1, 0, 0) }),
        body,
      ),
    );
    const tip = mesh(capGeo, soft, 1.817, -0.368, -2.754);
    tip.scale.set(0.021, 0.028, 0.052);
    tip.rotation.y = -0.63;
    tip.rotation.x = 0.55;
    assembly.add(tip);

    const mount = new CatmullRomCurve3([
      V(0.345, -0.09, 0.146),
      V(0.328, -0.14, 0.066),
      V(0.337, -0.165, 0.019),
    ]);
    assembly.add(
      mesh(
        sweep(mount, () => [0.042, 0.042], {
          rings: 12,
          faces: 8,
          axis: V(0, 1, 0),
        }),
        inset,
      ),
    );
    const pad = mesh(capGeo, soft, 0.344, -0.166, 0.021);
    pad.scale.set(0.053, 0.129, 0.054);
    pad.rotation.z = 0.51;
    assembly.add(pad);

    // Recessed hinge barrel and a flush fastener on the outside of each temple.
    const barrel = mesh(
      new CylinderGeometry(0.066, 0.066, 0.094, 28),
      inset,
      1.941,
      0.328,
      -0.27,
    );
    assembly.add(barrel);
    const screw = mesh(
      new CylinderGeometry(0.038, 0.038, 0.023, 24),
      hinge,
      2.033,
      0.348,
      -0.31,
    );
    screw.rotation.z = Math.PI / 2;
    const slot = mesh(
      new BoxGeometry(0.003, 0.051, 0.007),
      inset,
      2.046,
      0.348,
      -0.31,
    );
    slot.rotation.x = 0.68;
    assembly.add(screw, slot);

    if (side === 1) {
      const x = 1.754,
        y = 0.373;
      assembly.add(mesh(zCylinder(0.103, 0.09, 0.042, 40), inset, x, y, 0.223));
      assembly.add(
        mesh(zCylinder(0.079, 0.082, 0.012, 40), hinge, x, y, 0.252),
      );
      assembly.add(
        mesh(zCylinder(0.065, 0.065, 0.016, 36), inset, x, y, 0.265),
      );
      assembly.add(
        mesh(new TorusGeometry(0.051, 0.006, 8, 40), accent, x, y, 0.276),
      );
      const optic = mesh(capGeo, iris, x, y, 0.273);
      optic.scale.set(0.046, 0.046, 0.017);
      assembly.add(optic);
      const signal = mesh(capGeo, accent, 1.6, 0.474, 0.225);
      signal.scale.set(0.021, 0.011, 0.007);
      assembly.add(signal);
      const legend = mesh(
        new PlaneGeometry(0.43, 0.11),
        addLegend(),
        2.228,
        0.224,
        -1.19,
      );
      legend.rotation.set(0, Math.PI / 2, -0.17);
      assembly.add(legend);
    } else {
      const inlay = mesh(capGeo, hinge, 1.686, 0.448, 0.204);
      inlay.scale.set(0.033, 0.014, 0.013);
      assembly.add(inlay);
    }
  }

  const bridge = new CatmullRomCurve3([
    V(-0.36, 0.127, 0.165),
    V(-0.24, 0.21, 0.203),
    V(0, 0.248, 0.232),
    V(0.24, 0.21, 0.203),
    V(0.36, 0.127, 0.165),
  ]);
  wrap.add(
    mesh(
      sweep(bridge, (t) => [0.064 + 0.019 * Math.cos(2 * Math.PI * t), 0.091], {
        rings: 26,
        faces: 12,
      }),
      body,
    ),
  );
  return wrap;
}
