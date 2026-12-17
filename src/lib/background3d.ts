import {
  BG_ANIM_STORAGE_KEY,
  getAnimationEnabled,
  saveAnimationEnabled,
} from './theme';

export { BG_ANIM_STORAGE_KEY, getAnimationEnabled, saveAnimationEnabled };
export const MORPH_DISTANCE_PX = 200;
export const MAX_TRAIL_SHAPES = 8;
export const CURSOR_INTERACT_RADIUS_PX = 180;
export const BURST_DURATION_SEC = 3.0;
export const MAX_BURST_SHAPES = 16;

export type ShapeKind = 'prism' | 'pyramid' | 'cube' | 'octahedron' | 'triangle';
export type AmbientShapeKind = ShapeKind | 'circle' | 'ellipse' | 'cone';
export type AmbientColor = '129, 140, 248' | '34, 211, 238';
export type ConicKind = 'circle' | 'ellipse' | 'parabola' | 'hyperbola' | null;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ShapeDef {
  vertices: Vec3[]; // 8 canonical slots for smooth interpolation across polyhedra
  edges: [number, number][];
}

export interface WireframeDef {
  vertices: Vec3[];
  edges: [number, number][];
}

export interface AmbientShapeState {
  kind: AmbientShapeKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  offsetX: number;
  offsetY: number;
  depth: number; // 0 (far) .. 1 (near)
  baseScale: number;
  baseAlpha: number; // 0.25 .. 0.55 scaled by depth
  lineWidth: number;
  color: AmbientColor;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  tiltX: number;
  tiltY: number;
  hoverBoost: number; // 0 .. 1 when cursor within 180px
  age: number;
  fadeInSec: number;
  fadeOutSec: number;
  maxLife: number;
}

export const SHAPE_SEQUENCE: ShapeKind[] = ['cube', 'prism', 'pyramid', 'octahedron', 'triangle'];
export const AMBIENT_SHAPES: AmbientShapeKind[] = [
  'cube',
  'prism',
  'pyramid',
  'octahedron',
  'triangle',
  'circle',
  'ellipse',
  'cone',
];

const R = 1;
const Y = 0.85;

// 8-slot parameterization lets any shape smoothly morph its vertices into any next shape.
export const SHAPES: Record<ShapeKind, ShapeDef> = {
  cube: {
    vertices: [
      { x: -R, y: Y, z: -R },
      { x: R, y: Y, z: -R },
      { x: R, y: Y, z: R },
      { x: -R, y: Y, z: R },
      { x: -R, y: -Y, z: -R },
      { x: R, y: -Y, z: -R },
      { x: R, y: -Y, z: R },
      { x: -R, y: -Y, z: R },
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ],
  },
  prism: {
    vertices: [
      { x: 0, y: Y, z: -1.1 },
      { x: 1.0, y: Y, z: 0.7 },
      { x: -1.0, y: Y, z: 0.7 },
      { x: -1.0, y: Y, z: 0.7 },
      { x: 0, y: -Y, z: -1.1 },
      { x: 1.0, y: -Y, z: 0.7 },
      { x: -1.0, y: -Y, z: 0.7 },
      { x: -1.0, y: -Y, z: 0.7 },
    ],
    edges: [
      [0, 1], [1, 2], [2, 0],
      [4, 5], [5, 6], [6, 4],
      [0, 4], [1, 5], [2, 6],
    ],
  },
  pyramid: {
    vertices: [
      { x: -R, y: Y, z: -R },
      { x: R, y: Y, z: -R },
      { x: R, y: Y, z: R },
      { x: -R, y: Y, z: R },
      { x: 0, y: -1.15, z: 0 },
      { x: 0, y: -1.15, z: 0 },
      { x: 0, y: -1.15, z: 0 },
      { x: 0, y: -1.15, z: 0 },
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [0, 4], [1, 4], [2, 4], [3, 4],
    ],
  },
  octahedron: {
    vertices: [
      { x: 0, y: 0, z: -1.2 },
      { x: 1.2, y: 0, z: 0 },
      { x: 0, y: 0, z: 1.2 },
      { x: -1.2, y: 0, z: 0 },
      { x: 0, y: -1.2, z: 0 },
      { x: 0, y: -1.2, z: 0 },
      { x: 0, y: 1.2, z: 0 },
      { x: 0, y: 1.2, z: 0 },
    ],
    edges: [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [0, 4], [1, 4], [2, 4], [3, 4],
      [0, 6], [1, 6], [2, 6], [3, 6],
    ],
  },
  triangle: {
    // 3D triangular pyramid (tetrahedron) so it remains expressive under X/Y/Z rotation
    vertices: [
      { x: 0, y: Y, z: -1.1 },
      { x: 1.05, y: Y, z: 0.75 },
      { x: -1.05, y: Y, z: 0.75 },
      { x: -1.05, y: Y, z: 0.75 },
      { x: 0, y: -1.15, z: 0 },
      { x: 0, y: -1.15, z: 0 },
      { x: 0, y: -1.15, z: 0 },
      { x: 0, y: -1.15, z: 0 },
    ],
    edges: [
      [0, 1], [1, 2], [2, 0],
      [0, 4], [1, 4], [2, 4],
    ],
  },
};

export function rotate3D(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  // X rotation
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y1 = v.y * cx - v.z * sx;
  const z1 = v.y * sx + v.z * cx;
  const x1 = v.x;

  // Y rotation
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x1 * cy + z1 * sy;
  const z2 = -x1 * sy + z1 * cy;
  const y2 = y1;

  // Z rotation
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return {
    x: x2 * cz - y2 * sz,
    y: x2 * sz + y2 * cz,
    z: z2,
  };
}

export function project3D(
  v: Vec3,
  centerX: number,
  centerY: number,
  scale: number,
  cameraDistance = 4.2,
): Point2D {
  const denom = Math.max(0.6, cameraDistance - v.z);
  const factor = (cameraDistance / denom) * scale;
  return {
    x: centerX + v.x * factor,
    y: centerY + v.y * factor,
  };
}

export function interpolateVertices(from: ShapeKind, to: ShapeKind, t: number): Vec3[] {
  const clamped = Math.max(0, Math.min(1, t));
  const smooth = clamped * clamped * (3 - 2 * clamped);
  const a = SHAPES[from].vertices;
  const b = SHAPES[to].vertices;
  return a.map((va, i) => {
    const vb = b[i];
    return {
      x: va.x + (vb.x - va.x) * smooth,
      y: va.y + (vb.y - va.y) * smooth,
      z: va.z + (vb.z - va.z) * smooth,
    };
  });
}

/**
 * Classify recent 2D cursor path geometry into a conic section:
 * - Sharp V-turn reversal -> 'hyperbola'
 * - Circular / elliptical loop -> 'circle' or 'ellipse'
 * - Smooth open U/arc curve -> 'parabola'
 */
export function detectConicType(points: readonly Point2D[]): ConicKind {
  if (points.length < 6) return null;

  // Build filtered movement vectors ignoring micro jitter (< 4px).
  const segs: Point2D[] = [];
  let prev = points[0];
  let pathLength = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - prev.x;
    const dy = points[i].y - prev.y;
    const len = Math.hypot(dx, dy);
    if (len >= 4) {
      segs.push({ x: dx, y: dy });
      pathLength += len;
      prev = points[i];
    }
  }
  if (segs.length < 3 || pathLength < 40) return null;

  // Detect sharp V-shaped reversal between adjacent legs or multi-step legs.
  let maxReversalScore = 0;
  for (let i = 0; i < segs.length - 1; i++) {
    const a = segs[i];
    const b = segs[i + 1];
    const la = Math.hypot(a.x, a.y);
    const lb = Math.hypot(b.x, b.y);
    const dot = (a.x * b.x + a.y * b.y) / (la * lb);
    if (dot < -0.1 && la >= 10 && lb >= 10) {
      maxReversalScore = Math.max(maxReversalScore, -dot);
    }
  }
  if (maxReversalScore > 0.1) return 'hyperbola';

  // Compute cumulative signed turn and bounding aspect ratio.
  let sumSignedTurn = 0;
  let sameSignCount = 0;
  let prevSign = 0;
  for (let i = 0; i < segs.length - 1; i++) {
    const a = segs[i];
    const b = segs[i + 1];
    const cross = a.x * b.y - a.y * b.x;
    const dot = a.x * b.x + a.y * b.y;
    const ang = Math.atan2(cross, dot);
    sumSignedTurn += ang;
    const sign = ang > 0.03 ? 1 : ang < -0.03 ? -1 : 0;
    if (sign !== 0) {
      if (prevSign === 0 || sign === prevSign) sameSignCount++;
      prevSign = sign;
    }
  }

  const totalTurn = Math.abs(sumSignedTurn);
  const start = points[0];
  const end = points[points.length - 1];
  const chord = Math.hypot(end.x - start.x, end.y - start.y);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  const aspect = Math.max(w, h) / Math.min(w, h);

  // Closed loop (circle / ellipse): total tangent turn exceeds ~190 deg (π for a parabola) and ends near start.
  if (totalTurn >= 3.3 && sameSignCount >= segs.length - 2 && chord < pathLength * 0.48) {
    return aspect <= 1.35 ? 'circle' : 'ellipse';
  }

  // Smooth open arc curve with clear deflection and no sharp vertex flip.
  if (totalTurn >= 0.85 && sameSignCount >= 2) {
    return 'parabola';
  }

  return null;
}

export function nextShapeAfter(current: ShapeKind): ShapeKind {
  const idx = SHAPE_SEQUENCE.indexOf(current);
  return SHAPE_SEQUENCE[(idx + 1) % SHAPE_SEQUENCE.length];
}

function buildRingDef(rx: number, ry: number, segments: number): WireframeDef {
  const vertices: Vec3[] = [];
  const edges: [number, number][] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    vertices.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry, z: 0 });
    edges.push([i, (i + 1) % segments]);
  }
  return { vertices, edges };
}

function buildConeDef(radius = 1.0, height = 1.9, segments = 14): WireframeDef {
  const halfH = height / 2;
  const vertices: Vec3[] = [{ x: 0, y: -halfH, z: 0 }]; // apex at index 0
  const edges: [number, number][] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    vertices.push({ x: Math.cos(a) * radius, y: halfH, z: Math.sin(a) * radius });
    const curr = i + 1;
    const next = ((i + 1) % segments) + 1;
    edges.push([curr, next]);
    if (i % 2 === 0) edges.push([0, curr]);
  }
  return { vertices, edges };
}

const EXTRA_GEOMETRIES: Record<'circle' | 'ellipse' | 'cone', WireframeDef> = {
  circle: buildRingDef(1.05, 1.05, 22),
  ellipse: buildRingDef(1.28, 0.68, 22),
  cone: buildConeDef(1.0, 1.9, 14),
};

export function ambientGeometry(kind: AmbientShapeKind): WireframeDef {
  if (kind === 'circle' || kind === 'ellipse' || kind === 'cone') {
    return EXTRA_GEOMETRIES[kind];
  }
  return SHAPES[kind];
}

export function ambientShapeCount(viewportWidth: number, rand: () => number = Math.random): number {
  const [min, max] = viewportWidth < 640 ? [6, 8] : [18, 25];
  return min + Math.floor(rand() * (max - min + 1));
}

function pickSideX(viewportWidth: number, rand: () => number): number {
  // Keep 82% of shapes in left/right outer margins so sides stay lively without crowding center tiles.
  const marginZone = viewportWidth < 640 ? 0.22 : viewportWidth < 1024 ? 0.2 : 0.24;
  const roll = rand();
  if (roll < 0.41) {
    return (0.03 + rand() * Math.max(0.08, marginZone - 0.03)) * viewportWidth;
  }
  if (roll < 0.82) {
    return (1 - marginZone + rand() * Math.max(0.08, marginZone - 0.03)) * viewportWidth;
  }
  return (0.24 + rand() * 0.52) * viewportWidth;
}

export function spawnAmbientShape(
  viewportWidth: number,
  viewportHeight: number,
  initial = false,
  rand: () => number = Math.random,
): AmbientShapeState {
  const depth = Math.max(0, Math.min(1, rand()));
  const kind = AMBIENT_SHAPES[Math.floor(rand() * AMBIENT_SHAPES.length) % AMBIENT_SHAPES.length];
  const color: AmbientColor = rand() < 0.55 ? '129, 140, 248' : '34, 211, 238';
  const viewportScale = viewportWidth < 640 ? 0.78 : 1;
  const baseScale = (12 + depth * 22) * (0.9 + rand() * 0.25) * viewportScale;
  const baseAlpha = 0.25 + depth * 0.3; // 0.25 (far) .. 0.55 (near)
  const lineWidth = 0.85 + depth * 0.55;

  const x = pickSideX(viewportWidth, rand);
  const y = (0.06 + rand() * 0.88) * viewportHeight;

  const speed = 5 + depth * 12;
  const driftAngle = rand() * Math.PI * 2;
  const vx = Math.cos(driftAngle) * speed;
  const vy = Math.sin(driftAngle) * speed;

  // Random 3D rotation axis projected to per-axis angular speeds (faster when varied).
  const ax = rand() * 2 - 1;
  const ay = rand() * 2 - 1;
  const az = rand() * 2 - 1;
  const norm = Math.hypot(ax, ay, az) || 1;
  const spinMag = 0.22 + rand() * 0.42;

  const fadeInSec = 1.4;
  const fadeOutSec = 1.8;
  const maxLife = 12 + rand() * 12;
  const age = initial ? fadeInSec + rand() * Math.max(1, maxLife - fadeInSec - fadeOutSec - 1) : 0;

  return {
    kind,
    x,
    y,
    vx,
    vy,
    offsetX: 0,
    offsetY: 0,
    depth,
    baseScale,
    baseAlpha,
    lineWidth,
    color,
    rx: rand() * Math.PI * 2,
    ry: rand() * Math.PI * 2,
    rz: rand() * Math.PI * 2,
    vrx: (ax / norm) * spinMag,
    vry: (ay / norm) * spinMag,
    vrz: (az / norm) * spinMag,
    tiltX: 0,
    tiltY: 0,
    hoverBoost: 0,
    age,
    fadeInSec,
    fadeOutSec,
    maxLife,
  };
}

export function ambientLifeFactor(shape: Pick<AmbientShapeState, 'age' | 'fadeInSec' | 'fadeOutSec' | 'maxLife'>): number {
  if (shape.age <= 0 || shape.age >= shape.maxLife) return 0;
  if (shape.age < shape.fadeInSec) return Math.min(1, shape.age / shape.fadeInSec);
  const remaining = shape.maxLife - shape.age;
  if (remaining < shape.fadeOutSec) return Math.max(0, remaining / shape.fadeOutSec);
  return 1;
}

export interface StepAmbientParams {
  dtSec: number;
  width: number;
  height: number;
  pointerX: number | null;
  pointerY: number | null;
  cursorRadiusPx?: number;
  rand?: () => number;
}

export function stepAmbientShapes(shapes: AmbientShapeState[], params: StepAmbientParams): void {
  const { dtSec, width, height, pointerX, pointerY } = params;
  const radius = params.cursorRadiusPx ?? CURSOR_INTERACT_RADIUS_PX;
  const rand = params.rand ?? Math.random;
  const damp = Math.pow(0.06, dtSec);

  for (let i = 0; i < shapes.length; i++) {
    const s = shapes[i];
    s.age += dtSec;
    if (s.age >= s.maxLife) {
      shapes[i] = spawnAmbientShape(width, height, false, rand);
      continue;
    }

    s.x += s.vx * dtSec;
    s.y += s.vy * dtSec;

    // Bounce gently off viewport edges so ambient shapes stay visible on screen.
    const pad = 28;
    if (s.x < pad) {
      s.x = pad;
      s.vx = Math.abs(s.vx);
    } else if (s.x > width - pad) {
      s.x = width - pad;
      s.vx = -Math.abs(s.vx);
    }
    if (s.y < pad) {
      s.y = pad;
      s.vy = Math.abs(s.vy);
    } else if (s.y > height - pad) {
      s.y = height - pad;
      s.vy = -Math.abs(s.vy);
    }

    s.rx += s.vrx * dtSec;
    s.ry += s.vry * dtSec;
    s.rz += s.vrz * dtSec;

    // Always let offset return smoothly toward zero when away from cursor.
    s.offsetX *= damp;
    s.offsetY *= damp;

    let targetBoost = 0;
    let targetTiltX = 0;
    let targetTiltY = 0;

    if (pointerX !== null && pointerY !== null) {
      const renderX = s.x + s.offsetX;
      const renderY = s.y + s.offsetY;
      const dx = renderX - pointerX;
      const dy = renderY - pointerY;
      const dist = Math.hypot(dx, dy);

      if (dist < radius) {
        const proximity = 1 - dist / radius;
        const eased = proximity * proximity * (3 - 2 * proximity);
        targetBoost = eased;

        // Tilt subtly toward the cursor vector.
        targetTiltY = Math.max(-0.55, Math.min(0.55, (-dx / radius) * 0.55));
        targetTiltX = Math.max(-0.55, Math.min(0.55, (dy / radius) * 0.55));

        // Push gently aside along vector away from cursor.
        const nx = dist > 1 ? dx / dist : 1;
        const ny = dist > 1 ? dy / dist : 0;
        const pushStep = eased * 135 * dtSec;
        s.offsetX = Math.max(-64, Math.min(64, s.offsetX + nx * pushStep));
        s.offsetY = Math.max(-64, Math.min(64, s.offsetY + ny * pushStep));
      }
    }

    const lerpRate = Math.min(1, dtSec * 8);
    s.hoverBoost += (targetBoost - s.hoverBoost) * lerpRate;
    s.tiltX += (targetTiltX - s.tiltX) * lerpRate;
    s.tiltY += (targetTiltY - s.tiltY) * lerpRate;
  }
}

export interface BurstShapeState {
  kind: AmbientShapeKind;
  x: number;
  y: number;
  baseScale: number;
  initialAlpha: number;
  color: AmbientColor;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  age: number;
  maxLife: number;
}

export function spawnBurstShape(
  x: number,
  y: number,
  rand: () => number = Math.random,
): BurstShapeState {
  const kind = AMBIENT_SHAPES[Math.floor(rand() * AMBIENT_SHAPES.length) % AMBIENT_SHAPES.length];
  const color: AmbientColor = rand() < 0.55 ? '129, 140, 248' : '34, 211, 238';
  const ax = rand() * 2 - 1;
  const ay = rand() * 2 - 1;
  const az = rand() * 2 - 1;
  const norm = Math.hypot(ax, ay, az) || 1;
  const spinMag = 0.85 + rand() * 0.65;

  return {
    kind,
    x,
    y,
    baseScale: 24 + rand() * 8,
    initialAlpha: 0.78,
    color,
    rx: rand() * Math.PI * 2,
    ry: rand() * Math.PI * 2,
    rz: rand() * Math.PI * 2,
    vrx: (ax / norm) * spinMag,
    vry: (ay / norm) * spinMag,
    vrz: (az / norm) * spinMag,
    age: 0,
    maxLife: BURST_DURATION_SEC,
  };
}

export function burstAlpha(b: Pick<BurstShapeState, 'initialAlpha' | 'age' | 'maxLife'>): number {
  if (b.age >= b.maxLife || b.maxLife <= 0) return 0;
  const t = Math.max(0, 1 - b.age / b.maxLife);
  return b.initialAlpha * Math.pow(t, 1.35);
}

export function stepBurstShapes(bursts: BurstShapeState[], dtSec: number): void {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.age += dtSec;
    if (b.age >= b.maxLife) {
      bursts.splice(i, 1);
      continue;
    }
    b.rx += b.vrx * dtSec;
    b.ry += b.vry * dtSec;
    b.rz += b.vrz * dtSec;
  }
}
