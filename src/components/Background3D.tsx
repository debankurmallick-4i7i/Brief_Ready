import { useEffect, useRef } from 'react';
import {
  ambientGeometry,
  ambientLifeFactor,
  ambientShapeCount,
  burstAlpha,
  detectConicType,
  interpolateVertices,
  MAX_BURST_SHAPES,
  MAX_TRAIL_SHAPES,
  MORPH_DISTANCE_PX,
  nextShapeAfter,
  project3D,
  rotate3D,
  SHAPES,
  spawnAmbientShape,
  spawnBurstShape,
  stepAmbientShapes,
  stepBurstShapes,
  type AmbientShapeState,
  type BurstShapeState,
  type ConicKind,
  type Point2D,
  type ShapeKind,
  type Vec3,
} from '../lib/background3d';

interface TrailSnapshot {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rz: number;
  from: ShapeKind;
  to: ShapeKind;
  morphT: number;
  alpha: number;
  scale: number;
}

function isOverContent(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      '.ui-card, .ui-tile, header, footer, button, input, textarea, select, a, label, [role="dialog"], details',
    ),
  );
}

function drawWireframe(
  ctx: CanvasRenderingContext2D,
  vertices: Vec3[],
  edges: [number, number][],
  cx: number,
  cy: number,
  scale: number,
  rx: number,
  ry: number,
  rz: number,
  alpha: number,
  strokeRgb: string,
  lineWidth: number,
  glowBoost = 0,
) {
  if (alpha <= 0.005) return;
  const projected = vertices.map((v) => project3D(rotate3D(v, rx, ry, rz), cx, cy, scale));

  ctx.save();
  if (glowBoost > 0.04) {
    ctx.shadowColor = `rgba(${strokeRgb}, ${(glowBoost * 0.85).toFixed(3)})`;
    ctx.shadowBlur = 8 + glowBoost * 16;
  }
  ctx.strokeStyle = `rgba(${strokeRgb}, ${alpha.toFixed(3)})`;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (const [a, b] of edges) {
    const pa = projected[a];
    const pb = projected[b];
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMorphShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  rx: number,
  ry: number,
  rz: number,
  from: ShapeKind,
  to: ShapeKind,
  morphT: number,
  alpha: number,
  strokeRgb: string,
  lineWidth = 1.15,
) {
  if (alpha <= 0.005) return;
  const verts = interpolateVertices(from, to, morphT).map((v) =>
    project3D(rotate3D(v, rx, ry, rz), cx, cy, scale),
  );

  const drawEdges = (edges: [number, number][], edgeAlpha: number) => {
    if (edgeAlpha <= 0.005) return;
    ctx.strokeStyle = `rgba(${strokeRgb}, ${edgeAlpha.toFixed(3)})`;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    for (const [a, b] of edges) {
      const pa = verts[a];
      const pb = verts[b];
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
    }
    ctx.stroke();
  };

  if (from === to || morphT <= 0.01) {
    drawEdges(SHAPES[from].edges, alpha);
  } else if (morphT >= 0.99) {
    drawEdges(SHAPES[to].edges, alpha);
  } else {
    drawEdges(SHAPES[from].edges, alpha * (1 - morphT * 0.85));
    drawEdges(SHAPES[to].edges, alpha * Math.min(1, morphT * 1.15));
  }
}

/** Draw a faint 3D wireframe cone with the matched conic section cut through it. */
function drawConicSection(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  kind: ConicKind,
  rot: number,
  alpha: number,
) {
  if (!kind || alpha <= 0.008) return;
  const rx = 0.42;
  const ry = rot;
  const rz = 0.14;
  const coneRadius = 1.05;
  const coneHalfH = 1.15;
  const steps = 12;
  const scale = 34;

  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(148, 163, 184, ${(alpha * 0.45).toFixed(3)})`;
  ctx.beginPath();

  const drawNappe = (sign: 1 | -1) => {
    const apex = project3D(rotate3D({ x: 0, y: -coneHalfH * 0.25 * sign, z: 0 }, rx, ry, rz), cx, cy, scale);
    const rimPts: Point2D[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const p3: Vec3 = {
        x: Math.cos(a) * coneRadius,
        y: coneHalfH * sign,
        z: Math.sin(a) * coneRadius,
      };
      const p2 = project3D(rotate3D(p3, rx, ry, rz), cx, cy, scale);
      rimPts.push(p2);
      if (i % 2 === 0 && i < steps) {
        ctx.moveTo(apex.x, apex.y);
        ctx.lineTo(p2.x, p2.y);
      }
    }
    for (let i = 0; i < rimPts.length; i++) {
      if (i === 0) ctx.moveTo(rimPts[i].x, rimPts[i].y);
      else ctx.lineTo(rimPts[i].x, rimPts[i].y);
    }
  };

  drawNappe(1);
  if (kind === 'hyperbola') drawNappe(-1);
  ctx.stroke();

  ctx.strokeStyle = `rgba(129, 140, 248, ${(alpha * 0.95).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();

  if (kind === 'circle' || kind === 'ellipse') {
    const tilt = kind === 'circle' ? 0 : 0.34;
    const baseY = 0.52;
    const rxSlice = 0.62;
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const p3: Vec3 = {
        x: Math.cos(a) * rxSlice,
        y: baseY + Math.sin(a) * tilt * rxSlice,
        z: Math.sin(a) * rxSlice,
      };
      const p2 = project3D(rotate3D(p3, rx, ry, rz), cx, cy, scale);
      if (i === 0) ctx.moveTo(p2.x, p2.y);
      else ctx.lineTo(p2.x, p2.y);
    }
  } else if (kind === 'parabola') {
    for (let i = -10; i <= 10; i++) {
      const t = i / 10;
      const p3: Vec3 = {
        x: t * 0.78,
        y: 0.15 + t * t * 0.85,
        z: -0.22 + t * t * 0.4,
      };
      const p2 = project3D(rotate3D(p3, rx, ry, rz), cx, cy, scale);
      if (i === -10) ctx.moveTo(p2.x, p2.y);
      else ctx.lineTo(p2.x, p2.y);
    }
  } else if (kind === 'hyperbola') {
    for (const branch of [1, -1] as const) {
      for (let i = -8; i <= 8; i++) {
        const t = i / 8;
        const p3: Vec3 = {
          x: t * 0.7,
          y: branch * (0.28 + Math.hypot(t * 0.7, 0.32) * 0.85),
          z: 0.35 * branch,
        };
        const p2 = project3D(rotate3D(p3, rx, ry, rz), cx, cy, scale);
        if (i === -8) ctx.moveTo(p2.x, p2.y);
        else ctx.lineTo(p2.x, p2.y);
      }
    }
  }

  ctx.stroke();
  ctx.restore();
}

export function Background3D({ enabled }: { enabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const buildShapes = (w: number, h: number): AmbientShapeState[] => {
      const count = ambientShapeCount(w);
      return Array.from({ length: count }, () => spawnAmbientShape(w, h, true));
    };

    let ambientShapes: AmbientShapeState[] = buildShapes(width, height);
    let wasMobile = width < 640;

    const drawAmbientField = () => {
      // Draw far shapes first, near/hovered shapes on top.
      const sorted = [...ambientShapes].sort(
        (a, b) => a.depth + a.hoverBoost * 0.5 - (b.depth + b.hoverBoost * 0.5),
      );
      for (const s of sorted) {
        const life = ambientLifeFactor(s);
        if (life <= 0.005) continue;
        const boost = s.hoverBoost;
        const scale = s.baseScale * (1 + boost * 0.58);
        const alpha = Math.min(0.92, s.baseAlpha * (1 + boost * 0.85)) * life;
        const lineWidth = s.lineWidth + boost * 0.7;
        const geom = ambientGeometry(s.kind);
        drawWireframe(
          ctx,
          geom.vertices,
          geom.edges,
          s.x + s.offsetX,
          s.y + s.offsetY,
          scale,
          s.rx + s.tiltX,
          s.ry + s.tiltY,
          s.rz,
          alpha,
          s.color,
          lineWidth,
          boost,
        );
      }
    };

    const resize = () => {
      const prevW = width || window.innerWidth;
      const prevH = height || window.innerHeight;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = width < 640;
      if (isMobile !== wasMobile) {
        wasMobile = isMobile;
        ambientShapes = buildShapes(width, height);
      } else if (prevW > 0 && prevH > 0) {
        const sx = width / prevW;
        const sy = height / prevH;
        for (const s of ambientShapes) {
          s.x *= sx;
          s.y *= sy;
        }
      }

      if (enabled && reducedMotion) {
        ctx.clearRect(0, 0, width, height);
        drawAmbientField();
      }
    };

    resize();

    if (!enabled) {
      ctx.clearRect(0, 0, width, height);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    // Pointer tracking (global 180px reaction on ambient shapes + subtle empty-area trail)
    let interactX: number | null = null;
    let interactY: number | null = null;
    let trailX = width * 0.5;
    let trailY = height * 0.5;
    let prevTrailX = trailX;
    let prevTrailY = trailY;
    let hasTrailPointer = false;
    let overEmpty = false;
    let lastMoveAt = 0;
    let cursorAlpha = 0;

    let rotX = 0.45;
    let rotY = 0.65;
    let rotZ = 0.2;
    let velX = 0;
    let velY = 0;

    let shapeFrom: ShapeKind = 'cube';
    let shapeTo: ShapeKind = 'cube';
    let morphT = 1;
    let distanceSinceMorph = 0;
    let distanceSinceTrail = 0;

    const trail: TrailSnapshot[] = [];
    const burstShapes: BurstShapeState[] = [];
    const pathSamples: (Point2D & { t: number })[] = [];
    let activeConic: ConicKind = null;
    let conicCenter: Point2D = { x: trailX, y: trailY };
    let conicAlpha = 0;
    let conicRot = 0;

    const onMovePoint = (x: number, y: number, target: EventTarget | null) => {
      interactX = x;
      interactY = y;

      const now = performance.now();
      const empty = !isOverContent(target);
      overEmpty = empty;

      if (!empty) {
        prevTrailX = x;
        prevTrailY = y;
        return;
      }

      if (!hasTrailPointer) {
        prevTrailX = x;
        prevTrailY = y;
        hasTrailPointer = true;
      }

      const dx = x - prevTrailX;
      const dy = y - prevTrailY;
      const step = Math.hypot(dx, dy);
      prevTrailX = x;
      prevTrailY = y;
      trailX = x;
      trailY = y;

      if (step < 0.5) return;

      lastMoveAt = now;
      cursorAlpha = Math.min(0.62, cursorAlpha + 0.22);

      // Drive 3D rotation velocity directly from pointer movement vector
      velX = Math.max(-0.18, Math.min(0.18, dx * 0.008));
      velY = Math.max(-0.18, Math.min(0.18, dy * 0.008));

      distanceSinceMorph += step;
      if (distanceSinceMorph >= MORPH_DISTANCE_PX) {
        distanceSinceMorph %= MORPH_DISTANCE_PX;
        shapeFrom = shapeTo;
        shapeTo = nextShapeAfter(shapeTo);
        morphT = 0;
      }

      distanceSinceTrail += step;
      if (distanceSinceTrail >= 46) {
        distanceSinceTrail = 0;
        trail.push({
          x,
          y,
          rx: rotX,
          ry: rotY,
          rz: rotZ,
          from: shapeFrom,
          to: shapeTo,
          morphT,
          alpha: 0.34,
          scale: 20,
        });
        while (trail.length > MAX_TRAIL_SHAPES) trail.shift();
      }

      pathSamples.push({ x, y, t: now });
      while (pathSamples.length > 18 || (pathSamples.length > 0 && now - pathSamples[0].t > 900)) {
        pathSamples.shift();
      }

      const detected = detectConicType(pathSamples);
      if (detected) {
        activeConic = detected;
        conicCenter = { x: x + 28, y: y - 22 };
        conicAlpha = Math.min(0.42, conicAlpha + 0.16);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reducedMotion || e.isPrimary === false || e.button > 0) return;
      if (isOverContent(e.target)) return;
      burstShapes.push(spawnBurstShape(e.clientX, e.clientY));
      while (burstShapes.length > MAX_BURST_SHAPES) burstShapes.shift();
    };

    const onPointerMove = (e: PointerEvent) => {
      onMovePoint(e.clientX, e.clientY, e.target);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      onMovePoint(touch.clientX, touch.clientY, e.target);
    };

    const onPointerClear = () => {
      interactX = null;
      interactY = null;
      overEmpty = false;
    };

    const renderFrame = (now: number) => {
      if (document.hidden || reducedMotion) {
        rafId = 0;
        return;
      }

      const dtMs = Math.min(48, Math.max(4, now - lastTime));
      const dt = dtMs / 1000;
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      stepAmbientShapes(ambientShapes, {
        dtSec: dt,
        width,
        height,
        pointerX: interactX,
        pointerY: interactY,
      });
      drawAmbientField();

      // Subtle cursor trail & conic overlay
      if (morphT < 1) {
        morphT = Math.min(1, morphT + dt * 2.8);
      }
      rotY += velX * (dtMs / 16) + dt * 0.18;
      rotX -= velY * (dtMs / 16) - dt * 0.12;
      rotZ += (velX - velY) * 0.35 * (dtMs / 16);
      velX *= Math.pow(0.88, dtMs / 16);
      velY *= Math.pow(0.88, dtMs / 16);

      const idleMs = now - lastMoveAt;
      if (!overEmpty || idleMs > 180) {
        const decayRate = overEmpty ? 1.5 : 3.2;
        cursorAlpha = Math.max(0, cursorAlpha - dt * decayRate);
      }
      if (conicAlpha > 0) {
        const conicDecay = overEmpty && idleMs <= 260 ? 0.55 : 1.6;
        conicAlpha = Math.max(0, conicAlpha - dt * conicDecay);
        conicRot += dt * 0.45;
      }

      stepBurstShapes(burstShapes, dt);
      for (const b of burstShapes) {
        const a = burstAlpha(b);
        if (a <= 0.005) continue;
        const geom = ambientGeometry(b.kind);
        const expand = 1 + (b.age / b.maxLife) * 0.18;
        drawWireframe(
          ctx,
          geom.vertices,
          geom.edges,
          b.x,
          b.y,
          b.baseScale * expand,
          b.rx,
          b.ry,
          b.rz,
          a,
          b.color,
          1.35,
          Math.min(1, a * 0.8),
        );
      }

      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].alpha -= dt * 0.72;
        if (trail[i].alpha <= 0.01) {
          trail.splice(i, 1);
        } else {
          const item = trail[i];
          drawMorphShape(
            ctx,
            item.x,
            item.y,
            item.scale,
            item.rx,
            item.ry,
            item.rz,
            item.from,
            item.to,
            item.morphT,
            item.alpha,
            '129, 140, 248',
            0.9,
          );
        }
      }

      if (activeConic && conicAlpha > 0.008) {
        drawConicSection(ctx, conicCenter.x, conicCenter.y, activeConic, conicRot, conicAlpha);
      }

      if (hasTrailPointer && cursorAlpha > 0.008) {
        drawMorphShape(
          ctx,
          trailX,
          trailY,
          24,
          rotX,
          rotY,
          rotZ,
          shapeFrom,
          shapeTo,
          morphT,
          cursorAlpha,
          '129, 140, 248',
          1.25,
        );
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (reducedMotion) {
        ctx.clearRect(0, 0, width, height);
        drawAmbientField();
        return;
      }
      if (rafId || document.hidden) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      if (reducedMotion) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        ctx.clearRect(0, 0, width, height);
        drawAmbientField();
      } else {
        startLoop();
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerleave', onPointerClear);
    window.addEventListener('blur', onPointerClear);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onPointerClear, { passive: true });
    window.addEventListener('touchcancel', onPointerClear, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery.addEventListener?.('change', onMotionChange);

    startLoop();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerleave', onPointerClear);
      window.removeEventListener('blur', onPointerClear);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onPointerClear);
      window.removeEventListener('touchcancel', onPointerClear);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery.removeEventListener?.('change', onMotionChange);
    };
  }, [enabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
