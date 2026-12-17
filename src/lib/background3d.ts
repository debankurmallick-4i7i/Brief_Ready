import {
  BG_ANIM_STORAGE_KEY,
  getAnimationEnabled,
  saveAnimationEnabled,
} from './theme';

export { BG_ANIM_STORAGE_KEY, getAnimationEnabled, saveAnimationEnabled };
export const MORPH_DISTANCE_PX = 200;
export const MAX_TRAIL_SHAPES = 8;

export type ShapeKind = 'prism' | 'pyramid' | 'cube' | 'octahedron' | 'triangle';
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
  vertices: Vec3[]; // 8 canonical slots for smooth interpolation across shapes
  edges: [number, number][];
}

export const SHAPE_SEQUENCE: ShapeKind[] = ['cube', 'prism', 'pyramid', 'octahedron', 'triangle'];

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
