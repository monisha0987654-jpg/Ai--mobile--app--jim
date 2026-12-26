import React, { useEffect, useRef } from 'react';
import { useMotionPreferences } from '@/lib/motion';

interface CrystalWaterGlassProps {
  /** Percentage of daily hydration goal reached (uncapped; 0–100+ accurately passed). */
  pct: number;
  /** Actual logged intake in ml (used to compute real fill level and pour ripples). */
  consumedMl: number;
  /** Daily water target in ml (preserved for accurate fill ratio & accessibility). */
  targetMl: number;
  /** True when user meets or exceeds daily hydration target. */
  goalMet: boolean;
  className?: string;
}

export interface HydrationPresentation {
  actualPct: number;
  fillRatio: number;
  goalMet: boolean;
  exceeded: boolean;
  excessMl: number;
}

interface TouchRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface GlassContactFlash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface MicroBubble {
  xRatio: number;
  yOffset: number;
  vy: number;
  r: number;
  alpha: number;
  wobblePhase: number;
  emeraldTint: boolean;
}

interface CondensationDrop {
  uY: number;
  normX: number;
  r: number;
  streakLen?: number;
}

const CANVAS_WIDTH = 176;
const CANVAS_HEIGHT = 232;
const TOP_Y = 20;
const BOTTOM_OUTER_Y = 210;
const BASE_GLASS_H = 18;
const BOTTOM_INNER_Y = BOTTOM_OUTER_Y - BASE_GLASS_H;
const CX = CANVAS_WIDTH / 2;
const TOP_HALF_W = 48;
const MAX_WATER_H = BOTTOM_INNER_Y - (TOP_Y + 18);
const CONTOUR_STEPS = 32;

const WAVE_COLS = 48;
const SPRING_K = 0.024;
const DAMPING = 0.966;
const SPREAD = 0.22;

const CONDENSATION_DROPS: CondensationDrop[] = [
  { uY: 0.34, normX: -0.61, r: 0.9 },
  { uY: 0.42, normX: -0.43, r: 1.25 },
  { uY: 0.48, normX: 0.54, r: 1.0 },
  { uY: 0.54, normX: -0.69, r: 0.85 },
  { uY: 0.59, normX: 0.24, r: 1.35, streakLen: 4.5 },
  { uY: 0.64, normX: -0.19, r: 0.9 },
  { uY: 0.69, normX: 0.63, r: 1.15 },
  { uY: 0.74, normX: -0.47, r: 1.4, streakLen: 5.5 },
  { uY: 0.78, normX: 0.13, r: 0.95 },
  { uY: 0.82, normX: 0.44, r: 1.2 },
  { uY: 0.86, normX: -0.31, r: 1.0 },
  { uY: 0.89, normX: 0.66, r: 0.85 },
];

export function computeCrystalFillRatio(consumedMl: number, targetMl: number, pct: number): number {
  const rawRatio =
    targetMl > 0 && Number.isFinite(consumedMl)
      ? consumedMl / targetMl
      : Number.isFinite(pct)
      ? pct / 100
      : 0;
  return Math.max(0, Math.min(1, rawRatio));
}

export function computeHydrationPresentation(
  consumedMl: number,
  targetMl: number,
  pct: number,
): HydrationPresentation {
  const safeConsumed = Number.isFinite(consumedMl) ? Math.max(0, consumedMl) : 0;
  const safeTarget = Number.isFinite(targetMl) && targetMl > 0 ? targetMl : 0;
  const actualPct =
    safeTarget > 0
      ? Math.round((safeConsumed / safeTarget) * 100)
      : Number.isFinite(pct)
      ? Math.max(0, Math.round(pct))
      : 0;
  const fillRatio = computeCrystalFillRatio(safeConsumed, safeTarget, pct);
  const excessMl = safeTarget > 0 ? Math.max(0, Math.round(safeConsumed - safeTarget)) : 0;
  const exceeded = safeTarget > 0 && safeConsumed > safeTarget;
  const goalMet = safeTarget > 0 ? safeConsumed >= safeTarget : actualPct >= 100;

  return {
    actualPct,
    fillRatio,
    goalMet,
    exceeded,
    excessMl,
  };
}

function getOuterHalfW(y: number): number {
  const t = Math.max(0, Math.min(1, (y - TOP_Y) / (BOTTOM_OUTER_Y - TOP_Y)));
  return TOP_HALF_W - 8.2 * Math.pow(t, 1.38) + 3.0 * Math.sin(t * Math.PI);
}

function getWallThickness(y: number): number {
  const t = Math.max(0, Math.min(1, (y - TOP_Y) / (BOTTOM_OUTER_Y - TOP_Y)));
  return 3.4 + 2.1 * Math.pow(t, 1.35);
}

function getInnerHalfW(y: number): number {
  return Math.max(12, getOuterHalfW(y) - getWallThickness(y));
}

function traceOuterGlass(c: CanvasRenderingContext2D): void {
  const wallEndY = BOTTOM_OUTER_Y - 7;
  const botHW = getOuterHalfW(wallEndY);

  c.beginPath();
  c.moveTo(CX - getOuterHalfW(TOP_Y), TOP_Y);
  for (let i = 1; i <= CONTOUR_STEPS; i++) {
    const y = TOP_Y + ((wallEndY - TOP_Y) * i) / CONTOUR_STEPS;
    c.lineTo(CX - getOuterHalfW(y), y);
  }
  c.quadraticCurveTo(CX - botHW, BOTTOM_OUTER_Y + 4, CX - botHW + 9.5, BOTTOM_OUTER_Y + 6.5);
  c.quadraticCurveTo(CX, BOTTOM_OUTER_Y + 9.5, CX + botHW - 9.5, BOTTOM_OUTER_Y + 6.5);
  c.quadraticCurveTo(CX + botHW, BOTTOM_OUTER_Y + 4, CX + botHW, wallEndY);
  for (let i = CONTOUR_STEPS - 1; i >= 0; i--) {
    const y = TOP_Y + ((wallEndY - TOP_Y) * i) / CONTOUR_STEPS;
    c.lineTo(CX + getOuterHalfW(y), y);
  }
  c.closePath();
}

function traceInnerCavity(c: CanvasRenderingContext2D, refractExpandPx = 0): void {
  const startY = TOP_Y + 2;
  const wallEndY = BOTTOM_INNER_Y - 5;
  const botIn = getInnerHalfW(wallEndY) + refractExpandPx;

  c.beginPath();
  c.moveTo(CX - (getInnerHalfW(startY) + refractExpandPx), startY);
  for (let i = 1; i <= CONTOUR_STEPS; i++) {
    const y = startY + ((wallEndY - startY) * i) / CONTOUR_STEPS;
    c.lineTo(CX - (getInnerHalfW(y) + refractExpandPx), y);
  }
  c.quadraticCurveTo(CX - botIn, BOTTOM_INNER_Y + 3, CX - botIn + 8.5, BOTTOM_INNER_Y + 5);
  c.quadraticCurveTo(CX, BOTTOM_INNER_Y + 7.5, CX + botIn - 8.5, BOTTOM_INNER_Y + 5);
  c.quadraticCurveTo(CX + botIn, BOTTOM_INNER_Y + 3, CX + botIn, wallEndY);
  for (let i = CONTOUR_STEPS - 1; i >= 0; i--) {
    const y = startY + ((wallEndY - startY) * i) / CONTOUR_STEPS;
    c.lineTo(CX + (getInnerHalfW(y) + refractExpandPx), y);
  }
  c.closePath();
}

function traceWallContourBand(
  c: CanvasRenderingContext2D,
  side: -1 | 1,
  topY: number,
  botY: number,
  outerOffsetFn: (y: number) => number,
  innerOffsetFn: (y: number) => number,
): void {
  c.beginPath();
  for (let i = 0; i <= CONTOUR_STEPS; i++) {
    const y = topY + ((botY - topY) * i) / CONTOUR_STEPS;
    const x = CX + side * (getOuterHalfW(y) - outerOffsetFn(y));
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  for (let i = CONTOUR_STEPS; i >= 0; i--) {
    const y = topY + ((botY - topY) * i) / CONTOUR_STEPS;
    const x = CX + side * (getOuterHalfW(y) - innerOffsetFn(y));
    c.lineTo(x, y);
  }
  c.closePath();
}

/**
 * Pure Crystal Drinking Glass — Luxury Studio Realism
 * Uses optical light–dark Fresnel wall thickness layers, multi-bounce crystal base refraction,
 * liquid refractive edge expansion, shaded 3D meniscus waterline, delicate condensation,
 * and soft obsidian/emerald studio softbox reflections rather than flat wireframe outlines.
 * Purely visual/tactile — touching or dragging never adds or removes logged water.
 */
export const CrystalWaterGlass: React.FC<CrystalWaterGlassProps> = ({
  pct,
  consumedMl,
  targetMl,
  goalMet,
  className = '',
}) => {
  const { canAnimate } = useMotionPreferences();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const presentation = computeHydrationPresentation(consumedMl, targetMl, pct);
  const clampedFill = presentation.fillRatio;
  const actualPct = presentation.actualPct;
  const isExceeded = presentation.exceeded;
  const excessMl = presentation.excessMl;

  const targetFillRef = useRef<number>(clampedFill);
  const displayFillRef = useRef<number>(canAnimate ? 0 : clampedFill);
  const prevConsumedRef = useRef<number>(consumedMl);
  const canAnimateRef = useRef<boolean>(canAnimate);
  const goalMetRef = useRef<boolean>(goalMet || presentation.goalMet);
  const exceededRef = useRef<boolean>(isExceeded);
  const prevGoalMetRef = useRef<boolean>(goalMet || presentation.goalMet);
  const celebrationPulseRef = useRef<number>(0);

  const heightsRef = useRef<Float32Array>(new Float32Array(WAVE_COLS));
  const velocitiesRef = useRef<Float32Array>(new Float32Array(WAVE_COLS));
  const leftDeltasRef = useRef<Float32Array>(new Float32Array(WAVE_COLS));
  const rightDeltasRef = useRef<Float32Array>(new Float32Array(WAVE_COLS));

  const sloshTiltRef = useRef<number>(0);
  const sloshVelRef = useRef<number>(0);
  const ripplesRef = useRef<TouchRipple[]>([]);
  const glassContactsRef = useRef<GlassContactFlash[]>([]);
  const bubblesRef = useRef<MicroBubble[]>([]);

  const pointerActiveRef = useRef<boolean>(false);
  const lastPointerRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const drawStaticScene = (ctx: CanvasRenderingContext2D, dpr: number, nowMs: number) => {
    const tSec = nowMs * 0.001;
    const animateActive = canAnimateRef.current;
    const fillRatio = Math.max(0, Math.min(1, displayFillRef.current));
    const hasWater = fillRatio > 0.008;
    const waterLevelY = BOTTOM_INNER_Y - fillRatio * MAX_WATER_H;
    const celebration = celebrationPulseRef.current;
    const isGoalMet = goalMetRef.current;
    const isOverTarget = exceededRef.current;
    const slosh = sloshTiltRef.current;

    const hArr = heightsRef.current;
    let waveEnergy = 0;
    for (let i = 0; i < WAVE_COLS; i++) {
      waveEnergy += Math.abs(hArr[i]);
    }
    const motionEnergy = Math.min(1, waveEnergy / 26 + Math.abs(slosh) * 0.16);
    const lightShift = Math.max(-4.5, Math.min(4.5, slosh * 0.95));

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 1. Dark Obsidian Studio Atmosphere & Grounding Contact Shadow + Refracted Caustic
    const studioBackdrop = ctx.createRadialGradient(CX - 10, 96, 8, CX, 114, 96);
    studioBackdrop.addColorStop(
      0,
      isGoalMet ? 'rgba(20, 42, 36, 0.28)' : 'rgba(22, 32, 34, 0.24)',
    );
    studioBackdrop.addColorStop(0.55, 'rgba(10, 16, 18, 0.12)');
    studioBackdrop.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = studioBackdrop;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Wide ambient studio tabletop occlusion shadow
    const ambientShadow = ctx.createRadialGradient(
      CX + 2,
      BOTTOM_OUTER_Y + 9,
      6,
      CX + 2,
      BOTTOM_OUTER_Y + 9,
      62,
    );
    ambientShadow.addColorStop(0, 'rgba(0, 0, 0, 0.86)');
    ambientShadow.addColorStop(0.42, 'rgba(0, 0, 0, 0.56)');
    ambientShadow.addColorStop(0.75, 'rgba(0, 0, 0, 0.18)');
    ambientShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ambientShadow;
    ctx.beginPath();
    ctx.ellipse(CX + 2, BOTTOM_OUTER_Y + 9, 60, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tight physical contact shadow directly under the crystal foot
    const contactShadow = ctx.createRadialGradient(
      CX,
      BOTTOM_OUTER_Y + 6.5,
      8,
      CX,
      BOTTOM_OUTER_Y + 6.5,
      40,
    );
    contactShadow.addColorStop(0, 'rgba(0, 0, 0, 0.94)');
    contactShadow.addColorStop(0.72, 'rgba(0, 0, 0, 0.72)');
    contactShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = contactShadow;
    ctx.beginPath();
    ctx.ellipse(CX, BOTTOM_OUTER_Y + 6.5, 38, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft refracted tabletop caustic cast slightly to the right-front from key light
    const causticStrength = hasWater
      ? isGoalMet
        ? (isOverTarget ? 0.19 : 0.16) + celebration * 0.1 + motionEnergy * 0.05
        : 0.095 + motionEnergy * 0.045
      : 0.04;
    const causticX = CX + 8 + lightShift * 0.65;
    const causticFloorGrad = ctx.createRadialGradient(
      causticX,
      BOTTOM_OUTER_Y + 8.5,
      2,
      causticX,
      BOTTOM_OUTER_Y + 8.5,
      36,
    );
    causticFloorGrad.addColorStop(0, `rgba(110, 231, 183, ${causticStrength.toFixed(3)})`);
    causticFloorGrad.addColorStop(
      0.45,
      `rgba(205, 246, 234, ${(causticStrength * 0.42).toFixed(3)})`,
    );
    causticFloorGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = causticFloorGrad;
    ctx.beginPath();
    ctx.ellipse(causticX, BOTTOM_OUTER_Y + 8.5, 34, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Back Crystal Volume & Smoky Studio Interior Depth
    ctx.save();
    traceOuterGlass(ctx);
    const glassBodyBg = ctx.createLinearGradient(
      CX - TOP_HALF_W,
      TOP_Y,
      CX + TOP_HALF_W,
      BOTTOM_OUTER_Y,
    );
    glassBodyBg.addColorStop(0, 'rgba(235, 246, 248, 0.085)');
    glassBodyBg.addColorStop(0.16, 'rgba(28, 38, 42, 0.14)');
    glassBodyBg.addColorStop(0.5, 'rgba(8, 12, 14, 0.22)');
    glassBodyBg.addColorStop(0.84, 'rgba(18, 34, 30, 0.14)');
    glassBodyBg.addColorStop(1, 'rgba(195, 235, 224, 0.068)');
    ctx.fillStyle = glassBodyBg;
    ctx.fill();
    ctx.restore();

    // Rear crystal lip (soft bevel gradient, zero wireframe stroke)
    ctx.save();
    const rearRimGrad = ctx.createLinearGradient(CX - TOP_HALF_W, TOP_Y, CX + TOP_HALF_W, TOP_Y);
    rearRimGrad.addColorStop(0, 'rgba(245, 250, 252, 0.34)');
    rearRimGrad.addColorStop(0.35, 'rgba(210, 226, 232, 0.14)');
    rearRimGrad.addColorStop(0.72, 'rgba(180, 208, 206, 0.09)');
    rearRimGrad.addColorStop(1, 'rgba(167, 243, 208, 0.24)');
    ctx.beginPath();
    ctx.ellipse(CX, TOP_Y, TOP_HALF_W - 0.8, 7.2, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = rearRimGrad;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(CX, TOP_Y + 0.3, TOP_HALF_W - 2.2, 6.2, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = 'rgba(2, 6, 8, 0.42)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();

    // 3. Real Transparent Crystal Side Walls (Light–Dark–Light Fresnel Refraction Thickness)
    ctx.save();
    traceOuterGlass(ctx);
    ctx.clip();

    // Left physical glass wall (outer soft catchlight -> clear body -> dark TIR seam -> inner catchlight)
    traceWallContourBand(
      ctx,
      -1,
      TOP_Y,
      BOTTOM_OUTER_Y - 5,
      () => 0,
      y => getWallThickness(y) + 1.2,
    );
    const leftWallOptical = ctx.createLinearGradient(
      CX - TOP_HALF_W,
      TOP_Y,
      CX - TOP_HALF_W + 7,
      TOP_Y,
    );
    leftWallOptical.addColorStop(0, 'rgba(248, 252, 255, 0.34)');
    leftWallOptical.addColorStop(0.24, 'rgba(215, 238, 244, 0.16)');
    leftWallOptical.addColorStop(0.55, 'rgba(6, 12, 16, 0.56)');
    leftWallOptical.addColorStop(0.78, 'rgba(232, 248, 250, 0.18)');
    leftWallOptical.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = leftWallOptical;
    ctx.fill();

    // Right physical glass wall (inner TIR shadow -> crystal body -> soft muted emerald bounce -> outer specular)
    traceWallContourBand(
      ctx,
      1,
      TOP_Y,
      BOTTOM_OUTER_Y - 5,
      () => 0,
      y => getWallThickness(y) + 1.2,
    );
    const rightWallOptical = ctx.createLinearGradient(
      CX + TOP_HALF_W - 7,
      TOP_Y,
      CX + TOP_HALF_W,
      TOP_Y,
    );
    rightWallOptical.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rightWallOptical.addColorStop(0.24, 'rgba(200, 238, 228, 0.14)');
    rightWallOptical.addColorStop(0.48, 'rgba(4, 10, 12, 0.52)');
    rightWallOptical.addColorStop(0.76, isGoalMet ? 'rgba(134, 239, 172, 0.16)' : 'rgba(167, 243, 208, 0.11)');
    rightWallOptical.addColorStop(1, 'rgba(236, 250, 246, 0.26)');
    ctx.fillStyle = rightWallOptical;
    ctx.fill();
    ctx.restore();

    // 4. Clear Water Volume with Refractive Index Edge Expansion + 3D Curved Meniscus + Caustics
    if (hasWater) {
      ctx.save();
      // Real water (n = 1.33) optically expands slightly into the thick glass wall silhouette
      traceInnerCavity(ctx, 1.35);
      ctx.clip();

      const halfWAtSurface = getInnerHalfW(waterLevelY) + 1.35;
      const startX = CX - halfWAtSurface - 6;
      const endX = CX + halfWAtSurface + 6;
      const spanW = endX - startX;

      const sampleSurfaceY = (idx: number, phaseOffset: number, ampScale: number) => {
        const normX = idx / (WAVE_COLS - 1);
        const signedX = normX * 2 - 1;
        const ambient = animateActive
          ? (Math.sin(tSec * 1.35 + normX * 4.6 + phaseOffset) * 0.72 +
              Math.cos(tSec * 0.84 - normX * 3.2 + phaseOffset * 0.7) * 0.42) *
            ampScale
          : 0;
        const spring = hArr[idx] * ampScale;
        const tilt = signedX * slosh;
        // Authentic capillary meniscus climb where water wets the curved crystal walls
        const wallCapillary = -Math.pow(Math.abs(signedX), 6) * 2.1;
        return waterLevelY + spring + ambient + tilt + wallCapillary;
      };

      const meniscusPerspDepth = Math.max(3.6, Math.min(7.2, halfWAtSurface * 0.145));

      // 4A. Liquid Volume Fill (nearly clear studio water with realistic obsidian depth & subtle emerald bounce)
      ctx.beginPath();
      for (let i = 0; i < WAVE_COLS; i++) {
        const px = startX + (i / (WAVE_COLS - 1)) * spanW;
        const arch = 1 - Math.pow((i / (WAVE_COLS - 1)) * 2 - 1, 2);
        const py = sampleSurfaceY(i, 0, 1) + meniscusPerspDepth * 0.45 * arch;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineTo(endX, BOTTOM_INNER_Y + 12);
      ctx.lineTo(startX, BOTTOM_INNER_Y + 12);
      ctx.closePath();

      const waterBodyGrad = ctx.createLinearGradient(CX, waterLevelY, CX, BOTTOM_INNER_Y);
      if (isGoalMet) {
        waterBodyGrad.addColorStop(0, 'rgba(222, 246, 248, 0.13)');
        waterBodyGrad.addColorStop(0.45, 'rgba(128, 212, 194, 0.13)');
        waterBodyGrad.addColorStop(1, 'rgba(52, 180, 140, 0.17)');
      } else {
        waterBodyGrad.addColorStop(0, 'rgba(228, 246, 252, 0.11)');
        waterBodyGrad.addColorStop(0.55, 'rgba(155, 214, 228, 0.12)');
        waterBodyGrad.addColorStop(1, 'rgba(72, 188, 162, 0.13)');
      }
      ctx.fillStyle = waterBodyGrad;
      ctx.fill();

      // 4B. Internal Optical Refraction, Edge Darkening, Caustics & Touch Ripples
      ctx.save();
      ctx.clip();

      // Cylindrical internal lateral shading (liquid reads rounder in 3D space)
      const cylinderDepthGrad = ctx.createLinearGradient(CX - halfWAtSurface, 0, CX + halfWAtSurface, 0);
      cylinderDepthGrad.addColorStop(0, 'rgba(215, 246, 248, 0.14)');
      cylinderDepthGrad.addColorStop(0.12, 'rgba(6, 16, 20, 0.22)');
      cylinderDepthGrad.addColorStop(0.48, 'rgba(0, 0, 0, 0)');
      cylinderDepthGrad.addColorStop(0.86, 'rgba(6, 16, 20, 0.20)');
      cylinderDepthGrad.addColorStop(1, 'rgba(167, 243, 208, 0.11)');
      ctx.fillStyle = cylinderDepthGrad;
      ctx.fillRect(CX - halfWAtSurface - 8, waterLevelY - 10, halfWAtSurface * 2 + 16, MAX_WATER_H + 28);

      // Soft refractive caustic light lens inside lower water column (responds to slosh)
      const ambientDrift = animateActive ? Math.sin(tSec * 0.62) * 1.8 : 0;
      const shaftShift = ambientDrift + lightShift * 1.1;
      const reflectionBoost = 1 + motionEnergy * 0.42;

      const leftRefraction = ctx.createLinearGradient(
        CX - 34 + shaftShift * 0.35,
        waterLevelY,
        CX - 14,
        BOTTOM_INNER_Y,
      );
      leftRefraction.addColorStop(0, `rgba(248, 253, 255, ${(0.12 * reflectionBoost).toFixed(3)})`);
      leftRefraction.addColorStop(0.6, 'rgba(210, 244, 244, 0.05)');
      leftRefraction.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = leftRefraction;
      ctx.beginPath();
      ctx.moveTo(CX - 33 + shaftShift * 0.4, waterLevelY - 4);
      ctx.lineTo(CX - 21 + shaftShift * 0.4, waterLevelY - 4);
      ctx.lineTo(CX - 16 - shaftShift * 0.2, BOTTOM_INNER_Y + 8);
      ctx.lineTo(CX - 28 - shaftShift * 0.2, BOTTOM_INNER_Y + 8);
      ctx.closePath();
      ctx.fill();

      const bottomCaustic = ctx.createRadialGradient(
        CX + shaftShift * 0.45,
        BOTTOM_INNER_Y - 1,
        2,
        CX + shaftShift * 0.45,
        BOTTOM_INNER_Y - 1,
        34,
      );
      bottomCaustic.addColorStop(
        0,
        isGoalMet
          ? `rgba(215, 252, 238, ${Math.min(0.42, 0.22 + celebration * 0.15 + motionEnergy * 0.08).toFixed(3)})`
          : `rgba(232, 250, 252, ${Math.min(0.32, 0.16 + motionEnergy * 0.1).toFixed(3)})`,
      );
      bottomCaustic.addColorStop(0.55, 'rgba(110, 231, 183, 0.08)');
      bottomCaustic.addColorStop(1, 'rgba(110, 231, 183, 0)');
      ctx.fillStyle = bottomCaustic;
      ctx.fillRect(CX - 44, BOTTOM_INNER_Y - 22, 88, 28);

      // Expanding surface touch ripples (subtle light-catching rings)
      for (const r of ripplesRef.current) {
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(238, 252, 255, ${(r.alpha * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.0;
        ctx.stroke();

        if (r.radius > 6) {
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, r.radius * 0.56, r.radius * 0.24, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(167, 243, 208, ${(r.alpha * 0.38).toFixed(3)})`;
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }
      }

      // Ultra-fine, restrained still-water micro-bubbles (never soda-like)
      if (fillRatio > 0.14) {
        const ambientCount = isGoalMet ? 3 : 2;
        for (let ab = 0; ab < ambientCount; ab++) {
          const cycle = animateActive
            ? (tSec * (0.09 + ab * 0.022) + ab * 0.34) % 1
            : 0.4 + ab * 0.18;
          const by = BOTTOM_INNER_Y - 8 - cycle * Math.max(10, BOTTOM_INNER_Y - waterLevelY - 14);
          if (by <= waterLevelY + 6) continue;
          const hw = Math.max(8, getInnerHalfW(by) - 8);
          const seedX = Math.sin(ab * 3.7 + 1.1) * 0.58;
          const wobble = animateActive ? Math.sin(tSec * 1.5 + ab * 2.0) * 0.9 : 0;
          const bx = CX + seedX * hw + wobble;
          const br = 0.6 + (ab % 2) * 0.25;
          const bAlpha = Math.sin(cycle * Math.PI) * (isGoalMet ? 0.18 : 0.11);
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(235, 252, 255, ${bAlpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      for (const b of bubblesRef.current) {
        const by = waterLevelY + b.yOffset * Math.max(12, BOTTOM_INNER_Y - waterLevelY);
        const halfW = Math.max(8, getInnerHalfW(by) - 6);
        const bx = CX + (b.xRatio * 2 - 1) * halfW + Math.sin(b.wobblePhase) * 1.1;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.fillStyle = b.emeraldTint
          ? `rgba(167, 243, 208, ${(b.alpha * 0.68).toFixed(3)})`
          : `rgba(240, 252, 255, ${(b.alpha * 0.72).toFixed(3)})`;
        ctx.fill();
      }

      ctx.restore();

      // 4C. 3D Elliptical Liquid Surface Plane (Studio Softbox Reflection on Water Top)
      ctx.beginPath();
      for (let i = 0; i < WAVE_COLS; i++) {
        const px = startX + (i / (WAVE_COLS - 1)) * spanW;
        const arch = 1 - Math.pow((i / (WAVE_COLS - 1)) * 2 - 1, 2);
        const py = sampleSurfaceY(i, 1.8, 0.65) - meniscusPerspDepth * arch;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = WAVE_COLS - 1; i >= 0; i--) {
        const px = startX + (i / (WAVE_COLS - 1)) * spanW;
        const arch = 1 - Math.pow((i / (WAVE_COLS - 1)) * 2 - 1, 2);
        const py = sampleSurfaceY(i, 0, 1) + meniscusPerspDepth * 0.45 * arch;
        ctx.lineTo(px, py);
      }
      ctx.closePath();

      const surfacePlaneGrad = ctx.createLinearGradient(
        CX - halfWAtSurface * 0.6 + lightShift,
        waterLevelY - meniscusPerspDepth,
        CX + halfWAtSurface * 0.6 + lightShift,
        waterLevelY + meniscusPerspDepth,
      );
      surfacePlaneGrad.addColorStop(0, 'rgba(242, 252, 255, 0.24)');
      surfacePlaneGrad.addColorStop(0.42, 'rgba(175, 224, 236, 0.13)');
      surfacePlaneGrad.addColorStop(0.76, 'rgba(18, 40, 44, 0.20)');
      surfacePlaneGrad.addColorStop(
        1,
        isGoalMet ? 'rgba(110, 231, 183, 0.18)' : 'rgba(145, 215, 228, 0.15)',
      );
      ctx.fillStyle = surfacePlaneGrad;
      ctx.fill();

      // 4D. Photorealistic Curved Front & Rear Meniscus (Dark Refractive Edge + Soft Specular Crest)
      // Sub-surface dark refraction shadow right under front meniscus curve
      ctx.beginPath();
      for (let i = 0; i < WAVE_COLS; i++) {
        const px = startX + (i / (WAVE_COLS - 1)) * spanW;
        const arch = 1 - Math.pow((i / (WAVE_COLS - 1)) * 2 - 1, 2);
        const py = sampleSurfaceY(i, 0, 1) + meniscusPerspDepth * 0.45 * arch + 1.3;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(2, 10, 14, 0.45)';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Luminous curved front waterline meniscus highlight (gradient lit, never flat vector line)
      const frontMeniscusGrad = ctx.createLinearGradient(startX, waterLevelY, endX, waterLevelY);
      frontMeniscusGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      frontMeniscusGrad.addColorStop(0.28, 'rgba(235, 250, 255, 0.64)');
      frontMeniscusGrad.addColorStop(0.58, 'rgba(185, 230, 240, 0.34)');
      frontMeniscusGrad.addColorStop(
        0.88,
        isGoalMet ? 'rgba(167, 243, 208, 0.56)' : 'rgba(215, 244, 248, 0.46)',
      );
      frontMeniscusGrad.addColorStop(1, 'rgba(255, 255, 255, 0.65)');

      ctx.beginPath();
      for (let i = 0; i < WAVE_COLS; i++) {
        const px = startX + (i / (WAVE_COLS - 1)) * spanW;
        const arch = 1 - Math.pow((i / (WAVE_COLS - 1)) * 2 - 1, 2);
        const py = sampleSurfaceY(i, 0, 1) + meniscusPerspDepth * 0.45 * arch;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = frontMeniscusGrad;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Subtle recessed rear meniscus edge
      const rearMeniscusGrad = ctx.createLinearGradient(startX, waterLevelY, endX, waterLevelY);
      rearMeniscusGrad.addColorStop(0, 'rgba(235, 250, 255, 0.36)');
      rearMeniscusGrad.addColorStop(0.5, 'rgba(180, 224, 235, 0.14)');
      rearMeniscusGrad.addColorStop(1, 'rgba(180, 240, 224, 0.28)');

      ctx.beginPath();
      for (let i = 0; i < WAVE_COLS; i++) {
        const px = startX + (i / (WAVE_COLS - 1)) * spanW;
        const arch = 1 - Math.pow((i / (WAVE_COLS - 1)) * 2 - 1, 2);
        const py = sampleSurfaceY(i, 1.8, 0.65) - meniscusPerspDepth * arch;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = rearMeniscusGrad;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.restore();
    }

    // 5. Heavy Solid Refracting Crystal Base Plinth + Studio Softbox Reflections + Condensation
    ctx.save();
    traceOuterGlass(ctx);
    ctx.clip();

    // Multi-layered solid crystal plinth depth (dark optical glass mass + curved caustic lens)
    const basePlinthGrad = ctx.createLinearGradient(CX, BOTTOM_INNER_Y - 2, CX, BOTTOM_OUTER_Y + 9);
    basePlinthGrad.addColorStop(0, 'rgba(218, 244, 246, 0.16)');
    basePlinthGrad.addColorStop(0.24, 'rgba(8, 16, 20, 0.42)');
    basePlinthGrad.addColorStop(0.58, 'rgba(20, 42, 42, 0.24)');
    basePlinthGrad.addColorStop(0.82, 'rgba(210, 242, 238, 0.26)');
    basePlinthGrad.addColorStop(1, 'rgba(245, 252, 252, 0.34)');
    ctx.fillStyle = basePlinthGrad;
    ctx.fillRect(CX - TOP_HALF_W, BOTTOM_INNER_Y - 2, TOP_HALF_W * 2, BASE_GLASS_H + 18);

    // Internal curved floor meniscus lens (glass bottom cavity)
    const baseRimW = getInnerHalfW(BOTTOM_INNER_Y);
    const floorLensGrad = ctx.createLinearGradient(CX - baseRimW, 0, CX + baseRimW, 0);
    floorLensGrad.addColorStop(0, 'rgba(245, 252, 255, 0.48)');
    floorLensGrad.addColorStop(0.28, 'rgba(205, 240, 242, 0.22)');
    floorLensGrad.addColorStop(0.65, 'rgba(130, 205, 195, 0.16)');
    floorLensGrad.addColorStop(1, isGoalMet ? 'rgba(167, 243, 208, 0.46)' : 'rgba(225, 248, 246, 0.38)');

    ctx.beginPath();
    ctx.moveTo(CX - baseRimW, BOTTOM_INNER_Y - 2.5);
    ctx.quadraticCurveTo(CX, BOTTOM_INNER_Y + 8, CX + baseRimW, BOTTOM_INNER_Y - 2.5);
    ctx.strokeStyle = floorLensGrad;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Soft internal reflection bounce inside thick solid crystal base (shifts subtly with water motion)
    const baseBounceGrad = ctx.createRadialGradient(
      CX + lightShift * 0.55,
      BOTTOM_OUTER_Y + 1,
      2,
      CX + lightShift * 0.55,
      BOTTOM_OUTER_Y + 1,
      34,
    );
    baseBounceGrad.addColorStop(
      0,
      isGoalMet
        ? `rgba(167, 243, 208, ${(0.22 + motionEnergy * 0.1).toFixed(3)})`
        : `rgba(220, 246, 244, ${(0.18 + motionEnergy * 0.08).toFixed(3)})`,
    );
    baseBounceGrad.addColorStop(0.6, 'rgba(110, 231, 183, 0.05)');
    baseBounceGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = baseBounceGrad;
    ctx.fillRect(CX - 42, BOTTOM_INNER_Y + 2, 84, BASE_GLASS_H + 8);

    // Lower external crystal foot chamfer highlight
    const footRimGrad = ctx.createLinearGradient(CX - baseRimW, 0, CX + baseRimW, 0);
    footRimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    footRimGrad.addColorStop(0.45, 'rgba(220, 242, 244, 0.14)');
    footRimGrad.addColorStop(1, isGoalMet ? 'rgba(167, 243, 208, 0.30)' : 'rgba(230, 248, 246, 0.24)');

    ctx.beginPath();
    ctx.moveTo(CX - (baseRimW - 4) + lightShift * 0.35, BOTTOM_OUTER_Y - 1.5);
    ctx.quadraticCurveTo(
      CX + lightShift * 0.35,
      BOTTOM_OUTER_Y + 5.8,
      CX + (baseRimW - 4) + lightShift * 0.35,
      BOTTOM_OUTER_Y - 1.5,
    );
    ctx.strokeStyle = footRimGrad;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Smooth Feathered Left Studio Softbox Reflection (refracts subtly across waterline!)
    const reflectAlphaBoost = 1 + motionEnergy * 0.25;
    const reflectShift = lightShift * 0.42 + (animateActive ? Math.sin(tSec * 0.5) * 0.5 : 0);

    const drawSoftboxSection = (
      yStart: number,
      yEnd: number,
      extraLateralOffset: number,
      peakOpacity: number,
    ) => {
      if (yEnd <= yStart + 2) return;
      traceWallContourBand(
        ctx,
        -1,
        yStart,
        yEnd,
        () => 4.2 - reflectShift - extraLateralOffset,
        () => 16.5 - reflectShift - extraLateralOffset,
      );
      const softboxGrad = ctx.createLinearGradient(
        CX - TOP_HALF_W + 3,
        0,
        CX - TOP_HALF_W + 17,
        0,
      );
      softboxGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      softboxGrad.addColorStop(
        0.34,
        `rgba(248, 253, 255, ${Math.min(0.26, peakOpacity * reflectAlphaBoost).toFixed(3)})`,
      );
      softboxGrad.addColorStop(
        0.68,
        `rgba(225, 244, 248, ${(peakOpacity * 0.45 * reflectAlphaBoost).toFixed(3)})`,
      );
      softboxGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = softboxGrad;
      ctx.fill();
    };

    if (hasWater) {
      // Optical break at waterline: crisp air softbox above, slightly bent & diffused below
      drawSoftboxSection(TOP_Y + 6, Math.min(BOTTOM_INNER_Y - 4, waterLevelY - 1), 0, 0.17);
      drawSoftboxSection(
        Math.max(TOP_Y + 8, waterLevelY + 2),
        BOTTOM_OUTER_Y - 8,
        -1.35,
        0.135,
      );
    } else {
      drawSoftboxSection(TOP_Y + 6, BOTTOM_OUTER_Y - 8, 0, 0.17);
    }

    // Crisp feathered specular catchlight along the outer left glass curve
    traceWallContourBand(
      ctx,
      -1,
      TOP_Y + 8,
      BOTTOM_OUTER_Y - 10,
      () => 1.1 - reflectShift * 0.3,
      () => 2.5 - reflectShift * 0.3,
    );
    const leftEdgeSheen = ctx.createLinearGradient(0, TOP_Y + 8, 0, BOTTOM_OUTER_Y - 10);
    leftEdgeSheen.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.42, 0.28 * reflectAlphaBoost).toFixed(3)})`);
    leftEdgeSheen.addColorStop(0.65, `rgba(240, 250, 255, ${Math.min(0.30, 0.18 * reflectAlphaBoost).toFixed(3)})`);
    leftEdgeSheen.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
    ctx.fillStyle = leftEdgeSheen;
    ctx.fill();

    // Softer, restrained emerald studio reflection hugging the right curve
    const rightShift = -lightShift * 0.38;
    traceWallContourBand(
      ctx,
      1,
      TOP_Y + 8,
      BOTTOM_OUTER_Y - 9,
      () => 2.0 + rightShift,
      () => 10.5 + rightShift,
    );
    const rightEmeraldBounce = ctx.createLinearGradient(
      CX + TOP_HALF_W - 11,
      0,
      CX + TOP_HALF_W - 2,
      0,
    );
    rightEmeraldBounce.addColorStop(0, 'rgba(110, 231, 183, 0)');
    rightEmeraldBounce.addColorStop(
      0.5,
      isGoalMet
        ? `rgba(110, 231, 183, ${Math.min(0.16, 0.115 * reflectAlphaBoost).toFixed(3)})`
        : `rgba(110, 231, 183, ${Math.min(0.12, 0.08 * reflectAlphaBoost).toFixed(3)})`,
    );
    rightEmeraldBounce.addColorStop(
      0.85,
      `rgba(225, 248, 242, ${Math.min(0.18, 0.12 * reflectAlphaBoost).toFixed(3)})`,
    );
    rightEmeraldBounce.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rightEmeraldBounce;
    ctx.fill();

    // Delicate chilled exterior condensation droplets
    const dropVisibility = fillRatio > 0.12 ? Math.min(1, 0.38 + fillRatio * 0.5) : 0.18;
    for (const drop of CONDENSATION_DROPS) {
      const dy = TOP_Y + 14 + drop.uY * (BOTTOM_INNER_Y - TOP_Y - 18);
      if (hasWater && dy < waterLevelY - 10) continue;
      const hw = getOuterHalfW(dy) - 5.2;
      const dx = CX + drop.normX * hw;
      const r = drop.r;

      if (drop.streakLen && hasWater && dy > waterLevelY + 6) {
        const trailGrad = ctx.createLinearGradient(dx, dy - drop.streakLen, dx, dy);
        trailGrad.addColorStop(0, 'rgba(220, 246, 250, 0)');
        trailGrad.addColorStop(1, `rgba(220, 246, 250, ${(0.18 * dropVisibility).toFixed(3)})`);
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(dx, dy - drop.streakLen);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }

      // Soft lower shadow cast onto cold glass
      ctx.beginPath();
      ctx.arc(dx + 0.3, dy + 0.65, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(1, 6, 8, ${(0.34 * dropVisibility).toFixed(3)})`;
      ctx.fill();

      // Refractive transparent droplet dome
      const beadGrad = ctx.createRadialGradient(
        dx + r * 0.22,
        dy + r * 0.3,
        r * 0.08,
        dx,
        dy,
        r,
      );
      beadGrad.addColorStop(0, `rgba(225, 248, 252, ${(0.38 * dropVisibility).toFixed(3)})`);
      beadGrad.addColorStop(0.7, `rgba(130, 195, 210, ${(0.14 * dropVisibility).toFixed(3)})`);
      beadGrad.addColorStop(1, `rgba(255, 255, 255, ${(0.08 * dropVisibility).toFixed(3)})`);
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fillStyle = beadGrad;
      ctx.fill();

      // Crisp upper-left pinhole catchlight
      ctx.beginPath();
      ctx.arc(dx - r * 0.3, dy - r * 0.3, Math.max(0.34, r * 0.26), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.78 * dropVisibility).toFixed(3)})`;
      ctx.fill();
    }

    // Subtle touch contact refraction ring on glass wall
    for (const gc of glassContactsRef.current) {
      ctx.beginPath();
      ctx.arc(gc.x, gc.y, gc.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(225, 250, 242, ${(gc.alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    ctx.restore();

    // 6. Subtle Directional Grazing Edge Lights (Replaces Harsh Wireframe Outline)
    // Soft directional left/right silhouette catchlights + delicate beveled front rim lip
    ctx.save();
    const outerSilhouetteGrad = ctx.createLinearGradient(
      CX - TOP_HALF_W,
      TOP_Y,
      CX + TOP_HALF_W,
      BOTTOM_OUTER_Y,
    );
    outerSilhouetteGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
    outerSilhouetteGrad.addColorStop(0.22, 'rgba(215, 236, 240, 0.08)');
    outerSilhouetteGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.03)');
    outerSilhouetteGrad.addColorStop(
      0.8,
      isGoalMet ? 'rgba(134, 239, 172, 0.14)' : 'rgba(167, 243, 208, 0.09)',
    );
    outerSilhouetteGrad.addColorStop(1, 'rgba(240, 252, 248, 0.28)');

    traceOuterGlass(ctx);
    ctx.strokeStyle = outerSilhouetteGrad;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // 3D Smooth Front Glass Lip (beveled thickness band — bright on lit arcs, quiet in shadow)
    const frontLipGrad = ctx.createLinearGradient(CX - TOP_HALF_W, TOP_Y, CX + TOP_HALF_W, TOP_Y);
    frontLipGrad.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
    frontLipGrad.addColorStop(0.24, 'rgba(235, 248, 250, 0.26)');
    frontLipGrad.addColorStop(0.52, 'rgba(195, 224, 228, 0.12)');
    frontLipGrad.addColorStop(0.8, 'rgba(180, 236, 218, 0.22)');
    frontLipGrad.addColorStop(1, isGoalMet ? 'rgba(167, 243, 208, 0.42)' : 'rgba(240, 252, 250, 0.36)');

    ctx.beginPath();
    ctx.ellipse(CX, TOP_Y + 0.3, TOP_HALF_W - 0.8, 7.2, 0, 0, Math.PI);
    ctx.strokeStyle = frontLipGrad;
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Subtle specular crest on the left-front glass lip
    ctx.beginPath();
    ctx.ellipse(CX, TOP_Y - 0.1, TOP_HALF_W - 0.4, 7.2, 0, Math.PI * 0.62, Math.PI * 0.96);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  };

  useEffect(() => {
    canAnimateRef.current = canAnimate;
    if (!canAnimate) {
      displayFillRef.current = targetFillRef.current;
      heightsRef.current.fill(0);
      velocitiesRef.current.fill(0);
      sloshTiltRef.current = 0;
      sloshVelRef.current = 0;
      celebrationPulseRef.current = 0;
      ripplesRef.current = [];
      glassContactsRef.current = [];
      bubblesRef.current = [];
    }
  }, [canAnimate]);

  useEffect(() => {
    exceededRef.current = isExceeded;
    const effectiveGoalMet = goalMet || presentation.goalMet;
    const justMet = !prevGoalMetRef.current && effectiveGoalMet;
    prevGoalMetRef.current = effectiveGoalMet;
    goalMetRef.current = effectiveGoalMet;

    if (justMet && canAnimateRef.current) {
      celebrationPulseRef.current = 1.0;
      for (let b = 0; b < 6; b++) {
        bubblesRef.current.push({
          xRatio: 0.22 + Math.random() * 0.56,
          yOffset: 0.18 + Math.random() * 0.72,
          vy: 0.005 + Math.random() * 0.0045,
          r: 0.7 + Math.random() * 0.85,
          alpha: 0.32 + Math.random() * 0.18,
          wobblePhase: Math.random() * Math.PI * 2,
          emeraldTint: true,
        });
      }
      if (bubblesRef.current.length > 14) {
        bubblesRef.current.splice(0, bubblesRef.current.length - 14);
      }
    }

    const canvas = canvasRef.current;
    if (!canvas || canAnimateRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    drawStaticScene(ctx, dpr, performance.now());
  }, [goalMet, presentation.goalMet, isExceeded]);

  // Trigger subtle natural ripples & fine bubbles whenever logged hydration intake changes
  useEffect(() => {
    const prevFill = targetFillRef.current;
    const prevMl = prevConsumedRef.current;
    targetFillRef.current = clampedFill;
    prevConsumedRef.current = consumedMl;

    if (!canAnimateRef.current) {
      displayFillRef.current = clampedFill;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
        drawStaticScene(ctx, dpr, performance.now());
      }
      return;
    }

    const deltaMl = consumedMl - prevMl;
    if (Math.abs(deltaMl) >= 10 || Math.abs(clampedFill - prevFill) >= 0.01) {
      const centerCol = Math.floor(WAVE_COLS * 0.5);
      const impulse = deltaMl > 0 ? -3.8 : 1.9;
      for (let i = -4; i <= 4; i++) {
        const idx = centerCol + i;
        if (idx >= 0 && idx < WAVE_COLS) {
          const weight = 1 - Math.abs(i) / 5;
          velocitiesRef.current[idx] += impulse * weight;
        }
      }

      if (clampedFill > 0.02) {
        const surfaceY = BOTTOM_INNER_Y - clampedFill * MAX_WATER_H;
        ripplesRef.current.push({
          x: CX,
          y: Math.min(BOTTOM_INNER_Y - 4, surfaceY + 4),
          radius: 3,
          maxRadius: 32,
          alpha: 0.52,
        });
      }

      if (deltaMl > 0) {
        const count = Math.min(6, Math.max(2, Math.round(deltaMl / 110)));
        for (let b = 0; b < count; b++) {
          bubblesRef.current.push({
            xRatio: 0.24 + Math.random() * 0.52,
            yOffset: 0.14 + Math.random() * 0.64,
            vy: 0.0046 + Math.random() * 0.0042,
            r: 0.65 + Math.random() * 0.8,
            alpha: 0.26 + Math.random() * 0.18,
            wobblePhase: Math.random() * Math.PI * 2,
            emeraldTint: goalMetRef.current,
          });
        }
        if (bubblesRef.current.length > 14) {
          bubblesRef.current.splice(0, bubblesRef.current.length - 14);
        }
      }
    }
  }, [clampedFill, consumedMl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    canvas.width = Math.round(CANVAS_WIDTH * dpr);
    canvas.height = Math.round(CANVAS_HEIGHT * dpr);

    if (!canAnimate) {
      drawStaticScene(ctx, dpr, performance.now());
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const stepPhysics = (dtSec: number) => {
      const dtFactor = Math.min(1.6, dtSec * 60);

      const diff = targetFillRef.current - displayFillRef.current;
      if (Math.abs(diff) > 0.0005) {
        displayFillRef.current += diff * Math.min(1, 0.1 * dtFactor);
      } else {
        displayFillRef.current = targetFillRef.current;
      }

      if (celebrationPulseRef.current > 0.005) {
        celebrationPulseRef.current *= Math.pow(0.968, dtFactor);
      } else {
        celebrationPulseRef.current = 0;
      }

      sloshVelRef.current += -sloshTiltRef.current * 0.044 * dtFactor;
      sloshVelRef.current *= Math.pow(0.922, dtFactor);
      sloshTiltRef.current += sloshVelRef.current * dtFactor;

      const h = heightsRef.current;
      const v = velocitiesRef.current;
      const leftD = leftDeltasRef.current;
      const rightD = rightDeltasRef.current;

      for (let i = 0; i < WAVE_COLS; i++) {
        const force = -SPRING_K * h[i];
        v[i] += force * dtFactor;
        v[i] *= Math.pow(DAMPING, dtFactor);
        h[i] += v[i] * dtFactor;
      }

      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < WAVE_COLS; i++) {
          if (i > 0) {
            leftD[i] = SPREAD * (h[i] - h[i - 1]);
            v[i - 1] += leftD[i] * dtFactor;
          }
          if (i < WAVE_COLS - 1) {
            rightD[i] = SPREAD * (h[i] - h[i + 1]);
            v[i + 1] += rightD[i] * dtFactor;
          }
        }
        for (let i = 0; i < WAVE_COLS; i++) {
          if (i > 0) h[i - 1] += leftD[i] * 0.5 * dtFactor;
          if (i < WAVE_COLS - 1) h[i + 1] += rightD[i] * 0.5 * dtFactor;
        }
      }

      const nextRipples: TouchRipple[] = [];
      for (const r of ripplesRef.current) {
        r.radius += 1.35 * dtFactor;
        r.alpha *= Math.pow(0.942, dtFactor);
        if (r.alpha > 0.018 && r.radius < r.maxRadius) {
          nextRipples.push(r);
        }
      }
      ripplesRef.current = nextRipples;

      const nextContacts: GlassContactFlash[] = [];
      for (const gc of glassContactsRef.current) {
        gc.radius += 1.15 * dtFactor;
        gc.alpha *= Math.pow(0.91, dtFactor);
        if (gc.alpha > 0.018 && gc.radius < gc.maxRadius) {
          nextContacts.push(gc);
        }
      }
      glassContactsRef.current = nextContacts;

      const nextBubbles: MicroBubble[] = [];
      for (const b of bubblesRef.current) {
        b.yOffset -= b.vy * dtFactor;
        b.alpha *= Math.pow(0.985, dtFactor);
        b.wobblePhase += 0.08 * dtFactor;
        if (b.yOffset > 0.04 && b.alpha > 0.03) {
          nextBubbles.push(b);
        }
      }
      bubblesRef.current = nextBubbles;
    };

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      stepPhysics(dtSec);
      drawStaticScene(ctx, dpr, now);
      rafId = requestAnimationFrame(tick);
    };

    drawStaticScene(ctx, dpr, lastTime);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [canAnimate]);

  const toCanvasLocal = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    return { x, y };
  };

  const spawnGlassContact = (canvasX: number, canvasY: number) => {
    if (!canAnimateRef.current) return;
    glassContactsRef.current.push({
      x: canvasX,
      y: canvasY,
      radius: 2.5,
      maxRadius: 19,
      alpha: 0.36,
    });
    if (glassContactsRef.current.length > 5) {
      glassContactsRef.current.shift();
    }
  };

  const injectWaveImpulse = (
    canvasX: number,
    impulse: number,
    addSurfaceRipple: boolean,
    canvasY: number,
  ) => {
    if (!canAnimateRef.current) return;
    const fillRatio = Math.max(0, Math.min(1, displayFillRef.current));
    if (fillRatio <= 0.02) return;

    const surfaceY = BOTTOM_INNER_Y - fillRatio * MAX_WATER_H;
    const touchingWaterZone = canvasY >= surfaceY - 14;
    const scale = touchingWaterZone ? 1 : 0.42;

    const normX = Math.max(0, Math.min(1, (canvasX - (CX - TOP_HALF_W)) / (TOP_HALF_W * 2)));
    const col = Math.round(normX * (WAVE_COLS - 1));
    const radiusCols = 4;
    for (let i = -radiusCols; i <= radiusCols; i++) {
      const idx = col + i;
      if (idx >= 0 && idx < WAVE_COLS) {
        const falloff = Math.cos((i / (radiusCols + 1)) * (Math.PI * 0.5));
        velocitiesRef.current[idx] += impulse * scale * falloff;
      }
    }

    if (addSurfaceRipple && touchingWaterZone) {
      const nearSurface = Math.abs(canvasY - surfaceY) <= 18;
      const rippleY = nearSurface
        ? surfaceY + 2
        : Math.max(surfaceY + 2, Math.min(BOTTOM_INNER_Y - 4, canvasY));
      const innerHalfW = Math.max(10, getInnerHalfW(rippleY) - 7);
      const rippleX = Math.max(CX - innerHalfW, Math.min(CX + innerHalfW, canvasX));
      ripplesRef.current.push({
        x: rippleX,
        y: rippleY,
        radius: 2.5,
        maxRadius: 28,
        alpha: 0.55,
      });
      if (ripplesRef.current.length > 7) {
        ripplesRef.current.shift();
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasLocal(e.clientX, e.clientY);
    if (!pt) return;
    pointerActiveRef.current = true;
    lastPointerRef.current = { x: pt.x, y: pt.y, time: performance.now() };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback when pointer capture isn't supported
    }
    spawnGlassContact(pt.x, pt.y);
    injectWaveImpulse(pt.x, -4.0, true, pt.y);
    if (displayFillRef.current > 0.02) {
      sloshVelRef.current += ((pt.x - CX) / TOP_HALF_W) * 0.42;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerActiveRef.current) return;
    const pt = toCanvasLocal(e.clientX, e.clientY);
    if (!pt) return;
    const prev = lastPointerRef.current;
    const now = performance.now();
    if (prev) {
      const dx = pt.x - prev.x;
      const dy = pt.y - prev.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= 1.5) {
        const waveForce = Math.max(-3.2, Math.min(3.2, dy * 0.22 - Math.abs(dx) * 0.11));
        const shouldAddRipple = now - prev.time > 90 && dist > 5;
        injectWaveImpulse(pt.x, waveForce, shouldAddRipple, pt.y);
        if (displayFillRef.current > 0.02) {
          sloshVelRef.current += Math.max(-0.5, Math.min(0.5, dx * 0.03));
        }
        lastPointerRef.current = {
          x: pt.x,
          y: pt.y,
          time: shouldAddRipple ? now : prev.time,
        };
      }
    } else {
      lastPointerRef.current = { x: pt.x, y: pt.y, time: now };
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointerActiveRef.current = false;
    lastPointerRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Safe fallback
    }
  };

  const statusText = isExceeded
    ? `Daily target exceeded by ${excessMl} ml`
    : goalMet || presentation.goalMet
    ? 'Daily target met'
    : 'Daily hydration progress';

  return (
    <div className={`relative flex flex-col items-center justify-center select-none ${className}`}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Pure crystal water glass at ${actualPct}% (${consumedMl} of ${targetMl} ml). ${statusText}. Touch or drag on the glass to create water ripples without changing logged intake.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        style={{ touchAction: 'none' }}
        className="h-[200px] w-[152px] cursor-pointer touch-none sm:h-[218px] sm:w-[166px]"
      />
    </div>
  );
};
