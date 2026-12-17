import { describe, expect, it } from 'vitest';
import {
  AMBIENT_SHAPES,
  ambientGeometry,
  ambientLifeFactor,
  ambientShapeCount,
  BG_ANIM_STORAGE_KEY,
  BURST_DURATION_SEC,
  burstAlpha,
  CURSOR_INTERACT_RADIUS_PX,
  detectConicType,
  getAnimationEnabled,
  interpolateVertices,
  MAX_TRAIL_SHAPES,
  MORPH_DISTANCE_PX,
  nextShapeAfter,
  project3D,
  rotate3D,
  saveAnimationEnabled,
  SHAPE_SEQUENCE,
  spawnAmbientShape,
  spawnBurstShape,
  stepAmbientShapes,
  stepBurstShapes,
} from '../src/lib/background3d.js';

describe('interactive 3D background math & preferences', () => {
  it('projects rotated 3D points cleanly to 2D canvas coordinates', () => {
    const p = { x: 1, y: 0, z: 0 };
    const rot = rotate3D(p, 0, Math.PI / 2, 0);
    expect(rot.x).toBeCloseTo(0, 4);
    expect(rot.z).toBeCloseTo(-1, 4);

    const projected = project3D({ x: 1, y: -1, z: 0 }, 500, 300, 40, 4);
    expect(projected).toEqual({ x: 540, y: 260 });
  });

  it('cycles and smoothly interpolates all 5 polyhedra across ~200px morph threshold', () => {
    expect(MORPH_DISTANCE_PX).toBe(200);
    expect(MAX_TRAIL_SHAPES).toBe(8);
    expect(SHAPE_SEQUENCE).toEqual(['cube', 'prism', 'pyramid', 'octahedron', 'triangle']);

    let current = SHAPE_SEQUENCE[0];
    const visited = [current];
    for (let i = 0; i < 4; i++) {
      current = nextShapeAfter(current);
      visited.push(current);
    }
    expect(visited).toEqual(SHAPE_SEQUENCE);
    expect(nextShapeAfter('triangle')).toBe('cube');

    const start = interpolateVertices('cube', 'pyramid', 0);
    const mid = interpolateVertices('cube', 'pyramid', 0.5);
    const end = interpolateVertices('cube', 'pyramid', 1);
    expect(start[4].x).toBe(-1);
    expect(end[4].x).toBe(0);
    expect(mid[4].x).toBe(-0.5);
  });

  it('detects circular/elliptical loops, open parabola arcs, and sharp hyperbola V-turns', () => {
    // Circular arc loop
    const circlePts = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 14) * Math.PI * 1.9;
      return { x: 200 + Math.cos(a) * 60, y: 200 + Math.sin(a) * 60 };
    });
    expect(detectConicType(circlePts)).toBe('circle');

    // Stretched ellipse loop
    const ellipsePts = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 14) * Math.PI * 1.9;
      return { x: 200 + Math.cos(a) * 110, y: 200 + Math.sin(a) * 45 };
    });
    expect(detectConicType(ellipsePts)).toBe('ellipse');

    // Open parabola curve
    const parabolaPts = Array.from({ length: 10 }, (_, i) => {
      const t = (i - 4.5) * 14;
      return { x: 200 + t, y: 200 + (t * t) / 40 };
    });
    expect(detectConicType(parabolaPts)).toBe('parabola');

    // Sharp V-turn (hyperbola)
    const vPts = [
      { x: 100, y: 100 },
      { x: 120, y: 125 },
      { x: 140, y: 150 },
      { x: 160, y: 175 },
      { x: 185, y: 145 },
      { x: 210, y: 115 },
      { x: 235, y: 85 },
    ];
    expect(detectConicType(vPts)).toBe('hyperbola');
  });

  it('remembers dark background animation on/off preference in storage', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    expect(getAnimationEnabled(storage)).toBe(true);
    saveAnimationEnabled(false, storage);
    expect(store.get(BG_ANIM_STORAGE_KEY)).toBe('off');
    expect(getAnimationEnabled(storage)).toBe(false);
    saveAnimationEnabled(true, storage);
    expect(getAnimationEnabled(storage)).toBe(true);
  });

  it('spawns 18-25 desktop / 6-8 mobile ambient shapes across all 8 geometries with depth-scaled opacity and size', () => {
    expect(AMBIENT_SHAPES).toEqual([
      'cube', 'prism', 'pyramid', 'octahedron', 'triangle', 'circle', 'ellipse', 'cone',
    ]);
    for (const kind of AMBIENT_SHAPES) {
      const g = ambientGeometry(kind);
      expect(g.vertices.length).toBeGreaterThanOrEqual(3);
      expect(g.edges.length).toBeGreaterThanOrEqual(3);
      for (const [a, b] of g.edges) {
        expect(a).toBeGreaterThanOrEqual(0);
        expect(b).toBeLessThan(g.vertices.length);
      }
    }

    for (let i = 0; i <= 10; i++) {
      const r = i / 11;
      const d = ambientShapeCount(1366, () => r);
      const m = ambientShapeCount(390, () => r);
      expect(d).toBeGreaterThanOrEqual(18);
      expect(d).toBeLessThanOrEqual(25);
      expect(m).toBeGreaterThanOrEqual(6);
      expect(m).toBeLessThanOrEqual(8);
    }

    // Far (depth ~ 0.1) vs near (depth ~ 0.9) scaling & 0.25..0.55 alpha range
    const farSeq = [0.1, 0.2, 0.1, 0.5, 0.1, 0.5, 0.5, 0.2, 0.2, 0.3, 0.7, 0.4, 0.6, 0.5, 0.5];
    let fi = 0;
    const farShape = spawnAmbientShape(1366, 768, true, () => farSeq[fi++ % farSeq.length]);
    const nearSeq = [0.9, 0.2, 0.9, 0.5, 0.1, 0.5, 0.5, 0.2, 0.2, 0.3, 0.7, 0.4, 0.6, 0.5, 0.5];
    let ni = 0;
    const nearShape = spawnAmbientShape(1366, 768, true, () => nearSeq[ni++ % nearSeq.length]);

    expect(farShape.baseAlpha).toBeCloseTo(0.28, 2);
    expect(nearShape.baseAlpha).toBeCloseTo(0.52, 2);
    expect(nearShape.baseScale).toBeGreaterThan(farShape.baseScale);
    expect(ambientLifeFactor(farShape)).toBe(1);
    expect(['129, 140, 248', '34, 211, 238']).toContain(farShape.color);
  });

  it('moves continuously without cursor, respawns faded shapes, and reacts/pushes back within 180px of cursor', () => {
    expect(CURSOR_INTERACT_RADIUS_PX).toBe(180);
    const sNear = spawnAmbientShape(1366, 768, true, () => 0.15);
    sNear.x = 200;
    sNear.y = 300;
    const sFar = spawnAmbientShape(1366, 768, true, () => 0.85);
    sFar.x = 1100;
    sFar.y = 300;
    const list = [sNear, sFar];

    const startRx = sNear.rx;
    const startX = sNear.x;

    // Step without cursor: still drifts & rotates
    stepAmbientShapes(list, { dtSec: 0.1, width: 1366, height: 768, pointerX: null, pointerY: null });
    expect(sNear.rx).not.toBe(startRx);
    expect(sNear.x).not.toBe(startX);

    // Move cursor to (120, 300) -> within 180px of sNear (pushed right, grows/brightens, tilts)
    stepAmbientShapes(list, { dtSec: 0.1, width: 1366, height: 768, pointerX: 120, pointerY: 300 });
    expect(sNear.hoverBoost).toBeGreaterThan(0.1);
    expect(sNear.offsetX).toBeGreaterThan(0);
    expect(sNear.tiltY).toBeLessThan(0);
    expect(sFar.hoverBoost).toBe(0);

    // Remove cursor: offset relaxes smoothly back toward 0
    const pushedOffset = sNear.offsetX;
    stepAmbientShapes(list, { dtSec: 0.3, width: 1366, height: 768, pointerX: null, pointerY: null });
    expect(sNear.offsetX).toBeLessThan(pushedOffset);
    expect(sNear.hoverBoost).toBeLessThan(0.1);

    // Expire shape lifetime: respawns a fresh shape with age 0
    sNear.age = sNear.maxLife - 0.01;
    stepAmbientShapes(list, { dtSec: 0.05, width: 1366, height: 768, pointerX: null, pointerY: null });
    expect(list[0]).not.toBe(sNear);
    expect(list[0].age).toBe(0);
  });

  it('spawns tap/click burst shapes at target coordinates that rotate and fade out in ~3 seconds', () => {
    expect(BURST_DURATION_SEC).toBe(3.0);
    const b = spawnBurstShape(180, 420, () => 0.4);
    expect(b.x).toBe(180);
    expect(b.y).toBe(420);
    expect(b.age).toBe(0);
    expect(burstAlpha(b)).toBeCloseTo(0.78, 2);

    const bursts = [b];
    const startRx = b.rx;
    stepBurstShapes(bursts, 1.5);
    expect(bursts).toHaveLength(1);
    expect(b.rx).not.toBe(startRx);
    expect(burstAlpha(b)).toBeGreaterThan(0.1);
    expect(burstAlpha(b)).toBeLessThan(0.5);

    stepBurstShapes(bursts, 1.6);
    expect(bursts).toHaveLength(0);
  });
});
