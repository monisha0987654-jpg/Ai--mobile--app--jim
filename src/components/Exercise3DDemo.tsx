import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Pause, Play, Repeat, RotateCcw } from 'lucide-react';
import type { AnimationPatternKey, EquipmentPropType, ExerciseSpec } from '@/lib/exercise-database';

interface Exercise3DDemoProps {
  exercise: ExerciseSpec;
  defaultGender?: 'male' | 'female';
  defaultView?: 'studio' | 'side' | 'front';
  heightClass?: string;
}

type CameraAngle = 'studio' | 'side' | 'front';

interface AthletePose {
  rootPos: [number, number, number];
  rootRot: [number, number, number];
  torsoRot: [number, number, number];
  headRotX: number;
  lShoulder: [number, number, number]; // x forward/up, y twist, z abduct
  rShoulder: [number, number, number];
  lElbowX: number;
  rElbowX: number;
  lHip: [number, number, number]; // x forward/flex, z abduct
  rHip: [number, number, number];
  lKneeX: number; // + bends shin backward
  rKneeX: number;
  lAnkleX: number;
  rAnkleX: number;
  phaseLabel: string;
  barHeightOffset?: number;
}

const NEUTRAL_POSE: AthletePose = {
  rootPos: [0, 0.94, 0],
  rootRot: [0, 0, 0],
  torsoRot: [0, 0, 0],
  headRotX: 0,
  lShoulder: [0.06, 0, 0.14],
  rShoulder: [0.06, 0, -0.14],
  lElbowX: -0.15,
  rElbowX: -0.15,
  lHip: [0, 0, 0.04],
  rHip: [0, 0, -0.04],
  lKneeX: 0.04,
  rKneeX: 0.04,
  lAnkleX: 0,
  rAnkleX: 0,
  phaseLabel: 'Setup',
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// Smooth 0 -> 1 -> 0 rep wave for standard strength reps
function repCurve(phase: number): { rep: number; label: string } {
  const c = phase % 1;
  if (c < 0.42) {
    return { rep: easeInOut(c / 0.42), label: 'Eccentric / Lower' };
  }
  if (c < 0.55) {
    return { rep: 1, label: 'Peak Contraction / Hold' };
  }
  if (c < 0.92) {
    return { rep: 1 - easeInOut((c - 0.55) / 0.37), label: 'Concentric / Drive' };
  }
  return { rep: 0, label: 'Reset & Brace' };
}

function evaluatePose(pattern: AnimationPatternKey, rawPhase: number): AthletePose {
  const { rep: d, label } = repCurve(rawPhase);
  const p: AthletePose = {
    ...NEUTRAL_POSE,
    lShoulder: [...NEUTRAL_POSE.lShoulder],
    rShoulder: [...NEUTRAL_POSE.rShoulder],
    lHip: [...NEUTRAL_POSE.lHip],
    rHip: [...NEUTRAL_POSE.rHip],
    torsoRot: [0, 0, 0],
    rootPos: [...NEUTRAL_POSE.rootPos],
    rootRot: [0, 0, 0],
    phaseLabel: label,
  };

  switch (pattern) {
    case 'squat_barbell': {
      p.rootPos[1] = lerp(0.94, 0.52, d);
      p.rootPos[2] = lerp(0, -0.06, d);
      p.torsoRot[0] = lerp(0.08, 0.38, d);
      p.lHip = [-lerp(0.08, 1.55, d), 0, 0.14];
      p.rHip = [-lerp(0.08, 1.55, d), 0, -0.14];
      p.lKneeX = lerp(0.08, 1.78, d);
      p.rKneeX = lerp(0.08, 1.78, d);
      p.lAnkleX = -lerp(0, 0.32, d);
      p.rAnkleX = -lerp(0, 0.32, d);
      // Hands gripping bar across upper traps
      p.lShoulder = [-0.25, 0.4, 0.92];
      p.rShoulder = [-0.25, -0.4, -0.92];
      p.lElbowX = -1.95;
      p.rElbowX = -1.95;
      break;
    }
    case 'squat_goblet':
    case 'squat_bodyweight': {
      const isGoblet = pattern === 'squat_goblet';
      p.rootPos[1] = lerp(0.94, 0.5, d);
      p.torsoRot[0] = lerp(0.04, 0.28, d);
      p.lHip = [-lerp(0.05, 1.58, d), 0, 0.14];
      p.rHip = [-lerp(0.05, 1.58, d), 0, -0.14];
      p.lKneeX = lerp(0.05, 1.82, d);
      p.rKneeX = lerp(0.05, 1.82, d);
      if (isGoblet) {
        p.lShoulder = [-0.72, -0.15, 0.12];
        p.rShoulder = [-0.72, 0.15, -0.12];
        p.lElbowX = -1.65;
        p.rElbowX = -1.65;
      } else {
        const reach = lerp(0.1, 1.25, d);
        p.lShoulder = [-reach, 0, 0.08];
        p.rShoulder = [-reach, 0, -0.08];
        p.lElbowX = -0.18;
        p.rElbowX = -0.18;
      }
      break;
    }
    case 'squat_jump': {
      const c = rawPhase % 1;
      if (c < 0.45) {
        const sq = easeInOut(c / 0.45);
        p.rootPos[1] = lerp(0.94, 0.56, sq);
        p.torsoRot[0] = lerp(0.05, 0.34, sq);
        p.lHip = [-lerp(0.05, 1.4, sq), 0, 0.12];
        p.rHip = [-lerp(0.05, 1.4, sq), 0, -0.12];
        p.lKneeX = lerp(0.05, 1.65, sq);
        p.rKneeX = lerp(0.05, 1.65, sq);
        p.lShoulder = [lerp(0.1, 0.7, sq), 0, 0.14];
        p.rShoulder = [lerp(0.1, 0.7, sq), 0, -0.14];
        p.phaseLabel = 'Load Squat';
      } else if (c < 0.78) {
        const air = Math.sin(((c - 0.45) / 0.33) * Math.PI);
        p.rootPos[1] = 0.94 + air * 0.42;
        p.torsoRot[0] = -0.05;
        p.lHip = [-0.05, 0, 0.08];
        p.rHip = [-0.05, 0, -0.08];
        p.lKneeX = 0.12;
        p.rKneeX = 0.12;
        p.lShoulder = [-lerp(0.3, 2.2, air), 0, 0.16];
        p.rShoulder = [-lerp(0.3, 2.2, air), 0, -0.16];
        p.phaseLabel = 'Triple Extension Jump';
      } else {
        const land = easeInOut((c - 0.78) / 0.22);
        p.rootPos[1] = lerp(0.8, 0.94, land);
        p.lHip = [-lerp(0.45, 0.05, land), 0, 0.1];
        p.rHip = [-lerp(0.45, 0.05, land), 0, -0.1];
        p.lKneeX = lerp(0.6, 0.05, land);
        p.rKneeX = lerp(0.6, 0.05, land);
        p.phaseLabel = 'Soft Landing Absorb';
      }
      break;
    }
    case 'split_squat': {
      p.rootPos[1] = lerp(0.92, 0.62, d);
      p.torsoRot[0] = lerp(0.08, 0.16, d);
      // Front left leg forward, rear right leg back
      p.lHip = [-lerp(0.55, 1.38, d), 0, 0.04];
      p.lKneeX = lerp(0.5, 1.48, d);
      p.rHip = [lerp(0.45, 0.65, d), 0, -0.04];
      p.rKneeX = lerp(0.3, 1.25, d);
      p.lShoulder = [0.06, 0, 0.16];
      p.rShoulder = [0.06, 0, -0.16];
      break;
    }
    case 'lunge_reverse':
    case 'lunge_walking': {
      const c = rawPhase % 1;
      const side = c < 0.5 ? 1 : -1;
      const stepPhase = (c % 0.5) * 2;
      const step = stepPhase < 0.5 ? easeInOut(stepPhase * 2) : 1 - easeInOut((stepPhase - 0.5) * 2);
      p.rootPos[1] = lerp(0.94, 0.62, step);
      p.torsoRot[0] = 0.08 * step;
      if (side > 0) {
        p.lHip = [-lerp(0.04, 1.32, step), 0, 0.05];
        p.lKneeX = lerp(0.05, 1.4, step);
        p.rHip = [lerp(0.04, 0.68, step), 0, -0.05];
        p.rKneeX = lerp(0.05, 1.38, step);
        p.lShoulder = [0.25 * step, 0, 0.14];
        p.rShoulder = [-0.25 * step, 0, -0.14];
      } else {
        p.rHip = [-lerp(0.04, 1.32, step), 0, -0.05];
        p.rKneeX = lerp(0.05, 1.4, step);
        p.lHip = [lerp(0.04, 0.68, step), 0, 0.05];
        p.lKneeX = lerp(0.05, 1.38, step);
        p.lShoulder = [-0.25 * step, 0, 0.14];
        p.rShoulder = [0.25 * step, 0, -0.14];
      }
      p.phaseLabel = side > 0 ? 'Left Stride Lunge' : 'Right Stride Lunge';
      break;
    }
    case 'rdl_hinge': {
      p.rootPos[1] = lerp(0.94, 0.86, d);
      p.rootPos[2] = lerp(0, -0.14, d);
      p.torsoRot[0] = lerp(0.05, 1.15, d);
      p.lHip = [-lerp(0.05, 1.18, d), 0, 0.05];
      p.rHip = [-lerp(0.05, 1.18, d), 0, -0.05];
      p.lKneeX = lerp(0.08, 0.24, d);
      p.rKneeX = lerp(0.08, 0.24, d);
      p.lShoulder = [-lerp(0.08, 1.05, d), 0, 0.06];
      p.rShoulder = [-lerp(0.08, 1.05, d), 0, -0.06];
      p.lElbowX = -0.06;
      p.rElbowX = -0.06;
      break;
    }
    case 'kb_swing': {
      // Phase reversed slightly so d=1 is hinge, d=0 is crisp top float
      const swing = 1 - d;
      p.rootPos[1] = lerp(0.84, 0.94, swing);
      p.torsoRot[0] = lerp(0.95, 0.04, swing);
      p.lHip = [-lerp(0.95, 0.04, swing), 0, 0.12];
      p.rHip = [-lerp(0.95, 0.04, swing), 0, -0.12];
      p.lKneeX = lerp(0.32, 0.06, swing);
      p.rKneeX = lerp(0.32, 0.06, swing);
      const armFloat = lerp(-0.1, 1.55, swing);
      p.lShoulder = [-armFloat, 0, 0.05];
      p.rShoulder = [-armFloat, 0, -0.05];
      p.lElbowX = -0.05;
      p.rElbowX = -0.05;
      p.phaseLabel = swing > 0.55 ? 'Explosive Hip Snap' : 'Loaded Back Hinge';
      break;
    }
    case 'thruster': {
      const c = rawPhase % 1;
      if (c < 0.48) {
        const sq = Math.sin((c / 0.48) * Math.PI);
        p.rootPos[1] = lerp(0.94, 0.54, sq);
        p.torsoRot[0] = lerp(0.06, 0.3, sq);
        p.lHip = [-lerp(0.06, 1.48, sq), 0, 0.12];
        p.rHip = [-lerp(0.06, 1.48, sq), 0, -0.12];
        p.lKneeX = lerp(0.06, 1.72, sq);
        p.rKneeX = lerp(0.06, 1.72, sq);
        p.lShoulder = [-0.9, 0, 0.2];
        p.rShoulder = [-0.9, 0, -0.2];
        p.lElbowX = -1.85;
        p.rElbowX = -1.85;
        p.phaseLabel = 'Front Rack Squat';
      } else {
        const pr = Math.sin(((c - 0.48) / 0.52) * Math.PI);
        p.lShoulder = [-lerp(0.9, 2.95, pr), 0, lerp(0.2, 0.14, pr)];
        p.rShoulder = [-lerp(0.9, 2.95, pr), 0, -lerp(0.2, 0.14, pr)];
        p.lElbowX = -lerp(1.85, 0.12, pr);
        p.rElbowX = -lerp(1.85, 0.12, pr);
        p.phaseLabel = 'Overhead Press Lockout';
      }
      break;
    }
    case 'glute_bridge': {
      p.rootPos = [0, 0.14 + d * 0.22, -0.05];
      p.rootRot = [-Math.PI / 2 + d * 0.44, 0, 0];
      p.torsoRot = [0.05, 0, 0];
      p.lHip = [-1.15 - d * 0.45, 0, 0.06];
      p.rHip = [-1.15 - d * 0.45, 0, -0.06];
      p.lKneeX = 1.75;
      p.rKneeX = 1.75;
      p.lShoulder = [0.15, 0, 0.2];
      p.rShoulder = [0.15, 0, -0.2];
      break;
    }
    case 'calf_raise': {
      p.rootPos[1] = 0.94 + d * 0.11;
      p.lAnkleX = d * 0.48;
      p.rAnkleX = d * 0.48;
      p.lKneeX = 0.02;
      p.rKneeX = 0.02;
      break;
    }
    case 'pushup_standard': {
      p.rootPos = [0, lerp(0.38, 0.18, d), 0];
      p.rootRot = [Math.PI / 2 - lerp(0.24, 0.08, d), 0, 0];
      p.lShoulder = [-lerp(1.32, 0.85, d), 0, lerp(0.18, 0.72, d)];
      p.rShoulder = [-lerp(1.32, 0.85, d), 0, -lerp(0.18, 0.72, d)];
      p.lElbowX = -lerp(0.1, 1.58, d);
      p.rElbowX = -lerp(0.1, 1.58, d);
      p.lHip = [0.05, 0, 0.04];
      p.rHip = [0.05, 0, -0.04];
      break;
    }
    case 'pushup_decline': {
      p.rootPos = [0, lerp(0.46, 0.22, d), 0];
      p.rootRot = [Math.PI / 2 + 0.12 - d * 0.22, 0, 0];
      p.lShoulder = [-lerp(1.55, 0.95, d), 0, lerp(0.18, 0.65, d)];
      p.rShoulder = [-lerp(1.55, 0.95, d), 0, -lerp(0.18, 0.65, d)];
      p.lElbowX = -lerp(0.1, 1.55, d);
      p.rElbowX = -lerp(0.1, 1.55, d);
      break;
    }
    case 'pushup_pike': {
      p.rootPos = [0, lerp(0.72, 0.56, d), 0];
      p.rootRot = [0.65, 0, 0];
      p.torsoRot = [1.45, 0, 0];
      p.lHip = [-1.45, 0, 0.06];
      p.rHip = [-1.45, 0, -0.06];
      p.lKneeX = 0.12;
      p.rKneeX = 0.12;
      p.lShoulder = [-lerp(2.75, 1.95, d), 0, lerp(0.18, 0.6, d)];
      p.rShoulder = [-lerp(2.75, 1.95, d), 0, -lerp(0.18, 0.6, d)];
      p.lElbowX = -lerp(0.12, 1.52, d);
      p.rElbowX = -lerp(0.12, 1.52, d);
      break;
    }
    case 'bench_press': {
      p.rootPos = [0, 0.48, 0.08];
      p.rootRot = [-Math.PI / 2, 0, 0];
      p.lHip = [-1.35, 0, 0.12];
      p.rHip = [-1.35, 0, -0.12];
      p.lKneeX = 1.48;
      p.rKneeX = 1.48;
      // Press arms straight toward ceiling -> bent elbows down to chest
      p.lShoulder = [-lerp(1.62, 0.68, d), 0, lerp(0.14, 0.68, d)];
      p.rShoulder = [-lerp(1.62, 0.68, d), 0, -lerp(0.14, 0.68, d)];
      p.lElbowX = -lerp(0.08, 1.45, d);
      p.rElbowX = -lerp(0.08, 1.45, d);
      break;
    }
    case 'overhead_press':
    case 'seated_db_press': {
      const seated = pattern === 'seated_db_press';
      p.rootPos[1] = seated ? 0.56 : 0.94;
      if (seated) {
        p.lHip = [-1.48, 0, 0.1];
        p.rHip = [-1.48, 0, -0.1];
        p.lKneeX = 1.48;
        p.rKneeX = 1.48;
      }
      const up = 1 - d; // Start shoulders pressed -> lower -> press
      p.lShoulder = [-lerp(1.2, 2.98, up), 0, lerp(0.55, 0.14, up)];
      p.rShoulder = [-lerp(1.2, 2.98, up), 0, -lerp(0.55, 0.14, up)];
      p.lElbowX = -lerp(1.75, 0.08, up);
      p.rElbowX = -lerp(1.75, 0.08, up);
      p.phaseLabel = up > 0.5 ? 'Overhead Lockout' : 'Rack Shoulder Position';
      break;
    }
    case 'tricep_dips': {
      p.rootPos = [0, lerp(0.54, 0.34, d), 0.25];
      p.torsoRot[0] = 0.18;
      p.lHip = [-1.1, 0, 0.04];
      p.rHip = [-1.1, 0, -0.04];
      p.lKneeX = 0.8;
      p.rKneeX = 0.8;
      p.lShoulder = [lerp(0.45, 1.1, d), 0, 0.16];
      p.rShoulder = [lerp(0.45, 1.1, d), 0, -0.16];
      p.lElbowX = -lerp(0.12, 1.48, d);
      p.rElbowX = -lerp(0.12, 1.48, d);
      break;
    }
    case 'bicep_curl': {
      p.lShoulder = [-0.08, 0, 0.14];
      p.rShoulder = [-0.08, 0, -0.14];
      p.lElbowX = -lerp(0.14, 2.25, d);
      p.rElbowX = -lerp(0.14, 2.25, d);
      break;
    }
    case 'db_row':
    case 'barbell_row': {
      p.rootPos[1] = 0.85;
      p.torsoRot[0] = 0.88;
      p.lHip = [-0.95, 0, 0.05];
      p.rHip = [-0.95, 0, -0.05];
      p.lKneeX = 0.36;
      p.rKneeX = 0.36;
      p.lShoulder = [-lerp(0.85, 0.15, d), 0, 0.18];
      p.rShoulder = [-lerp(0.85, 0.15, d), 0, -0.18];
      p.lElbowX = -lerp(0.08, 1.58, d);
      p.rElbowX = -lerp(0.08, 1.58, d);
      break;
    }
    case 'renegade_row': {
      const c = rawPhase % 1;
      const side = c < 0.5 ? 'left' : 'right';
      const pull = Math.sin(((c % 0.5) * 2) * Math.PI);
      p.rootPos = [0, 0.38, 0];
      p.rootRot = [Math.PI / 2 - 0.24, 0, 0];
      p.lShoulder = [-1.32, 0, 0.18];
      p.rShoulder = [-1.32, 0, -0.18];
      if (side === 'left') {
        p.lShoulder = [-lerp(1.32, 0.1, pull), 0, 0.22];
        p.lElbowX = -lerp(0.08, 1.65, pull);
      } else {
        p.rShoulder = [-lerp(1.32, 0.1, pull), 0, -0.22];
        p.rElbowX = -lerp(0.08, 1.65, pull);
      }
      p.phaseLabel = side === 'left' ? 'Left Anti-Rotation Row' : 'Right Anti-Rotation Row';
      break;
    }
    case 'lat_pulldown': {
      p.rootPos[1] = 0.56;
      p.torsoRot[0] = -0.12 * d;
      p.lHip = [-1.45, 0, 0.12];
      p.rHip = [-1.45, 0, -0.12];
      p.lKneeX = 1.45;
      p.rKneeX = 1.45;
      p.lShoulder = [-lerp(2.85, 1.05, d), 0, lerp(0.32, 0.68, d)];
      p.rShoulder = [-lerp(2.85, 1.05, d), 0, -lerp(0.32, 0.68, d)];
      p.lElbowX = -lerp(0.15, 1.72, d);
      p.rElbowX = -lerp(0.15, 1.72, d);
      break;
    }
    case 'pullup': {
      p.rootPos[1] = 1.12 + d * 0.42;
      p.lShoulder = [-lerp(2.9, 1.25, d), 0, lerp(0.28, 0.72, d)];
      p.rShoulder = [-lerp(2.9, 1.25, d), 0, -lerp(0.28, 0.72, d)];
      p.lElbowX = -lerp(0.1, 1.85, d);
      p.rElbowX = -lerp(0.1, 1.85, d);
      p.lKneeX = 0.55;
      p.rKneeX = 0.55;
      break;
    }
    case 'hanging_leg_raise': {
      p.rootPos[1] = 1.28;
      p.lShoulder = [-2.95, 0, 0.25];
      p.rShoulder = [-2.95, 0, -0.25];
      p.lElbowX = -0.06;
      p.rElbowX = -0.06;
      p.lHip = [-lerp(0.05, 1.75, d), 0, 0.04];
      p.rHip = [-lerp(0.05, 1.75, d), 0, -0.04];
      p.lKneeX = lerp(0.04, 0.22, d);
      p.rKneeX = lerp(0.04, 0.22, d);
      break;
    }
    case 'plank_hold': {
      const breathe = Math.sin(rawPhase * Math.PI * 2) * 0.012;
      p.rootPos = [0, 0.25 + breathe, 0];
      p.rootRot = [Math.PI / 2 - 0.14, 0, 0];
      p.lShoulder = [-1.42, 0, 0.14];
      p.rShoulder = [-1.42, 0, -0.14];
      p.lElbowX = -1.55;
      p.rElbowX = -1.55;
      p.phaseLabel = 'Isometric Brace Hold';
      break;
    }
    case 'plank_to_pushup': {
      p.rootPos = [0, lerp(0.25, 0.39, d), 0];
      p.rootRot = [Math.PI / 2 - lerp(0.14, 0.24, d), 0, 0];
      p.lShoulder = [-1.38, 0, 0.16];
      p.rShoulder = [-1.38, 0, -0.16];
      p.lElbowX = -lerp(1.55, 0.08, d);
      p.rElbowX = -lerp(1.55, 0.08, d);
      break;
    }
    case 'dead_bug': {
      const c = rawPhase % 1;
      const alt = c < 0.5 ? 1 : -1;
      const ext = Math.sin(((c % 0.5) * 2) * Math.PI);
      p.rootPos = [0, 0.12, 0];
      p.rootRot = [-Math.PI / 2, 0, 0];
      p.lHip = [-1.52 + (alt > 0 ? ext * 1.25 : 0), 0, 0.06];
      p.rHip = [-1.52 + (alt < 0 ? ext * 1.25 : 0), 0, -0.06];
      p.lKneeX = alt > 0 ? lerp(1.5, 0.18, ext) : 1.5;
      p.rKneeX = alt < 0 ? lerp(1.5, 0.18, ext) : 1.5;
      p.lShoulder = [-1.52 - (alt < 0 ? ext * 1.35 : 0), 0, 0.08];
      p.rShoulder = [-1.52 - (alt > 0 ? ext * 1.35 : 0), 0, -0.08];
      p.phaseLabel = alt > 0 ? 'Left Leg + Right Arm Reach' : 'Right Leg + Left Arm Reach';
      break;
    }
    case 'bicycle_crunch': {
      const c = rawPhase % 1;
      const s = Math.sin(c * Math.PI * 2);
      p.rootPos = [0, 0.12, 0];
      p.rootRot = [-Math.PI / 2, 0, 0];
      p.torsoRot = [-0.42, s * 0.45, 0];
      const lDrive = Math.max(0, s);
      const rDrive = Math.max(0, -s);
      p.lHip = [-lerp(0.6, 1.85, lDrive), 0, 0.05];
      p.rHip = [-lerp(0.6, 1.85, rDrive), 0, -0.05];
      p.lKneeX = lerp(0.15, 1.65, lDrive);
      p.rKneeX = lerp(0.15, 1.65, rDrive);
      p.lShoulder = [-2.1, 0, 0.65];
      p.rShoulder = [-2.1, 0, -0.65];
      p.lElbowX = -2.1;
      p.rElbowX = -2.1;
      p.phaseLabel = s >= 0 ? 'Right Elbow to Left Knee' : 'Left Elbow to Right Knee';
      break;
    }
    case 'russian_twist': {
      const s = Math.sin(rawPhase * Math.PI * 2);
      p.rootPos = [0, 0.15, 0];
      p.rootRot = [-0.62, 0, 0];
      p.torsoRot = [0.05, s * 0.72, 0];
      p.lHip = [-1.15, 0, 0.05];
      p.rHip = [-1.15, 0, -0.05];
      p.lKneeX = 1.1;
      p.rKneeX = 1.1;
      p.lShoulder = [-0.75, -s * 0.25, 0.08];
      p.rShoulder = [-0.75, -s * 0.25, -0.08];
      p.lElbowX = -1.1;
      p.rElbowX = -1.1;
      p.phaseLabel = s >= 0 ? 'Rotate Left Obliques' : 'Rotate Right Obliques';
      break;
    }
    case 'mountain_climber': {
      const s = Math.sin(rawPhase * Math.PI * 4);
      const lDrive = Math.max(0, s);
      const rDrive = Math.max(0, -s);
      p.rootPos = [0, 0.36, 0];
      p.rootRot = [Math.PI / 2 - 0.24, 0, 0];
      p.lShoulder = [-1.32, 0, 0.15];
      p.rShoulder = [-1.32, 0, -0.15];
      p.lHip = [-lDrive * 1.45, 0, 0.05];
      p.rHip = [-rDrive * 1.45, 0, -0.05];
      p.lKneeX = lDrive * 1.55;
      p.rKneeX = rDrive * 1.55;
      p.phaseLabel = 'Alternating Knee Drive';
      break;
    }
    case 'high_knees': {
      const s = Math.sin(rawPhase * Math.PI * 4);
      const lUp = Math.max(0, s);
      const rUp = Math.max(0, -s);
      p.rootPos[1] = 0.94 + Math.abs(s) * 0.06;
      p.lHip = [-lUp * 1.52, 0, 0.04];
      p.rHip = [-rUp * 1.52, 0, -0.04];
      p.lKneeX = lUp * 1.58;
      p.rKneeX = rUp * 1.58;
      p.lShoulder = [-rUp * 0.8 + lUp * 0.35, 0, 0.14];
      p.rShoulder = [-lUp * 0.8 + rUp * 0.35, 0, -0.14];
      p.lElbowX = -1.45;
      p.rElbowX = -1.45;
      p.phaseLabel = 'Rapid High-Knee Sprint';
      break;
    }
    case 'jumping_jacks': {
      const open = (1 - Math.cos(rawPhase * Math.PI * 2)) / 2;
      p.rootPos[1] = 0.94 + Math.sin(rawPhase * Math.PI * 2) * 0.08;
      p.lHip = [0, 0, 0.04 + open * 0.32];
      p.rHip = [0, 0, -0.04 - open * 0.32];
      p.lKneeX = open * 0.14;
      p.rKneeX = open * 0.14;
      p.lShoulder = [-0.08, 0, 0.14 + open * 2.55];
      p.rShoulder = [-0.08, 0, -0.14 - open * 2.55];
      p.phaseLabel = open > 0.5 ? 'Overhead Open Hop' : 'Reset Base Stance';
      break;
    }
    case 'burpee': {
      const c = rawPhase % 1;
      if (c < 0.25) {
        const sq = easeInOut(c / 0.25);
        p.rootPos[1] = lerp(0.94, 0.5, sq);
        p.torsoRot[0] = lerp(0.05, 0.6, sq);
        p.lHip = [-sq * 1.55, 0, 0.1];
        p.rHip = [-sq * 1.55, 0, -0.1];
        p.lKneeX = sq * 1.8;
        p.rKneeX = sq * 1.8;
        p.lShoulder = [-sq * 1.3, 0, 0.14];
        p.rShoulder = [-sq * 1.3, 0, -0.14];
        p.phaseLabel = 'Drop to Mat';
      } else if (c < 0.65) {
        const sub = Math.sin(((c - 0.25) / 0.4) * Math.PI);
        p.rootPos = [0, lerp(0.36, 0.18, sub), 0];
        p.rootRot = [Math.PI / 2 - lerp(0.22, 0.08, sub), 0, 0];
        p.lShoulder = [-lerp(1.3, 0.85, sub), 0, 0.18 + sub * 0.4];
        p.rShoulder = [-lerp(1.3, 0.85, sub), 0, -0.18 - sub * 0.4];
        p.lElbowX = -lerp(0.1, 1.5, sub);
        p.rElbowX = -lerp(0.1, 1.5, sub);
        p.phaseLabel = 'Plank & Chest Lower';
      } else {
        const jump = Math.sin(((c - 0.65) / 0.35) * Math.PI);
        p.rootPos[1] = 0.86 + jump * 0.42;
        p.lShoulder = [-lerp(0.2, 2.75, jump), 0, 0.14];
        p.rShoulder = [-lerp(0.2, 2.75, jump), 0, -0.14];
        p.phaseLabel = 'Snap Up & Reach';
      }
      break;
    }
    case 'cat_cow': {
      const wave = Math.sin(rawPhase * Math.PI * 2); // +1 cow, -1 cat
      p.rootPos = [0, 0.56, 0];
      p.rootRot = [Math.PI / 2 - 0.02, 0, 0];
      p.torsoRot = [wave * 0.28, 0, 0];
      p.headRotX = wave * 0.35;
      p.lShoulder = [-1.45, 0, 0.08];
      p.rShoulder = [-1.45, 0, -0.08];
      p.lHip = [-1.52, 0, 0.06];
      p.rHip = [-1.52, 0, -0.06];
      p.lKneeX = 1.55;
      p.rKneeX = 1.55;
      p.phaseLabel = wave >= 0 ? 'Inhale · Thoracic Cow Dip' : 'Exhale · Cat Spine Arch';
      break;
    }
    case 'childs_pose': {
      const breathe = (Math.sin(rawPhase * Math.PI * 2) + 1) * 0.5;
      p.rootPos = [0, 0.25, -0.25];
      p.rootRot = [Math.PI / 2 + 0.18, 0, 0];
      p.torsoRot = [0.28 + breathe * 0.08, 0, 0];
      p.lHip = [-2.15, 0, 0.14];
      p.rHip = [-2.15, 0, -0.14];
      p.lKneeX = 2.45;
      p.rKneeX = 2.45;
      p.lShoulder = [-2.85, 0, 0.18];
      p.rShoulder = [-2.85, 0, -0.18];
      p.phaseLabel = 'Deep Lat & Hip Decompression';
      break;
    }
    case 'hip_flexor_stretch': {
      p.rootPos[1] = lerp(0.68, 0.62, d);
      p.torsoRot[0] = -0.04;
      p.lHip = [-lerp(1.25, 1.48, d), 0, 0.05];
      p.lKneeX = lerp(1.35, 1.55, d);
      p.rHip = [lerp(0.28, 0.65, d), 0, -0.05];
      p.rKneeX = 1.25;
      p.lShoulder = [-lerp(0.2, 2.6, d), 0, 0.12];
      p.rShoulder = [-lerp(0.2, 2.6, d), 0, -0.12];
      p.phaseLabel = 'Gentle Anterior Hip Glide';
      break;
    }
    case 'seated_forward_fold': {
      p.rootPos = [0, 0.14, 0];
      p.torsoRot[0] = lerp(0.08, 0.92, d);
      p.lHip = [-1.52, 0, 0.05];
      p.rHip = [-1.52, 0, -0.05];
      p.lKneeX = 0.08;
      p.rKneeX = 0.08;
      p.lShoulder = [-lerp(0.4, 1.38, d), 0, 0.08];
      p.rShoulder = [-lerp(0.4, 1.38, d), 0, -0.08];
      p.phaseLabel = 'Seated Hamstring Lengthen';
      break;
    }
    case 'worlds_greatest_stretch': {
      const c = rawPhase % 1;
      const open = Math.sin(c * Math.PI);
      p.rootPos = [0, 0.45, 0];
      p.torsoRot = [0.75, -open * 1.15, 0];
      p.lHip = [-1.52, 0, 0.12];
      p.lKneeX = 1.55;
      p.rHip = [0.68, 0, -0.06];
      p.rKneeX = 0.15;
      p.rShoulder = [-1.4, 0, -0.12];
      p.lShoulder = [-lerp(1.1, 2.65, open), 0, open * 0.75];
      p.phaseLabel = 'Lunge & Thoracic Reach';
      break;
    }
    case 'superman_hold': {
      p.rootPos = [0, 0.12 + d * 0.06, 0];
      p.rootRot = [Math.PI / 2, 0, 0];
      p.torsoRot[0] = -d * 0.34;
      p.lShoulder = [-2.75 - d * 0.2, 0, 0.25];
      p.rShoulder = [-2.75 - d * 0.2, 0, -0.25];
      p.lHip = [d * 0.32, 0, 0.05];
      p.rHip = [d * 0.32, 0, -0.05];
      break;
    }
    case 'band_pull_apart': {
      p.lShoulder = [-1.45, 0, lerp(0.08, 1.48, d)];
      p.rShoulder = [-1.45, 0, -lerp(0.08, 1.48, d)];
      p.lElbowX = -0.08;
      p.rElbowX = -0.08;
      break;
    }
    case 'leg_press': {
      p.rootPos = [0, 0.42, 0.15];
      p.rootRot = [-1.18, 0, 0];
      const depth = d;
      p.lHip = [-lerp(0.65, 1.55, depth), 0, 0.1];
      p.rHip = [-lerp(0.65, 1.55, depth), 0, -0.1];
      p.lKneeX = lerp(0.14, 1.68, depth);
      p.rKneeX = lerp(0.14, 1.68, depth);
      p.lShoulder = [0.1, 0, 0.22];
      p.rShoulder = [0.1, 0, -0.22];
      break;
    }
  }

  return p;
}

function createGymFloorTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d0e14';
    ctx.fillRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(225, 29, 116, 0.2)');
    grad.addColorStop(0.55, 'rgba(168, 85, 247, 0.08)');
    grad.addColorStop(1, 'rgba(9, 9, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(192, 198, 212, 0.18)';
    ctx.lineWidth = 1.5;
    [95, 165, 230].forEach(r => {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.strokeStyle = 'rgba(244, 63, 142, 0.25)';
    ctx.beginPath();
    ctx.moveTo(size / 2, 28);
    ctx.lineTo(size / 2, size - 28);
    ctx.moveTo(28, size / 2);
    ctx.lineTo(size - 28, size / 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function getCameraCoords(angle: CameraAngle, isFloorOrBench: boolean): { pos: [number, number, number]; target: [number, number, number] } {
  const targetY = isFloorOrBench ? 0.45 : 0.95;
  switch (angle) {
    case 'side':
      return { pos: [3.25, targetY + 0.3, 0.08], target: [0, targetY, 0] };
    case 'front':
      return { pos: [0.06, targetY + 0.35, 3.25], target: [0, targetY, 0] };
    default:
      return { pos: [2.35, targetY + 0.55, 2.45], target: [0, targetY, 0] };
  }
}

export const Exercise3DDemo: React.FC<Exercise3DDemoProps> = ({
  exercise,
  defaultGender = 'male',
  defaultView = 'studio',
  heightClass = 'h-[360px] sm:h-[420px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [gender, setGender] = useState<'male' | 'female'>(defaultGender);
  const [cameraAngle, setCameraAngle] = useState<CameraAngle>(defaultView);
  const [playing, setPlaying] = useState(true);
  const [looping, setLooping] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [phaseLabel, setPhaseLabel] = useState<string>('Setup');
  const [phasePct, setPhasePct] = useState<number>(0);

  const stateRef = useRef({
    playing: true,
    looping: true,
    speed: 1,
    progress: 0,
    lastUiEmit: 0,
    cameraRequest: null as CameraAngle | null,
  });

  useEffect(() => {
    stateRef.current.playing = playing;
  }, [playing]);

  useEffect(() => {
    stateRef.current.looping = looping;
  }, [looping]);

  useEffect(() => {
    stateRef.current.speed = speed;
  }, [speed]);

  useEffect(() => {
    stateRef.current.cameraRequest = cameraAngle;
  }, [cameraAngle]);

  const handleRestart = () => {
    stateRef.current.progress = 0;
    stateRef.current.playing = true;
    setPlaying(true);
    setPhasePct(0);
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(280, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const glCtx = renderer.getContext();
    const debugRendererInfo = glCtx.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = String(
      debugRendererInfo ? glCtx.getParameter(debugRendererInfo.UNMASKED_RENDERER_WEBGL) : '',
    );
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09090D');
    scene.fog = new THREE.FogExp2('#09090D', 0.085);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const isLowProp =
      exercise.equipmentProp === 'mat' ||
      exercise.equipmentProp === 'bench' ||
      exercise.animationPattern === 'leg_press';
    const initialCam = getCameraCoords(cameraAngle, isLowProp);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 45);
    camera.position.set(...initialCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 2.1;
    controls.maxDistance = 5.4;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(...initialCam.target);
    controls.update();

    // Lighting setup
    scene.add(new THREE.HemisphereLight('#e2e8f0', '#0b0b12', 0.65));
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.65);
    keyLight.position.set(2.8, 4.6, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight('#E11D74', 2.4, 9);
    rimLight.position.set(-2.2, 2.3, -1.7);
    scene.add(rimLight);

    const accentFill = new THREE.PointLight('#A855F7', 1.5, 8);
    accentFill.position.set(2.1, 1.5, -1.8);
    scene.add(accentFill);

    // Studio stage platform
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const floorTex = createGymFloorTexture(maxAniso);
    const floorMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.35, 0.07, 56),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.45,
        metalness: 0.25,
      }),
    );
    floorMesh.position.y = -0.035;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const ringGlow = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.012, 10, 64),
      new THREE.MeshStandardMaterial({
        color: '#E11D74',
        emissive: '#E11D74',
        emissiveIntensity: 0.75,
      }),
    );
    ringGlow.rotation.x = Math.PI / 2;
    ringGlow.position.y = 0.005;
    scene.add(ringGlow);

    // Static Environment Equipment (Mat / Bench / Pullup Rig / Leg Press Sled)
    const propGroup = new THREE.Group();
    scene.add(propGroup);

    const metalMat = new THREE.MeshStandardMaterial({
      color: '#C0C6D4',
      metalness: 0.85,
      roughness: 0.22,
    });
    const darkGearMat = new THREE.MeshStandardMaterial({
      color: '#181A22',
      metalness: 0.35,
      roughness: 0.55,
    });
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#20222D',
      metalness: 0.4,
      roughness: 0.45,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: '#E11D74',
      emissive: '#BE185D',
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });

    const equip: EquipmentPropType = exercise.equipmentProp;
    if (equip === 'mat') {
      const mat = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.025, 1.95),
        new THREE.MeshStandardMaterial({ color: '#14161E', roughness: 0.8 }),
      );
      mat.position.set(0, 0.012, 0);
      mat.receiveShadow = true;
      propGroup.add(mat);
    }

    if (equip === 'bench') {
      const benchTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 1.25), darkGearMat);
      benchTop.position.set(0, 0.39, 0.08);
      benchTop.castShadow = true;
      benchTop.receiveShadow = true;
      propGroup.add(benchTop);
      [-0.45, 0.58].forEach(z => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.06), metalMat);
        leg.position.set(0, 0.19, z);
        leg.castShadow = true;
        propGroup.add(leg);
      });
    }

    if (equip === 'pullup_bar' || exercise.animationPattern === 'lat_pulldown') {
      [-0.65, 0.65].forEach(x => {
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.35, 0.055), darkGearMat);
        upright.position.set(x, 1.175, -0.05);
        upright.castShadow = true;
        propGroup.add(upright);
      });
      const topBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 1.38, 16),
        metalMat,
      );
      topBar.rotation.z = Math.PI / 2;
      topBar.position.set(0, 2.3, -0.05);
      propGroup.add(topBar);
    }

    let legPressSled: THREE.Mesh | null = null;
    if (exercise.animationPattern === 'leg_press') {
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.08), darkGearMat);
      seatBack.position.set(0, 0.42, -0.25);
      seatBack.rotation.x = 0.45;
      propGroup.add(seatBack);

      const sledFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.25), metalMat);
      sledFrame.position.set(0, 0.72, 0.38);
      sledFrame.rotation.x = -0.62;
      propGroup.add(sledFrame);

      legPressSled = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.06), plateMat);
      legPressSled.position.set(0, 0.96, 0.72);
      legPressSled.rotation.x = -0.62;
      propGroup.add(legPressSled);
    }

    // Articulated Athlete Proportions (Male vs Female silhouette scaling)
    const isFemale = gender === 'female';
    const shoulderW = isFemale ? 0.185 : 0.22;
    const chestScaleX = isFemale ? 0.88 : 1.04;
    const waistScaleX = isFemale ? 0.82 : 0.94;
    const hipW = isFemale ? 0.12 : 0.11;

    const primaryStr = exercise.primaryMuscles.join(' ').toLowerCase();
    const glowIf = (keywords: string[]) =>
      keywords.some(k => primaryStr.includes(k)) ? 0.32 : 0;

    const skinMat = new THREE.MeshStandardMaterial({
      color: '#d49a73',
      roughness: 0.55,
      metalness: 0.04,
    });
    const suitChestMat = new THREE.MeshStandardMaterial({
      color: '#1b1d28',
      roughness: 0.42,
      metalness: 0.18,
      emissive: '#E11D74',
      emissiveIntensity: glowIf(['chest', 'pectoral', 'lat', 'back', 'rhomboid', 'trap', 'shoulder', 'deltoid']),
    });
    const suitCoreMat = new THREE.MeshStandardMaterial({
      color: '#161822',
      roughness: 0.48,
      metalness: 0.15,
      emissive: '#E11D74',
      emissiveIntensity: glowIf(['core', 'abs', 'abdomin', 'oblique', 'spine', 'erector', 'full body']),
    });
    const suitLegMat = new THREE.MeshStandardMaterial({
      color: '#1c1e2a',
      roughness: 0.44,
      metalness: 0.16,
      emissive: '#E11D74',
      emissiveIntensity: glowIf(['quad', 'glute', 'hamstring', 'leg', 'calf', 'hip', 'soleus', 'gastrocnemius']),
    });
    const armAccentMat = new THREE.MeshStandardMaterial({
      color: '#c98e68',
      roughness: 0.5,
      metalness: 0.06,
      emissive: '#E11D74',
      emissiveIntensity: glowIf(['bicep', 'tricep', 'shoulder', 'deltoid', 'arm']),
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: '#E11D74',
      roughness: 0.38,
      metalness: 0.2,
    });

    const athlete = new THREE.Group();
    scene.add(athlete);

    // Pelvis / Root
    const pelvis = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.11, 0.12, 8, 16),
      suitLegMat,
    );
    pelvis.rotation.z = Math.PI / 2;
    pelvis.scale.set(1, hipW / 0.11, 0.86);
    pelvis.castShadow = true;
    athlete.add(pelvis);

    // Spine / Torso Pivot
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.06, 0);
    athlete.add(torsoPivot);

    const waist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132 * waistScaleX, 0.118, 0.22, 16),
      suitCoreMat,
    );
    waist.position.y = 0.12;
    waist.scale.z = 0.72;
    waist.castShadow = true;
    torsoPivot.add(waist);

    const chest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158 * chestScaleX, 0.132 * waistScaleX, 0.26, 16),
      suitChestMat,
    );
    chest.position.y = 0.34;
    chest.scale.z = 0.74;
    chest.castShadow = true;
    torsoPivot.add(chest);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.08, 12), skinMat);
    neck.position.y = 0.5;
    torsoPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 16), skinMat);
    head.position.set(0, 0.61, 0.01);
    head.castShadow = true;
    torsoPivot.add(head);

    // Arms helper
    const makeArm = (side: -1 | 1) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * shoulderW, 0.43, 0);
      torsoPivot.add(shoulderPivot);

      const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), suitChestMat);
      shoulderPivot.add(shoulderJoint);

      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.22, 6, 12), armAccentMat);
      upperArm.position.y = -0.14;
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      const elbowPivot = new THREE.Group();
      elbowPivot.position.y = -0.28;
      shoulderPivot.add(elbowPivot);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.21, 6, 12), armAccentMat);
      forearm.position.y = -0.12;
      forearm.castShadow = true;
      elbowPivot.add(forearm);

      const handAnchor = new THREE.Group();
      handAnchor.position.y = -0.25;
      elbowPivot.add(handAnchor);

      const handMesh = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), skinMat);
      handAnchor.add(handMesh);

      return { shoulderPivot, elbowPivot, handAnchor };
    };

    const lArm = makeArm(1);
    const rArm = makeArm(-1);

    // Legs helper
    const makeLeg = (side: -1 | 1) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * hipW, -0.02, 0);
      athlete.add(hipPivot);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.34, 6, 14), suitLegMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hipPivot.add(thigh);

      const kneePivot = new THREE.Group();
      kneePivot.position.y = -0.44;
      hipPivot.add(kneePivot);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.34, 6, 12), skinMat);
      shin.position.y = -0.22;
      shin.castShadow = true;
      kneePivot.add(shin);

      const anklePivot = new THREE.Group();
      anklePivot.position.y = -0.44;
      kneePivot.add(anklePivot);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.06, 0.2), shoeMat);
      shoe.position.set(0, -0.025, 0.05);
      shoe.castShadow = true;
      anklePivot.add(shoe);

      return { hipPivot, kneePivot, anklePivot };
    };

    const lLeg = makeLeg(1);
    const rLeg = makeLeg(-1);

    // Handheld Equipment Props attached accurately in 3D space
    let heldBarbell: THREE.Group | null = null;
    if (
      equip === 'barbell' ||
      exercise.animationPattern === 'bench_press' ||
      exercise.animationPattern === 'lat_pulldown'
    ) {
      heldBarbell = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.65, 16), metalMat);
      shaft.rotation.z = Math.PI / 2;
      heldBarbell.add(shaft);
      if (exercise.animationPattern !== 'lat_pulldown') {
        [-0.72, 0.72].forEach(x => {
          const plate = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.16, 0.05, 20),
            plateMat,
          );
          plate.rotation.z = Math.PI / 2;
          plate.position.x = x;
          plate.castShadow = true;
          heldBarbell!.add(plate);
        });
      }
      scene.add(heldBarbell);
    }

    if (equip === 'dumbbells') {
      [lArm.handAnchor, rArm.handAnchor].forEach(anchor => {
        const db = new THREE.Group();
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 10), metalMat);
        handle.rotation.x = Math.PI / 2;
        db.add(handle);
        [-0.08, 0.08].forEach(z => {
          const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.045, 12), plateMat);
          headMesh.rotation.x = Math.PI / 2;
          headMesh.position.z = z;
          db.add(headMesh);
        });
        anchor.add(db);
      });
    }

    let heldKettlebell: THREE.Group | null = null;
    if (equip === 'kettlebell') {
      heldKettlebell = new THREE.Group();
      const kbBody = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), plateMat);
      kbBody.position.y = -0.08;
      heldKettlebell.add(kbBody);
      const kbHandle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 8, 16), metalMat);
      kbHandle.position.y = 0.01;
      heldKettlebell.add(kbHandle);
      scene.add(heldKettlebell);
    }

    let bandMesh: THREE.Mesh | null = null;
    if (equip === 'band') {
      bandMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), bandMat);
      bandMesh.rotation.z = Math.PI / 2;
      scene.add(bandMesh);
    }

    const vL = new THREE.Vector3();
    const vR = new THREE.Vector3();
    const lFootVec = new THREE.Vector3();
    const rFootVec = new THREE.Vector3();

    const applyPose = (pose: AthletePose) => {
      athlete.position.set(...pose.rootPos);
      athlete.rotation.set(...pose.rootRot);
      torsoPivot.rotation.set(...pose.torsoRot);
      head.rotation.x = pose.headRotX;

      lArm.shoulderPivot.rotation.set(...pose.lShoulder);
      rArm.shoulderPivot.rotation.set(...pose.rShoulder);
      lArm.elbowPivot.rotation.x = pose.lElbowX;
      rArm.elbowPivot.rotation.x = pose.rElbowX;

      lLeg.hipPivot.rotation.set(...pose.lHip);
      rLeg.hipPivot.rotation.set(...pose.rHip);
      lLeg.kneePivot.rotation.x = pose.lKneeX;
      rLeg.kneePivot.rotation.x = pose.rKneeX;
      lLeg.anklePivot.rotation.x = pose.lAnkleX;
      rLeg.anklePivot.rotation.x = pose.rAnkleX;

      athlete.updateMatrixWorld(true);

      if (heldBarbell) {
        lArm.handAnchor.getWorldPosition(vL);
        rArm.handAnchor.getWorldPosition(vR);
        heldBarbell.position.copy(vL).add(vR).multiplyScalar(0.5);
        if (exercise.animationPattern === 'squat_barbell') {
          heldBarbell.position.y += 0.04;
          heldBarbell.position.z -= 0.06;
        }
      }

      if (heldKettlebell) {
        lArm.handAnchor.getWorldPosition(vL);
        rArm.handAnchor.getWorldPosition(vR);
        heldKettlebell.position.copy(vL).add(vR).multiplyScalar(0.5);
      }

      if (bandMesh) {
        lArm.handAnchor.getWorldPosition(vL);
        rArm.handAnchor.getWorldPosition(vR);
        bandMesh.position.copy(vL).add(vR).multiplyScalar(0.5);
        bandMesh.scale.y = Math.max(0.15, vL.distanceTo(vR));
      }

      if (legPressSled) {
        lLeg.anklePivot.getWorldPosition(lFootVec);
        rLeg.anklePivot.getWorldPosition(rFootVec);
        legPressSled.position.copy(lFootVec).add(rFootVec).multiplyScalar(0.5);
        legPressSled.position.z += 0.14;
      }
    };

    applyPose(evaluatePose(exercise.animationPattern, 0));

    let rafId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(280, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const cycleSeconds =
      exercise.category === 'mobility'
        ? 4.2
        : exercise.category === 'cardio'
        ? 2.2
        : 3.1;

    const animate = () => {
      if (disposed) return;

      if (stateRef.current.cameraRequest) {
        const nextCam = getCameraCoords(stateRef.current.cameraRequest, isLowProp);
        camera.position.set(...nextCam.pos);
        controls.target.set(...nextCam.target);
        controls.update();
        stateRef.current.cameraRequest = null;
      }

      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      if (stateRef.current.playing) {
        let next = stateRef.current.progress + (dt * stateRef.current.speed) / cycleSeconds;
        if (next >= 1) {
          if (stateRef.current.looping) {
            next = next % 1;
          } else {
            next = 0.99;
            stateRef.current.playing = false;
            setPlaying(false);
          }
        }
        stateRef.current.progress = next;
        const pose = evaluatePose(exercise.animationPattern, next);
        applyPose(pose);

        if (now - stateRef.current.lastUiEmit > 120) {
          stateRef.current.lastUiEmit = now;
          setPhaseLabel(pose.phaseLabel);
          setPhasePct(Math.round(next * 100));
        }
      }

      controls.update();
      renderer.render(scene, camera);

      const scheduleNext = () => {
        if (!disposed) rafId = window.requestAnimationFrame(animate);
      };

      if (isSoftwareGl) {
        const delayMs = now - lastTime > 48 ? 100 : 32;
        window.setTimeout(scheduleNext, delayMs);
      } else {
        scheduleNext();
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      floorTex.dispose();
      envTarget.dispose();
      scene.traverse(obj => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach(mat => mat.dispose());
          else m.material.dispose();
        }
      });
      renderer.dispose();
      if (container) container.innerHTML = '';
    };
  }, [exercise, gender]);

  return (
    <div className="space-y-3">
      {/* Relative WebGL Stage Wrapper — solid opacity overlays only (no backdrop-blur over WebGL) */}
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#09090D]">
        <div ref={containerRef} className={`w-full cursor-grab active:cursor-grabbing ${heightClass}`} />

        {/* Top-Left Biomechanical Phase Tag */}
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-white/15 bg-[#0E0F13]/92 px-3 py-1.5 text-xs">
          <div className="font-semibold text-[#F43F8E]">3D Biomechanics · {gender === 'male' ? 'Male' : 'Female'} Model</div>
          <div className="font-mono-tabular mt-0.5 text-[11px] text-[#FAF8F5]">
            {phaseLabel} · {phasePct}%
          </div>
        </div>

        {/* Top-Right Camera View & Physique Toggle */}
        <div className="absolute right-3 top-3 flex flex-wrap items-center justify-end gap-1.5">
          {(
            [
              { key: 'studio', label: '3/4' },
              { key: 'side', label: 'Side View' },
              { key: 'front', label: 'Front View' },
            ] as const
          ).map(cam => (
            <button
              key={cam.key}
              type="button"
              onClick={() => setCameraAngle(cam.key)}
              className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold transition ${
                cameraAngle === cam.key
                  ? 'border-[#E11D74] bg-[#E11D74] text-white'
                  : 'border-white/15 bg-[#0E0F13]/92 text-[#D1D5DB] hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setGender(g => (g === 'male' ? 'female' : 'male'))}
            className="min-h-[34px] rounded-lg border border-white/15 bg-[#0E0F13]/92 px-2.5 text-[11px] font-semibold text-[#C0C6D4] hover:border-[#F43F8E]/60 hover:text-white"
          >
            {gender === 'male' ? 'Switch Female' : 'Switch Male'}
          </button>
        </div>

        {/* Bottom Scrub Progress Line */}
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#E11D74] to-[#A855F7] transition-all duration-100"
            style={{ width: `${phasePct}%` }}
          />
        </div>
      </div>

      {/* Controls Dock Below Canvas */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0E0F13] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying(p => !p)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#E11D74] to-[#BE185D] px-3.5 text-xs font-semibold text-white"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-white/10 px-2.5 text-xs font-semibold text-[#D1D5DB] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            onClick={() => setLooping(l => !l)}
            className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
              looping
                ? 'border-[#E11D74]/50 bg-[#E11D74]/15 text-[#F43F8E]'
                : 'border-white/10 text-[#9CA3AF] hover:text-white'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>Loop</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span className="mr-1 text-[11px] text-[#9CA3AF]">Speed:</span>
          {[0.25, 0.5, 1, 1.25].map(rate => (
            <button
              key={rate}
              type="button"
              onClick={() => setSpeed(rate)}
              className={`min-h-[34px] rounded-lg px-2.5 font-mono-tabular text-[11px] font-semibold transition ${
                speed === rate
                  ? 'bg-[#E11D74] text-white'
                  : 'border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
              }`}
            >
              {rate === 0.5 ? '0.5x Slow' : `${rate}x`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
