import { describe, expect, it } from 'vitest';
import {
  BG_ANIM_STORAGE_KEY,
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
});
