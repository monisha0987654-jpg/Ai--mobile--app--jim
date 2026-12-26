import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Activity, AlertTriangle, Loader2 } from 'lucide-react';
import {
  MUSCLE_ZONE_LABELS,
  type AnimationPatternKey,
  type CameraAngleView,
  type EquipmentPropType,
  type ExerciseSpec,
  type MuscleZoneKey,
} from '@/lib/exercise-database';
import {
  createKettlebellBodyGeometry,
  createOlympicPlateGeometry,
  createProceduralStudioTextures,
  detectRenderProfile,
} from '@/lib/three-anatomy-studio';
import {
  applyAnatomicalPose,
  applyRigArmIK,
  loadRiggedHumanTrainer,
  updateMuscleShaderUniforms,
  type BuildLevel,
  type RiggedHumanTrainer,
  type TrainerGender,
  type VisualStyleMode,
} from '@/lib/human-rig-studio';

// Live, CORS-enabled rigged human .glb trainers & Google Draco decoder CDN
export const MALE_MODEL_URL =
  'https://raw.githubusercontent.com/wass08/r3f-lipsync-tutorial/main/public/models/646d9dcdc8a5f5bddbfac913.glb';
export const FEMALE_MODEL_URL =
  'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Michelle.glb';
export const DRACO_DECODER_URL =
  'https://www.gstatic.com/draco/versioned/decoders/1.5.6/';

export type AthleteGender = TrainerGender;
export type ExperienceLevel = 'beginner' | 'advanced';
export type MovementPhaseLabel =
  | 'Starting Position'
  | 'Movement Prep'
  | 'Eccentric'
  | 'Peak Contraction'
  | 'Concentric'
  | 'Isometric Hold';
export type BreathingCueLabel = 'Inhale · Control' | 'Exhale · Drive' | 'Steady Nasal Breath';

export interface Exercise3DDemoProps {
  exercise: ExerciseSpec;
  heightClass?: string;
  trainerGender?: TrainerGender;
  buildLevel?: BuildLevel;
  visualMode?: VisualStyleMode;
  showMuscleOverlay?: boolean;
  experienceLevel?: ExperienceLevel;
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  loop?: boolean;
  speed?: number;
  activeView?: CameraAngleView;
  mistakeMode?: boolean;
  resetCameraTick?: number;
  replayTick?: number;
  scrubPhaseSignal?: { phase01: number; seq: number } | null;
  onPhaseUpdate?: (meta: {
    phase01: number;
    phaseLabel: MovementPhaseLabel;
    breathingLabel: BreathingCueLabel;
    effort: number;
  }) => void;
  onModelStatusChange?: (status: { loading: boolean; error: string | null }) => void;
  // Backwards-compatible optional aliases
  externalVisualMode?: VisualStyleMode;
  externalSpeed?: number;
  externalShowMuscleOverlay?: boolean;
  onTrainerGenderChange?: (gender: TrainerGender) => void;
  onMistakeModeChange?: (mistake: boolean) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

interface PoseState {
  hipPos: [number, number, number];
  pelvisRot: [number, number, number];
  torsoRot: [number, number, number];
  headRot: [number, number, number];
  lShoulder: [number, number, number];
  rShoulder: [number, number, number];
  lElbow: [number, number, number];
  rElbow: [number, number, number];
  lWrist: [number, number, number];
  rWrist: [number, number, number];
  lHip: [number, number, number];
  rHip: [number, number, number];
  lKnee: [number, number, number];
  rKnee: [number, number, number];
  lAnkle: [number, number, number];
  rAnkle: [number, number, number];
  lForeArmTwist?: number;
  rForeArmTwist?: number;
  lClavicle?: [number, number, number];
  rClavicle?: [number, number, number];
  breath?: number;
  allowSubZero?: boolean;
  effort: number;
  phaseLabel: MovementPhaseLabel;
  breathingLabel: BreathingCueLabel;
  groundFeet?: boolean;
  barWorldPos?: [number, number, number];
  barWorldRotX?: number;
}

// Pre-allocated scratch helpers (zero per-frame GC allocations)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qKb = new THREE.Quaternion();
const _kbEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _ikTargetL = new THREE.Vector3();
const _ikTargetR = new THREE.Vector3();
const _ikPoleL = new THREE.Vector3();
const _ikPoleR = new THREE.Vector3();
const _shL = new THREE.Vector3();
const _shR = new THREE.Vector3();
const _sp2 = new THREE.Vector3();
const _hdPos = new THREE.Vector3();
const _hpPos = new THREE.Vector3();
const _knPos = new THREE.Vector3();
const _ftPos = new THREE.Vector3();
const _toePos = new THREE.Vector3();
const _hubPos = new THREE.Vector3();
const _ropeDir = new THREE.Vector3();
const _ropeMid = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _qRope = new THREE.Quaternion();
const _footLPos = new THREE.Vector3();
const _footRPos = new THREE.Vector3();
const _toeLPos = new THREE.Vector3();
const _toeRPos = new THREE.Vector3();
const _swayDir = new THREE.Vector3();
const _swayRight = new THREE.Vector3();
const _curSwayOffset = new THREE.Vector3();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function smoothRep(phase01: number): number {
  return 0.5 - 0.5 * Math.cos(phase01 * Math.PI * 2);
}

function derivePhaseMeta(
  phase01: number,
  isHold = false,
  isPullUpPeak = true,
): { phaseLabel: MovementPhaseLabel; breathingLabel: BreathingCueLabel } {
  if (isHold) {
    return {
      phaseLabel: 'Isometric Hold',
      breathingLabel: 'Steady Nasal Breath',
    };
  }
  const p = ((phase01 % 1) + 1) % 1;
  if (p < 0.08 || p > 0.94) {
    return { phaseLabel: 'Starting Position', breathingLabel: 'Inhale · Control' };
  }
  if (p < 0.2) {
    return { phaseLabel: 'Movement Prep', breathingLabel: 'Inhale · Control' };
  }
  if (isPullUpPeak) {
    if (p < 0.44) return { phaseLabel: 'Concentric', breathingLabel: 'Exhale · Drive' };
    if (p <= 0.58) return { phaseLabel: 'Peak Contraction', breathingLabel: 'Exhale · Drive' };
    return { phaseLabel: 'Eccentric', breathingLabel: 'Inhale · Control' };
  }
  if (p < 0.44) return { phaseLabel: 'Eccentric', breathingLabel: 'Inhale · Control' };
  if (p <= 0.58) return { phaseLabel: 'Peak Contraction', breathingLabel: 'Exhale · Drive' };
  return { phaseLabel: 'Concentric', breathingLabel: 'Exhale · Drive' };
}

const UNGROUNDED_PATTERNS = new Set<AnimationPatternKey>([
  'squat_jump',
  'step_up',
  'glute_bridge',
  'band_glute_bridge',
  'calf_raise_seated',
  'pushup_standard',
  'pushup_decline',
  'pushup_pike',
  'bench_press',
  'seated_db_press',
  'tricep_dips',
  'wrist_curl',
  'cable_row',
  'band_row',
  'renegade_row',
  'lat_pulldown',
  'pullup',
  'hanging_leg_raise',
  'plank_hold',
  'plank_to_pushup',
  'dead_bug',
  'bicycle_crunch',
  'russian_twist',
  'mountain_climber',
  'burpee',
  'cat_cow',
  'childs_pose',
  'hip_flexor_stretch',
  'seated_forward_fold',
  'worlds_greatest_stretch',
  'superman_hold',
  'leg_press',
]);

function basePose(): PoseState {
  return {
    hipPos: [0, 0.94, 0],
    pelvisRot: [0, 0, 0],
    torsoRot: [0, 0, 0],
    headRot: [0, 0, 0],
    lShoulder: [0, 0, 0.14],
    rShoulder: [0, 0, -0.14],
    lElbow: [-0.08, 0, 0],
    rElbow: [-0.08, 0, 0],
    lWrist: [0, 0, 0],
    rWrist: [0, 0, 0],
    lHip: [0, 0, 0.03],
    rHip: [0, 0, -0.03],
    lKnee: [0.03, 0, 0],
    rKnee: [0.03, 0, 0],
    lAnkle: [0, 0, 0],
    rAnkle: [0, 0, 0],
    lForeArmTwist: 0,
    rForeArmTwist: 0,
    breath: 0.35,
    effort: 0.25,
    phaseLabel: 'Starting Position',
    breathingLabel: 'Inhale · Control',
    groundFeet: true,
  };
}

function applyConservativeMistakeDelta(
  pattern: AnimationPatternKey,
  phase: number,
  pose: PoseState,
): PoseState {
  const s = smoothRep(phase);
  const w = Math.sin(phase * Math.PI * 2);

  if (pattern.startsWith('squat') || pattern.includes('lunge')) {
    // Knee valgus cave, chest collapse & truncated squat depth
    pose.hipPos = [pose.hipPos[0], pose.hipPos[1] + s * 0.11, pose.hipPos[2]];
    pose.torsoRot = [pose.torsoRot[0] + s * 0.24, pose.torsoRot[1], pose.torsoRot[2]];
    pose.lHip = [pose.lHip[0], pose.lHip[1], pose.lHip[2] - s * 0.13];
    pose.rHip = [pose.rHip[0], pose.rHip[1], pose.rHip[2] + s * 0.13];
    pose.effort = Math.max(0.15, pose.effort * 0.78);
  } else if (pattern === 'rdl_hinge' || pattern === 'kb_swing') {
    // Rounded lumbar/thoracic spine & locked knees
    pose.torsoRot = [pose.torsoRot[0] + s * 0.3, pose.torsoRot[1], pose.torsoRot[2]];
    pose.headRot = [pose.headRot[0] + 0.24, pose.headRot[1], pose.headRot[2]];
    pose.lKnee = [0.04, 0, 0];
    pose.rKnee = [0.04, 0, 0];
  } else if (pattern.startsWith('pushup') || pattern === 'plank_hold' || pattern === 'plank_to_pushup') {
    // Lumbar hip sag & flared elbows
    pose.hipPos = [pose.hipPos[0], Math.max(0.14, pose.hipPos[1] - 0.08), pose.hipPos[2]];
    pose.pelvisRot = [pose.pelvisRot[0] + 0.16, pose.pelvisRot[1], pose.pelvisRot[2]];
    pose.lShoulder = [pose.lShoulder[0], pose.lShoulder[1], pose.lShoulder[2] + 0.22];
    pose.rShoulder = [pose.rShoulder[0], pose.rShoulder[1], pose.rShoulder[2] - 0.22];
  } else if (pattern === 'bench_press') {
    // Over-flared elbows & truncated partial ROM
    pose.lShoulder = [pose.lShoulder[0], pose.lShoulder[1], pose.lShoulder[2] + 0.24];
    pose.rShoulder = [pose.rShoulder[0], pose.rShoulder[1], pose.rShoulder[2] - 0.24];
    pose.effort = Math.max(0.2, pose.effort * 0.78);
  } else if (pattern === 'overhead_press' || pattern === 'seated_db_press' || pattern === 'thruster') {
    // Lumbar hyperextension arch & forward drift
    pose.torsoRot = [pose.torsoRot[0] - s * 0.24, 0, 0];
    pose.lShoulder = [pose.lShoulder[0] + s * 0.25, pose.lShoulder[1], pose.lShoulder[2]];
    pose.rShoulder = [pose.rShoulder[0] + s * 0.25, pose.rShoulder[1], pose.rShoulder[2]];
  } else if (pattern === 'bicep_curl' || pattern === 'hammer_curl') {
    // Momentum elbow swing & lower-back lean
    pose.torsoRot = [pose.torsoRot[0] - s * 0.16, 0, 0];
    pose.lShoulder = [pose.lShoulder[0] - s * 0.42, pose.lShoulder[1], pose.lShoulder[2]];
    pose.rShoulder = [pose.rShoulder[0] - s * 0.42, pose.rShoulder[1], pose.rShoulder[2]];
  } else if (pattern === 'lateral_raise' || pattern === 'cable_face_pull') {
    // Trap shrug & backward torso sway
    pose.torsoRot = [pose.torsoRot[0] - s * 0.16, 0, 0];
    pose.lShoulder = [pose.lShoulder[0], pose.lShoulder[1], pose.lShoulder[2] + s * 0.24];
    pose.rShoulder = [pose.rShoulder[0], pose.rShoulder[1], pose.rShoulder[2] - s * 0.24];
  } else if (pattern.includes('row') || pattern === 'lat_pulldown' || pattern === 'pullup') {
    // Momentum jerk & truncated contraction
    pose.torsoRot = [pose.torsoRot[0] - 0.22 + w * 0.08, 0, 0];
    pose.effort = Math.max(0.2, pose.effort * 0.72);
  } else if (pattern === 'cable_pushdown') {
    // Upper arm swing forward & shoulder roll instead of pinned elbows
    pose.torsoRot = [pose.torsoRot[0] + 0.14, 0, 0];
    pose.effort = Math.max(0.2, pose.effort * 0.74);
  } else if (pattern === 'glute_bridge' || pattern === 'band_glute_bridge') {
    // Lumbar over-arch & half hip lock-out
    pose.hipPos = [pose.hipPos[0], pose.hipPos[1] - s * 0.07, pose.hipPos[2]];
    pose.torsoRot = [pose.torsoRot[0] - s * 0.16, 0, 0];
  } else if (pattern === 'leg_press') {
    // Lower back peel off pad & knee lock snap
    pose.pelvisRot = [pose.pelvisRot[0] - 0.14, 0, 0];
    pose.lKnee = [0.05, 0, 0];
    pose.rKnee = [0.05, 0, 0];
  } else if (pattern === 'jumping_jacks') {
    // Incomplete overhead arm range + bent elbows + forward torso slouch
    pose.torsoRot = [pose.torsoRot[0] + 0.22, 0, 0];
    pose.lShoulder = [0, 0, 0.14 + s * 1.35];
    pose.rShoulder = [0, 0, -0.14 - s * 1.35];
    pose.lElbow = [-0.88, 0, 0];
    pose.rElbow = [-0.88, 0, 0];
    pose.effort = Math.max(0.25, pose.effort * 0.72);
  } else {
    // Generic rushed momentum / truncated ROM for isolation or core moves
    pose.torsoRot = [pose.torsoRot[0] + w * 0.16, pose.torsoRot[1], pose.torsoRot[2]];
    pose.lShoulder = [pose.lShoulder[0] + w * 0.14, pose.lShoulder[1], pose.lShoulder[2]];
    pose.rShoulder = [pose.rShoulder[0] + w * 0.14, pose.rShoulder[1], pose.rShoulder[2]];
    pose.effort = Math.max(0.2, pose.effort * 0.78);
  }
  return pose;
}

function evaluateCleanPose(
  pattern: AnimationPatternKey,
  phase: number,
  s: number,
  w: number,
  p: PoseState,
  romScale: number,
): PoseState {
  const rs = s * romScale;
  const rw = w * romScale;
  p.breath = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);

  switch (pattern) {
    case 'squat_barbell': {
      const d = rs;
      p.hipPos = [0, 0.94 - d * 0.39, -d * 0.14];
      p.torsoRot = [d * 0.38, 0, 0];
      p.headRot = [-d * 0.22, 0, 0];
      p.lHip = [-d * 1.54, 0, 0.15];
      p.rHip = [-d * 1.54, 0, -0.15];
      p.lKnee = [d * 1.66, 0, 0];
      p.rKnee = [d * 1.66, 0, 0];
      p.lAnkle = [-d * 0.34, 0, 0];
      p.rAnkle = [-d * 0.34, 0, 0];
      p.lShoulder = [0.16, 0.85, 1.08];
      p.rShoulder = [0.16, -0.85, -1.08];
      p.lElbow = [-1.92, 0, 0];
      p.rElbow = [-1.92, 0, 0];
      p.effort = clamp01(0.25 + d * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'squat_goblet': {
      const d = rs;
      p.hipPos = [0, 0.94 - d * 0.4, -d * 0.11];
      p.torsoRot = [d * 0.26, 0, 0];
      p.headRot = [-d * 0.15, 0, 0];
      p.lHip = [-d * 1.56, 0, 0.17];
      p.rHip = [-d * 1.56, 0, -0.17];
      p.lKnee = [d * 1.7, 0, 0];
      p.rKnee = [d * 1.7, 0, 0];
      p.lAnkle = [-d * 0.36, 0, 0];
      p.rAnkle = [-d * 0.36, 0, 0];
      p.lShoulder = [-0.88, -0.22, 0.26];
      p.rShoulder = [-0.88, 0.22, -0.26];
      p.lElbow = [-1.52, 0, 0];
      p.rElbow = [-1.52, 0, 0];
      p.effort = clamp01(0.25 + d * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'squat_bodyweight': {
      const d = rs;
      p.hipPos = [0, 0.94 - d * 0.38, -d * 0.11];
      p.torsoRot = [d * 0.32, 0, 0];
      p.lHip = [-d * 1.52, 0, 0.13];
      p.rHip = [-d * 1.52, 0, -0.13];
      p.lKnee = [d * 1.62, 0, 0];
      p.rKnee = [d * 1.62, 0, 0];
      p.lAnkle = [-d * 0.34, 0, 0];
      p.rAnkle = [-d * 0.34, 0, 0];
      p.lShoulder = [-d * 1.18, 0, 0.08];
      p.rShoulder = [-d * 1.18, 0, -0.08];
      p.effort = clamp01(0.2 + d * 0.8);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'squat_jump': {
      // C1-continuous countermovement crouch -> explosive drive -> airborne arc -> soft landing catch
      const prepSquat =
        smoothstep01(0.0, 0.28, phase) * (1 - smoothstep01(0.28, 0.44, phase));
      const landAbsorb =
        0.74 * smoothstep01(0.70, 0.82, phase) * (1 - smoothstep01(0.82, 1.0, phase));
      const squat = (prepSquat + landAbsorb) * romScale;
      const airU = clamp01((phase - 0.44) / 0.28);
      const jump =
        (phase > 0.44 && phase < 0.72 ? Math.pow(Math.sin(airU * Math.PI), 1.1) : 0) * romScale;
      const armBack = prepSquat * 0.76 * romScale;
      const armReach =
        (phase > 0.36 && phase < 0.84
          ? Math.pow(Math.sin(clamp01((phase - 0.36) / 0.48) * Math.PI), 0.9)
          : 0) * romScale;

      p.groundFeet = jump < 0.015;
      p.hipPos = [0, 0.94 - squat * 0.34 + jump * 0.36, -squat * 0.08];
      p.torsoRot = [squat * 0.30 - jump * 0.08, 0, 0];
      p.lHip = [-squat * 1.38 + jump * 0.10, 0, 0.11];
      p.rHip = [-squat * 1.38 + jump * 0.10, 0, -0.11];
      p.lKnee = [squat * 1.52 + jump * 0.16, 0, 0];
      p.rKnee = [squat * 1.52 + jump * 0.16, 0, 0];
      p.lAnkle = [-squat * 0.30 + jump * 0.42, 0, 0];
      p.rAnkle = [-squat * 0.30 + jump * 0.42, 0, 0];
      p.lShoulder = [armBack - armReach * 1.42 - landAbsorb * 0.55, 0, 0.15];
      p.rShoulder = [armBack - armReach * 1.42 - landAbsorb * 0.55, 0, -0.15];
      p.lElbow = [-0.08 - armBack * 0.42 - armReach * 0.28 - landAbsorb * 0.35, 0, 0];
      p.rElbow = [-0.08 - armBack * 0.42 - armReach * 0.28 - landAbsorb * 0.35, 0, 0];
      p.effort = clamp01(0.3 + jump * 0.7 + squat * 0.35);
      p.phaseLabel = jump > 0.15 ? 'Concentric' : squat > 0.55 ? 'Peak Contraction' : 'Eccentric';
      p.breathingLabel = jump > 0.12 ? 'Exhale · Drive' : 'Inhale · Control';
      return p;
    }

    case 'split_squat': {
      const d = rs;
      p.hipPos = [0, 0.9 - d * 0.31, 0.18];
      p.torsoRot = [d * 0.15, 0, 0];
      p.lHip = [-0.52 - d * 0.84, 0, 0.05];
      p.lKnee = [0.62 + d * 0.92, 0, 0];
      p.lAnkle = [-0.14 - d * 0.14, 0, 0];
      p.rHip = [0.64 - d * 0.14, 0, -0.05];
      p.rKnee = [0.58 + d * 0.88, 0, 0];
      p.rAnkle = [0.46, 0, 0];
      p.lShoulder = [0, 0, 0.16];
      p.rShoulder = [0, 0, -0.16];
      p.effort = clamp01(0.3 + d * 0.7);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'lunge_reverse': {
      const d = rs;
      p.hipPos = [0, 0.92 - d * 0.3, -d * 0.12];
      p.torsoRot = [d * 0.1, 0, 0];
      p.lHip = [-d * 1.32, 0, 0.05];
      p.lKnee = [d * 1.48, 0, 0];
      p.lAnkle = [-d * 0.16, 0, 0];
      p.rHip = [d * 0.52, 0, -0.05];
      p.rKnee = [d * 1.34, 0, 0];
      p.rAnkle = [d * 0.35, 0, 0];
      p.lShoulder = [-d * 0.3, 0, 0.16];
      p.rShoulder = [-d * 0.3, 0, -0.16];
      p.effort = clamp01(0.25 + d * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'lunge_walking': {
      // Seamless cyclic left-then-right alternating step forward & return with zero loop snap
      const leftLead = phase < 0.5;
      const subPhase = leftLead ? phase * 2 : (phase - 0.5) * 2;
      const drop = smoothRep(subPhase) * romScale;
      p.hipPos = [0, 0.94 - drop * 0.29, drop * 0.14];
      p.torsoRot = [drop * 0.12, 0, 0];
      if (leftLead) {
        p.lHip = [-drop * 1.3, 0, 0.05];
        p.lKnee = [drop * 1.44, 0, 0];
        p.lAnkle = [-drop * 0.14, 0, 0];
        p.rHip = [drop * 0.52, 0, -0.05];
        p.rKnee = [drop * 1.32, 0, 0];
        p.rAnkle = [drop * 0.35, 0, 0];
        p.lShoulder = [drop * 0.24, 0, 0.14];
        p.rShoulder = [-drop * 0.42, 0, -0.14];
      } else {
        p.rHip = [-drop * 1.3, 0, -0.05];
        p.rKnee = [drop * 1.44, 0, 0];
        p.rAnkle = [-drop * 0.14, 0, 0];
        p.lHip = [drop * 0.52, 0, 0.05];
        p.lKnee = [drop * 1.32, 0, 0];
        p.lAnkle = [drop * 0.35, 0, 0];
        p.lShoulder = [-drop * 0.42, 0, 0.14];
        p.rShoulder = [drop * 0.24, 0, -0.14];
      }
      p.lElbow = [-0.25, 0, 0];
      p.rElbow = [-0.25, 0, 0];
      p.effort = clamp01(0.28 + drop * 0.72);
      p.phaseLabel = drop > 0.75 ? 'Peak Contraction' : subPhase < 0.5 ? 'Eccentric' : 'Concentric';
      p.breathingLabel = subPhase < 0.5 ? 'Inhale · Control' : 'Exhale · Drive';
      return p;
    }

    case 'step_up': {
      const step = rs;
      p.hipPos = [0, 0.94 + step * 0.36, -0.22 + step * 0.4];
      p.torsoRot = [0.2 - step * 0.15, 0, 0];
      p.lHip = [-1.08 + step * 1.02, 0, 0.05];
      p.lKnee = [1.14 - step * 1.08, 0, 0];
      p.lAnkle = [-0.1 + step * 0.1, 0, 0];
      p.rHip = [0.16 - step * 0.28, 0, -0.05];
      p.rKnee = [0.12 + step * 0.24, 0, 0];
      p.lShoulder = [0.06, 0, 0.18];
      p.rShoulder = [0.06, 0, -0.18];
      p.effort = clamp01(0.25 + step * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'rdl_hinge': {
      const h = rs;
      p.hipPos = [0, 0.94 - h * 0.15, -h * 0.19];
      p.torsoRot = [h * 1.24, 0, 0];
      p.headRot = [-h * 0.34, 0, 0];
      p.lHip = [-h * 1.18, 0, 0.04];
      p.rHip = [-h * 1.18, 0, -0.04];
      p.lKnee = [0.18 + h * 0.18, 0, 0];
      p.rKnee = [0.18 + h * 0.18, 0, 0];
      p.lShoulder = [-h * 1.1, 0, 0.08];
      p.rShoulder = [-h * 1.1, 0, -0.08];
      p.lForeArmTwist = -0.75;
      p.rForeArmTwist = 0.75;
      p.effort = clamp01(0.25 + h * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'kb_swing': {
      const snap = rs;
      const hinge = (1 - s) * romScale + (1 - romScale) * 0.2;
      p.hipPos = [0, 0.94 - hinge * 0.16, -hinge * 0.16];
      p.torsoRot = [hinge * 1.08, 0, 0];
      p.lHip = [-hinge * 1.12, 0, 0.1];
      p.rHip = [-hinge * 1.12, 0, -0.1];
      p.lKnee = [0.14 + hinge * 0.34, 0, 0];
      p.rKnee = [0.14 + hinge * 0.34, 0, 0];
      const armPitch = -hinge * 0.42 - snap * 1.48;
      p.lShoulder = [armPitch, -0.18, 0.08];
      p.rShoulder = [armPitch, 0.18, -0.08];
      p.effort = clamp01(0.25 + snap * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'thruster': {
      if (phase < 0.5) {
        const d = smoothRep(phase / 0.5) * romScale;
        p.hipPos = [0, 0.94 - d * 0.36, -d * 0.09];
        p.torsoRot = [d * 0.26, 0, 0];
        p.lHip = [-d * 1.48, 0, 0.06 + d * 0.08];
        p.rHip = [-d * 1.48, 0, -0.06 - d * 0.08];
        p.lKnee = [d * 1.6, 0, 0];
        p.rKnee = [d * 1.6, 0, 0];
        p.lShoulder = [-1.08, 0, 0.18];
        p.rShoulder = [-1.08, 0, -0.18];
        p.lElbow = [-1.62, 0, 0];
        p.rElbow = [-1.62, 0, 0];
        p.effort = clamp01(0.35 + d * 0.45);
        p.phaseLabel = d > 0.7 ? 'Eccentric' : 'Starting Position';
        p.breathingLabel = 'Inhale · Control';
      } else {
        const press = smoothRep((phase - 0.5) / 0.5) * romScale;
        p.hipPos = [0, 0.94, 0];
        p.lHip = [0, 0, 0.06];
        p.rHip = [0, 0, -0.06];
        p.lShoulder = [-1.08 - press * 1.88, 0, 0.18];
        p.rShoulder = [-1.08 - press * 1.88, 0, -0.18];
        p.lClavicle = [0, 0, press * 0.18];
        p.rClavicle = [0, 0, -press * 0.18];
        p.lElbow = [-1.62 * (1 - press), 0, 0];
        p.rElbow = [-1.62 * (1 - press), 0, 0];
        p.effort = clamp01(0.4 + press * 0.6);
        p.phaseLabel = press > 0.85 ? 'Peak Contraction' : 'Concentric';
        p.breathingLabel = 'Exhale · Drive';
      }
      return p;
    }

    case 'glute_bridge': {
      const lift = rs;
      p.hipPos = [0, 0.16 + lift * 0.28, 0.18];
      p.pelvisRot = [-Math.PI / 2 + lift * 0.38, 0, 0];
      p.torsoRot = [-lift * 0.38, 0, 0];
      p.lHip = [-1.22 + lift * 0.58, 0, 0.08];
      p.rHip = [-1.22 + lift * 0.58, 0, -0.08];
      p.lKnee = [1.82 - lift * 0.24, 0, 0];
      p.rKnee = [1.82 - lift * 0.24, 0, 0];
      p.lShoulder = [0.22, 0, 0.24];
      p.rShoulder = [0.22, 0, -0.24];
      p.effort = clamp01(0.2 + lift * 0.8);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'band_glute_bridge': {
      const lift = rs;
      const abduct = 0.14 + lift * 0.24;
      p.hipPos = [0, 0.16 + lift * 0.28, 0.18];
      p.pelvisRot = [-Math.PI / 2 + lift * 0.36, 0, 0];
      p.torsoRot = [-lift * 0.36, 0, 0];
      p.lHip = [-1.22 + lift * 0.56, 0, abduct];
      p.rHip = [-1.22 + lift * 0.56, 0, -abduct];
      p.lKnee = [1.82 - lift * 0.24, 0, 0];
      p.rKnee = [1.82 - lift * 0.24, 0, 0];
      p.lShoulder = [0.22, 0, 0.24];
      p.rShoulder = [0.22, 0, -0.24];
      p.effort = clamp01(0.24 + lift * 0.76);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'calf_raise': {
      const rise = rs;
      // Full heel elevation onto balls of feet with clean plantarflexion drive
      p.hipPos = [0, 0.94 + rise * 0.11, 0];
      p.lAnkle = [rise * 0.72, 0, 0];
      p.rAnkle = [rise * 0.72, 0, 0];
      p.lShoulder = [0, 0, 0.14];
      p.rShoulder = [0, 0, -0.14];
      p.effort = clamp01(0.22 + rise * 0.78);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'calf_raise_seated': {
      const rise = rs;
      // Seated steadily on bench while forefoot stays planted: deep dorsiflex stretch -> full plantarflexion peak
      p.hipPos = [0, 0.5, -0.08];
      p.torsoRot = [0.06, 0, 0];
      p.lHip = [-1.36 - rise * 0.11, 0, 0.08];
      p.rHip = [-1.36 - rise * 0.11, 0, -0.08];
      p.lKnee = [1.22 + rise * 0.11, 0, 0];
      p.rKnee = [1.22 + rise * 0.11, 0, 0];
      p.lAnkle = [-0.18 + rise * 0.88, 0, 0];
      p.rAnkle = [-0.18 + rise * 0.88, 0, 0];
      p.lShoulder = [-0.46, 0, 0.14];
      p.rShoulder = [-0.46, 0, -0.14];
      p.lElbow = [-0.92, 0, 0];
      p.rElbow = [-0.92, 0, 0];
      p.effort = clamp01(0.22 + rise * 0.78);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'pushup_standard': {
      const d = rs;
      // True floor-pivoted plank geometry: toes stay at y≈0.02-0.04m, hands stay planted under shoulders
      p.hipPos = [0, 0.32 - d * 0.17, -0.22];
      p.pelvisRot = [Math.PI / 2 - 0.3 + d * 0.19, 0, 0];
      p.headRot = [-0.36, 0, 0];
      p.lHip = [-0.04, 0, 0.05];
      p.rHip = [-0.04, 0, -0.05];
      p.lShoulder = [-1.28 + d * 0.52, 0, 0.2 + d * 0.44];
      p.rShoulder = [-1.28 + d * 0.52, 0, -0.2 - d * 0.44];
      p.lElbow = [-0.1 - d * 1.48, 0, 0];
      p.rElbow = [-0.1 - d * 1.48, 0, 0];
      p.lWrist = [0.92, 0, 0];
      p.rWrist = [0.92, 0, 0];
      p.lAnkle = [-0.55, 0, 0];
      p.rAnkle = [-0.55, 0, 0];
      p.effort = clamp01(0.28 + d * 0.72);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'pushup_decline': {
      const d = rs;
      // Feet anchored atop bench behind (z≈-0.58, y≈0.48), hands planted on floor forward
      p.hipPos = [0, 0.5 - d * 0.15, 0.26];
      p.pelvisRot = [Math.PI / 2 + 0.04 + d * 0.19, 0, 0];
      p.headRot = [-0.32, 0, 0];
      p.lShoulder = [-1.32 + d * 0.48, 0, 0.22 + d * 0.42];
      p.rShoulder = [-1.32 + d * 0.48, 0, -0.22 - d * 0.42];
      p.lElbow = [-0.1 - d * 1.46, 0, 0];
      p.rElbow = [-0.1 - d * 1.46, 0, 0];
      p.lWrist = [0.92, 0, 0];
      p.rWrist = [0.92, 0, 0];
      p.lAnkle = [-0.5, 0, 0];
      p.rAnkle = [-0.5, 0, 0];
      p.effort = clamp01(0.3 + d * 0.7);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'pushup_pike': {
      const d = rs;
      // True inverted-V pike pushup: toes planted behind (z≈-0.60), hips high, hands on floor forward (z≈+0.42)
      p.hipPos = [0, 0.52 - d * 0.12, -0.06];
      p.pelvisRot = [Math.PI / 2 - 0.76 + d * 0.12, 0, 0];
      p.torsoRot = [1.14 + d * 0.16, 0, 0];
      p.headRot = [-0.26, 0, 0];
      p.lHip = [-0.36, 0, 0.08];
      p.rHip = [-0.36, 0, -0.08];
      p.lKnee = [0.22, 0, 0];
      p.rKnee = [0.22, 0, 0];
      p.lAnkle = [-0.45, 0, 0];
      p.rAnkle = [-0.45, 0, 0];
      p.lShoulder = [-1.85 + d * 0.45, 0, 0.22 + d * 0.28];
      p.rShoulder = [-1.85 + d * 0.45, 0, -0.22 - d * 0.28];
      p.lElbow = [-0.14 - d * 1.4, 0, 0];
      p.rElbow = [-0.14 - d * 1.4, 0, 0];
      p.lWrist = [0.85, 0, 0];
      p.rWrist = [0.85, 0, 0];
      p.effort = clamp01(0.3 + d * 0.7);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'bench_press': {
      const d = rs;
      // Supine on flat bench pad (y≈0.4625m); knees ~72° forward so shins clear bench & feet plant flat without lifting hips
      p.hipPos = [0, 0.505, 0.14];
      p.pelvisRot = [-Math.PI / 2, 0, 0];
      p.lHip = [-0.04, 0, 0.2];
      p.rHip = [-0.04, 0, -0.2];
      p.lKnee = [1.26, 0, 0];
      p.rKnee = [1.26, 0, 0];
      p.lAnkle = [0.24, 0, 0];
      p.rAnkle = [0.24, 0, 0];
      p.lShoulder = [-1.52 + d * 0.78, 0, 0.28 + d * 0.58];
      p.rShoulder = [-1.52 + d * 0.78, 0, -0.28 - d * 0.58];
      p.lElbow = [-0.08 - d * 1.56, 0, 0];
      p.rElbow = [-0.08 - d * 1.56, 0, 0];
      p.lForeArmTwist = -1.48;
      p.rForeArmTwist = 1.48;
      p.effort = clamp01(0.28 + d * 0.72);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'cable_fly': {
      const squeeze = rs;
      p.hipPos = [0, 0.93, 0.24];
      p.torsoRot = [0.14, 0, 0];
      p.lHip = [-0.22, 0, 0.08];
      p.rHip = [0.24, 0, -0.08];
      p.lKnee = [0.22, 0, 0];
      p.rKnee = [0.2, 0, 0];
      p.lShoulder = [-0.32 - squeeze * 1.12, 0, 1.32 - squeeze * 1.24];
      p.rShoulder = [-0.32 - squeeze * 1.12, 0, -1.32 + squeeze * 1.24];
      p.lElbow = [-0.34, 0, 0];
      p.rElbow = [-0.34, 0, 0];
      p.effort = clamp01(0.22 + squeeze * 0.78);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'overhead_press': {
      const press = rs;
      p.hipPos = [0, 0.94, 0];
      p.lShoulder = [-1.25 - press * 1.72, 0, 0.22];
      p.rShoulder = [-1.25 - press * 1.72, 0, -0.22];
      p.lClavicle = [0, 0, press * 0.18];
      p.rClavicle = [0, 0, -press * 0.18];
      p.lElbow = [-1.55 * (1 - press), 0, 0];
      p.rElbow = [-1.55 * (1 - press), 0, 0];
      p.effort = clamp01(0.25 + press * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'seated_db_press': {
      const press = rs;
      p.hipPos = [0, 0.53, -0.04];
      p.lHip = [-1.36, 0, 0.14];
      p.rHip = [-1.36, 0, -0.14];
      p.lKnee = [1.22, 0, 0];
      p.rKnee = [1.22, 0, 0];
      p.lAnkle = [0.14, 0, 0];
      p.rAnkle = [0.14, 0, 0];
      p.lShoulder = [-1.45 - press * 1.5, 0, 0.58 - press * 0.34];
      p.rShoulder = [-1.45 - press * 1.5, 0, -0.58 + press * 0.34];
      p.lClavicle = [0, 0, press * 0.18];
      p.rClavicle = [0, 0, -press * 0.18];
      p.lElbow = [-1.35 * (1 - press), 0, 0];
      p.rElbow = [-1.35 * (1 - press), 0, 0];
      p.effort = clamp01(0.25 + press * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'lateral_raise': {
      const raise = rs;
      p.hipPos = [0, 0.94, 0];
      p.torsoRot = [0.06, 0, 0];
      p.lShoulder = [-0.22 * raise, 0, 0.14 + raise * 1.38];
      p.rShoulder = [-0.22 * raise, 0, -0.14 - raise * 1.38];
      p.lClavicle = [0, 0, raise * 0.08];
      p.rClavicle = [0, 0, -raise * 0.08];
      p.lElbow = [-0.26, 0, 0];
      p.rElbow = [-0.26, 0, 0];
      p.effort = clamp01(0.2 + raise * 0.8);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'cable_face_pull': {
      const pull = rs;
      p.hipPos = [0, 0.93, 0.1];
      p.pelvisRot = [0, Math.PI, 0];
      p.torsoRot = [-0.04 - pull * 0.05, 0, 0];
      p.lHip = [-0.2, 0, 0.06];
      p.rHip = [0.22, 0, -0.06];
      p.lKnee = [0.22, 0, 0];
      p.rKnee = [0.18, 0, 0];
      p.lShoulder = [-1.54 - pull * 0.28, pull * 0.22, 0.08 + pull * 1.36];
      p.rShoulder = [-1.54 - pull * 0.28, -pull * 0.22, -0.08 - pull * 1.36];
      p.lElbow = [-0.12 - pull * 1.48, 0, 0];
      p.rElbow = [-0.12 - pull * 1.48, 0, 0];
      p.lForeArmTwist = -0.25 + pull * 0.15;
      p.rForeArmTwist = 0.25 - pull * 0.15;
      p.effort = clamp01(0.22 + pull * 0.78);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'tricep_dips': {
      const d = rs;
      // Hands planted cleanly on bench front edge (z≈-0.36, y≈0.46), legs extended forward with heels grounded
      p.hipPos = [0, 0.44 - d * 0.15, -0.02];
      p.torsoRot = [0.1, 0, 0];
      p.lHip = [-1.22 - d * 0.16, 0, 0.06];
      p.rHip = [-1.22 - d * 0.16, 0, -0.06];
      p.lKnee = [0.3 + d * 0.16, 0, 0];
      p.rKnee = [0.3 + d * 0.16, 0, 0];
      p.lAnkle = [-0.2, 0, 0];
      p.rAnkle = [-0.2, 0, 0];
      p.lShoulder = [0.64 + d * 0.42, 0, 0.16];
      p.rShoulder = [0.64 + d * 0.42, 0, -0.16];
      p.lElbow = [-0.22 - d * 1.28, 0, 0];
      p.rElbow = [-0.22 - d * 1.28, 0, 0];
      p.effort = clamp01(0.28 + d * 0.72);
      Object.assign(p, derivePhaseMeta(phase, false, false));
      return p;
    }

    case 'cable_pushdown': {
      const push = rs;
      p.hipPos = [0, 0.94, 0.02];
      p.pelvisRot = [0, Math.PI, 0];
      p.torsoRot = [0.18, 0, 0];
      p.lHip = [-0.18, 0, 0.05];
      p.rHip = [0.18, 0, -0.05];
      p.lKnee = [0.18, 0, 0];
      p.rKnee = [0.16, 0, 0];
      p.lShoulder = [-0.12, 0, 0.08];
      p.rShoulder = [-0.12, 0, -0.08];
      p.lElbow = [-1.92 + push * 1.78, 0, 0];
      p.rElbow = [-1.92 + push * 1.78, 0, 0];
      p.lForeArmTwist = -1.45;
      p.rForeArmTwist = 1.45;
      p.effort = clamp01(0.22 + push * 0.78);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'bicep_curl': {
      const curl = rs;
      // Elbows tucked cleanly at ribs, forearm curls straight forward/up toward front deltoids while supinated
      p.hipPos = [0, 0.94, 0];
      p.lShoulder = [-0.06 - curl * 0.08, 0.12, 0.13];
      p.rShoulder = [-0.06 - curl * 0.08, -0.12, -0.13];
      p.lElbow = [-0.14 - curl * 2.04, 0, 0];
      p.rElbow = [-0.14 - curl * 2.04, 0, 0];
      p.lForeArmTwist = 0.85;
      p.rForeArmTwist = -0.85;
      p.effort = clamp01(0.22 + curl * 0.78);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'hammer_curl': {
      const curl = rs;
      p.hipPos = [0, 0.94, 0];
      p.lShoulder = [-0.06 - curl * 0.08, 0, 0.14];
      p.rShoulder = [-0.06 - curl * 0.08, 0, -0.14];
      p.lElbow = [-0.14 - curl * 2.04, 0, 0];
      p.rElbow = [-0.14 - curl * 2.04, 0, 0];
      p.effort = clamp01(0.2 + curl * 0.8);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'wrist_curl': {
      const curl = rs;
      // Seated forearm brace over knees with full-range supinated wrist curl + active grip lift
      p.hipPos = [0, 0.53, -0.1];
      p.torsoRot = [0.28, 0, 0];
      p.lHip = [-1.36, 0, 0.1];
      p.rHip = [-1.36, 0, -0.1];
      p.lKnee = [1.22, 0, 0];
      p.rKnee = [1.22, 0, 0];
      p.lAnkle = [0.14, 0, 0];
      p.rAnkle = [0.14, 0, 0];
      p.lShoulder = [-0.48, 0.08, 0.12];
      p.rShoulder = [-0.48, -0.08, -0.12];
      p.lElbow = [-1.14 - curl * 0.18, 0, 0];
      p.rElbow = [-1.14 - curl * 0.18, 0, 0];
      p.lForeArmTwist = 1.05;
      p.rForeArmTwist = -1.05;
      p.lWrist = [0.72 - curl * 1.48, 0, 0];
      p.rWrist = [0.72 - curl * 1.48, 0, 0];
      p.effort = clamp01(0.22 + curl * 0.78);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'farmers_walk': {
      const stride = rw;
      p.hipPos = [0, 0.94 + Math.abs(stride) * 0.02, 0];
      p.torsoRot = [0.05, stride * 0.06, 0];
      p.lHip = [-stride * 0.42, 0, 0.04];
      p.rHip = [stride * 0.42, 0, -0.04];
      p.lKnee = [Math.max(0, stride) * 0.48 + 0.08, 0, 0];
      p.rKnee = [Math.max(0, -stride) * 0.48 + 0.08, 0, 0];
      p.lShoulder = [0.04, 0, 0.16];
      p.rShoulder = [0.04, 0, -0.16];
      p.lElbow = [-0.06, 0, 0];
      p.rElbow = [-0.06, 0, 0];
      p.effort = 0.78;
      Object.assign(p, derivePhaseMeta(phase, true));
      return p;
    }

    case 'db_row': {
      const pull = rs;
      // Bent-over neutral-grip dumbbell row sweeping dumbbells past hips with scapular squeeze
      p.hipPos = [0, 0.85, -0.12];
      p.torsoRot = [1.02, 0, 0];
      p.headRot = [-0.42, 0, 0];
      p.lHip = [-0.9, 0, 0.06];
      p.rHip = [-0.9, 0, -0.06];
      p.lKnee = [0.46, 0, 0];
      p.rKnee = [0.46, 0, 0];
      p.lClavicle = [0, -pull * 0.14, 0];
      p.rClavicle = [0, pull * 0.14, 0];
      p.lShoulder = [-1.04 + pull * 1.44, 0, 0.18];
      p.rShoulder = [-1.04 + pull * 1.44, 0, -0.18];
      p.lElbow = [-0.1 - pull * 1.62, 0, 0];
      p.rElbow = [-0.1 - pull * 1.62, 0, 0];
      p.effort = clamp01(0.24 + pull * 0.76);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'barbell_row': {
      const pull = rs;
      // Overhand pronated bent-over barbell row toward lower chest/navel
      p.hipPos = [0, 0.86, -0.12];
      p.torsoRot = [0.96, 0, 0];
      p.headRot = [-0.4, 0, 0];
      p.lHip = [-0.88, 0, 0.06];
      p.rHip = [-0.88, 0, -0.06];
      p.lKnee = [0.44, 0, 0];
      p.rKnee = [0.44, 0, 0];
      p.lClavicle = [0, -pull * 0.12, 0];
      p.rClavicle = [0, pull * 0.12, 0];
      p.lShoulder = [-0.95 + pull * 1.38, 0, 0.16];
      p.rShoulder = [-0.95 + pull * 1.38, 0, -0.16];
      p.lElbow = [-0.14 - pull * 1.56, 0, 0];
      p.rElbow = [-0.14 - pull * 1.56, 0, 0];
      p.lForeArmTwist = -0.82;
      p.rForeArmTwist = 0.82;
      p.effort = clamp01(0.24 + pull * 0.76);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'cable_row': {
      const pull = rs;
      p.hipPos = [0, 0.36, 0.16];
      p.pelvisRot = [0, Math.PI, 0];
      p.torsoRot = [0.06 - pull * 0.12, 0, 0];
      p.lHip = [-1.48, 0, 0.07];
      p.rHip = [-1.48, 0, -0.07];
      p.lKnee = [0.24, 0, 0];
      p.rKnee = [0.24, 0, 0];
      p.lAnkle = [-0.2, 0, 0];
      p.rAnkle = [-0.2, 0, 0];
      p.lShoulder = [-1.32 + pull * 1.48, 0, 0.04];
      p.rShoulder = [-1.32 + pull * 1.48, 0, -0.04];
      p.lElbow = [-0.12 - pull * 1.55, 0, 0];
      p.rElbow = [-0.12 - pull * 1.55, 0, 0];
      p.effort = clamp01(0.24 + pull * 0.76);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'band_row': {
      const pull = rs;
      p.hipPos = [0, 0.36, 0.18];
      p.pelvisRot = [0, Math.PI, 0];
      p.torsoRot = [0.08 - pull * 0.14, 0, 0];
      p.lHip = [-1.42, 0, 0.06];
      p.rHip = [-1.42, 0, -0.06];
      p.lKnee = [0.22, 0, 0];
      p.rKnee = [0.22, 0, 0];
      p.lShoulder = [-1.32 + pull * 1.48, 0, 0.12];
      p.rShoulder = [-1.32 + pull * 1.48, 0, -0.12];
      p.lElbow = [-0.12 - pull * 1.55, 0, 0];
      p.rElbow = [-0.12 - pull * 1.55, 0, 0];
      p.effort = clamp01(0.24 + pull * 0.76);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'renegade_row': {
      const rRow = Math.max(0, rw);
      const lRow = Math.max(0, -rw);
      p.hipPos = [0, 0.42, -0.22];
      p.pelvisRot = [Math.PI / 2 - 0.28, 0, 0];
      p.headRot = [-0.32, 0, 0];
      p.lShoulder = [-1.28 + lRow * 1.48, 0, 0.18];
      p.rShoulder = [-1.28 + rRow * 1.48, 0, -0.18];
      p.lElbow = [-0.1 - lRow * 1.58, 0, 0];
      p.rElbow = [-0.1 - rRow * 1.58, 0, 0];
      p.lAnkle = [-0.55, 0, 0];
      p.rAnkle = [-0.55, 0, 0];
      p.effort = clamp01(0.45 + (rRow + lRow) * 0.55);
      p.phaseLabel = rRow > 0.65 || lRow > 0.65 ? 'Peak Contraction' : 'Concentric';
      p.breathingLabel = 'Exhale · Drive';
      return p;
    }

    case 'lat_pulldown': {
      const pull = rs;
      p.hipPos = [0, 0.5, -0.04];
      p.torsoRot = [0.04 - pull * 0.18, 0, 0];
      p.lHip = [-1.42, 0, 0.13];
      p.rHip = [-1.42, 0, -0.13];
      p.lKnee = [1.34, 0, 0];
      p.rKnee = [1.34, 0, 0];
      p.lAnkle = [0.08, 0, 0];
      p.rAnkle = [0.08, 0, 0];
      p.lShoulder = [-2.95 + pull * 1.92, 0, 0.35 + pull * 0.4];
      p.rShoulder = [-2.95 + pull * 1.92, 0, -0.35 - pull * 0.4];
      p.lClavicle = [0, 0, 0.1 - pull * 0.18];
      p.rClavicle = [0, 0, -0.1 + pull * 0.18];
      p.lElbow = [-0.1 - pull * 1.6, 0, 0];
      p.rElbow = [-0.1 - pull * 1.6, 0, 0];
      p.lForeArmTwist = -1.52;
      p.rForeArmTwist = 1.52;
      p.effort = clamp01(0.24 + pull * 0.76);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'pullup': {
      const pull = rs;
      p.hipPos = [0, 1.24 + pull * 0.38, 0];
      p.torsoRot = [-0.1 * pull, 0, 0];
      p.lKnee = [0.28 + pull * 0.25, 0, 0];
      p.rKnee = [0.28 + pull * 0.25, 0, 0];
      p.lShoulder = [-3.0 + pull * 1.72, 0, 0.28 + pull * 0.34];
      p.rShoulder = [-3.0 + pull * 1.72, 0, -0.28 - pull * 0.34];
      p.lClavicle = [0, 0, (1 - pull) * 0.14];
      p.rClavicle = [0, 0, -(1 - pull) * 0.14];
      p.lElbow = [-0.08 - pull * 1.72, 0, 0];
      p.rElbow = [-0.08 - pull * 1.72, 0, 0];
      p.effort = clamp01(0.25 + pull * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'hanging_leg_raise': {
      const lift = rs;
      p.hipPos = [0, 1.24, 0];
      p.torsoRot = [-lift * 0.2, 0, 0];
      p.lShoulder = [-3.05, 0, 0.22];
      p.rShoulder = [-3.05, 0, -0.22];
      p.lHip = [-lift * 1.7, 0, 0.03];
      p.rHip = [-lift * 1.7, 0, -0.03];
      p.lKnee = [0.12, 0, 0];
      p.rKnee = [0.12, 0, 0];
      p.effort = clamp01(0.25 + lift * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'plank_hold': {
      // Forearm plank with steady torso tension, scapular protraction pulse & rhythmic breathing cycle
      const brace = rs;
      p.hipPos = [0, 0.34 + brace * 0.045, -0.22];
      p.pelvisRot = [Math.PI / 2 - 0.27 - brace * 0.042, 0, 0];
      p.torsoRot = [-brace * 0.09, 0, 0];
      p.headRot = [-0.28, 0, 0];
      p.lShoulder = [-1.42 + brace * 0.15, 0, 0.14];
      p.rShoulder = [-1.42 + brace * 0.15, 0, -0.14];
      p.lElbow = [-1.52, 0, 0];
      p.rElbow = [-1.52, 0, 0];
      p.lAnkle = [-0.55, 0, 0];
      p.rAnkle = [-0.55, 0, 0];
      p.effort = clamp01(0.75 + brace * 0.2);
      Object.assign(p, derivePhaseMeta(phase, true));
      return p;
    }

    case 'plank_to_pushup': {
      const up = rs;
      // Smooth transition from forearm plank to high plank keeping toes & support arm grounded
      p.hipPos = [0, 0.3 + up * 0.06, -0.22];
      p.pelvisRot = [Math.PI / 2 - 0.24 - up * 0.06, 0, 0];
      p.headRot = [-0.32, 0, 0];
      p.lShoulder = [-1.44 + up * 0.16, 0, 0.16 + up * 0.06];
      p.rShoulder = [-1.44 + up * 0.16, 0, -0.16 - up * 0.06];
      p.lElbow = [-1.52 + up * 1.4, 0, 0];
      p.rElbow = [-1.52 + up * 1.4, 0, 0];
      p.lWrist = [up * 0.9, 0, 0];
      p.rWrist = [up * 0.9, 0, 0];
      p.lAnkle = [-0.55, 0, 0];
      p.rAnkle = [-0.55, 0, 0];
      p.effort = clamp01(0.45 + up * 0.55);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'dead_bug': {
      const reach = rw;
      const rExt = Math.max(0, reach);
      const lExt = Math.max(0, -reach);
      p.hipPos = [0, 0.16, 0.15];
      p.pelvisRot = [-Math.PI / 2, 0, 0];
      p.lHip = [-1.55 + lExt * 1.15, 0, 0.05];
      p.lKnee = [1.5 - lExt * 1.18, 0, 0];
      p.rHip = [-1.55 + rExt * 1.15, 0, -0.05];
      p.rKnee = [1.5 - rExt * 1.18, 0, 0];
      p.lShoulder = [-1.55 - rExt * 1.25, 0, 0.1];
      p.rShoulder = [-1.55 - lExt * 1.25, 0, -0.1];
      p.effort = clamp01(0.55 + (rExt + lExt) * 0.45);
      p.phaseLabel = rExt > 0.65 || lExt > 0.65 ? 'Peak Contraction' : 'Concentric';
      p.breathingLabel = rExt > 0.3 || lExt > 0.3 ? 'Exhale · Drive' : 'Inhale · Control';
      return p;
    }

    case 'bicycle_crunch': {
      const twist = rw;
      const lIn = Math.max(0, twist);
      const rIn = Math.max(0, -twist);
      p.hipPos = [0, 0.17, 0.1];
      p.pelvisRot = [-Math.PI / 2, 0, 0];
      p.torsoRot = [0.35, twist * 0.45, 0];
      p.lShoulder = [-1.7, 0, 0.65];
      p.rShoulder = [-1.7, 0, -0.65];
      p.lElbow = [-2.05, 0, 0];
      p.rElbow = [-2.05, 0, 0];
      p.lHip = [-1.25 - lIn * 0.65 + rIn * 0.85, 0, 0.05];
      p.lKnee = [1.35 + lIn * 0.4 - rIn * 1.1, 0, 0];
      p.rHip = [-1.25 - rIn * 0.65 + lIn * 0.85, 0, -0.05];
      p.rKnee = [1.35 + rIn * 0.4 - lIn * 1.1, 0, 0];
      p.effort = clamp01(0.5 + Math.abs(twist) * 0.5);
      p.phaseLabel = Math.abs(twist) > 0.65 ? 'Peak Contraction' : 'Concentric';
      p.breathingLabel = 'Exhale · Drive';
      return p;
    }

    case 'russian_twist': {
      const tw = rw;
      p.hipPos = [0, 0.18, 0.08];
      p.pelvisRot = [-0.55, 0, 0];
      p.torsoRot = [-0.15, tw * 0.85, 0];
      p.lHip = [-1.15, 0, 0.06];
      p.rHip = [-1.15, 0, -0.06];
      p.lKnee = [1.05, 0, 0];
      p.rKnee = [1.05, 0, 0];
      p.lShoulder = [-0.95, -0.35, 0.2];
      p.rShoulder = [-0.95, 0.35, -0.2];
      p.lElbow = [-0.7, 0, 0];
      p.rElbow = [-0.7, 0, 0];
      p.effort = clamp01(0.5 + Math.abs(tw) * 0.5);
      p.phaseLabel = Math.abs(tw) > 0.7 ? 'Peak Contraction' : 'Concentric';
      p.breathingLabel = 'Exhale · Drive';
      return p;
    }

    case 'mountain_climber': {
      const alt = rw;
      const lIn = Math.max(0, alt);
      const rIn = Math.max(0, -alt);
      p.hipPos = [0, 0.39, -0.22];
      p.pelvisRot = [Math.PI / 2 - 0.28, 0, 0];
      p.headRot = [-0.3, 0, 0];
      p.lShoulder = [-1.32, 0, 0.16];
      p.rShoulder = [-1.32, 0, -0.16];
      p.lWrist = [0.9, 0, 0];
      p.rWrist = [0.9, 0, 0];
      p.lHip = [-lIn * 1.32, 0, 0.05];
      p.lKnee = [lIn * 1.72, 0, 0];
      p.rHip = [-rIn * 1.32, 0, -0.05];
      p.rKnee = [rIn * 1.72, 0, 0];
      p.effort = clamp01(0.55 + Math.abs(alt) * 0.45);
      p.phaseLabel = 'Concentric';
      p.breathingLabel = 'Steady Nasal Breath';
      return p;
    }

    case 'high_knees': {
      const alt = rw;
      const lUp = Math.max(0, alt);
      const rUp = Math.max(0, -alt);
      p.hipPos = [0, 0.94 + Math.abs(alt) * 0.05, 0];
      p.lHip = [-lUp * 1.55, 0, 0.04];
      p.lKnee = [lUp * 1.7, 0, 0];
      p.rHip = [-rUp * 1.55, 0, -0.04];
      p.rKnee = [rUp * 1.7, 0, 0];
      p.lShoulder = [-rUp * 0.75 + lUp * 0.3, 0, 0.15];
      p.rShoulder = [-lUp * 0.75 + rUp * 0.3, 0, -0.15];
      p.lElbow = [-1.4, 0, 0];
      p.rElbow = [-1.4, 0, 0];
      p.effort = clamp01(0.5 + Math.abs(alt) * 0.5);
      p.phaseLabel = 'Concentric';
      p.breathingLabel = 'Steady Nasal Breath';
      return p;
    }

    case 'jumping_jacks': {
      const open = rs;
      const hop = rw;
      p.hipPos = [0, 0.94 + Math.abs(hop) * 0.08, 0];
      p.lShoulder = [0, 0, 0.14 + open * 2.55];
      p.rShoulder = [0, 0, -0.14 - open * 2.55];
      p.lHip = [-0.08 * open, 0, 0.04 + open * 0.42];
      p.rHip = [-0.08 * open, 0, -0.04 - open * 0.42];
      p.lKnee = [0.06 + open * 0.12, 0, 0];
      p.rKnee = [0.06 + open * 0.12, 0, 0];
      p.effort = clamp01(0.4 + open * 0.6);
      p.phaseLabel = open > 0.75 ? 'Peak Contraction' : 'Concentric';
      p.breathingLabel = open > 0.5 ? 'Inhale · Control' : 'Exhale · Drive';
      return p;
    }

    case 'burpee': {
      if (phase < 0.25) {
        const d = smoothRep(phase / 0.25) * romScale;
        p.hipPos = [0, 0.94 - d * 0.42, -d * 0.1];
        p.torsoRot = [d * 0.62, 0, 0];
        p.lHip = [-d * 1.5, 0, 0.05 + d * 0.06];
        p.rHip = [-d * 1.5, 0, -0.05 - d * 0.06];
        p.lKnee = [d * 1.66, 0, 0];
        p.rKnee = [d * 1.66, 0, 0];
        p.lShoulder = [-d * 1.1, 0, 0.14];
        p.rShoulder = [-d * 1.1, 0, -0.14];
        p.effort = 0.55;
        p.phaseLabel = 'Eccentric';
        p.breathingLabel = 'Inhale · Control';
      } else if (phase < 0.62) {
        const drop = smoothRep((phase - 0.25) / 0.37) * romScale;
        p.hipPos = [0, 0.36 - drop * 0.14, -0.22];
        p.pelvisRot = [Math.PI / 2 - 0.28 + drop * 0.18, 0, 0];
        p.headRot = [-0.32, 0, 0];
        p.lShoulder = [-1.28 + drop * 0.46, 0, 0.22 + drop * 0.35];
        p.rShoulder = [-1.28 + drop * 0.46, 0, -0.22 - drop * 0.35];
        p.lElbow = [-0.1 - drop * 1.38, 0, 0];
        p.rElbow = [-0.1 - drop * 1.38, 0, 0];
        p.lWrist = [0.9, 0, 0];
        p.rWrist = [0.9, 0, 0];
        p.lAnkle = [-0.55, 0, 0];
        p.rAnkle = [-0.55, 0, 0];
        p.effort = 0.85;
        p.phaseLabel = 'Peak Contraction';
        p.breathingLabel = 'Exhale · Drive';
      } else {
        const jump = smoothRep((phase - 0.62) / 0.38) * romScale;
        p.hipPos = [0, 0.94 + jump * 0.28, 0];
        p.lHip = [0, 0, 0.05];
        p.rHip = [0, 0, -0.05];
        p.lShoulder = [-jump * 2.85, 0, 0.14];
        p.rShoulder = [-jump * 2.85, 0, -0.14];
        p.effort = clamp01(0.45 + jump * 0.55);
        p.phaseLabel = 'Concentric';
        p.breathingLabel = 'Exhale · Drive';
      }
      return p;
    }

    case 'cat_cow': {
      const arch = rw;
      p.hipPos = [0, 0.44 - Math.max(0, -arch) * 0.06, -0.18];
      p.pelvisRot = [Math.PI / 2 + arch * 0.16, 0, 0];
      p.torsoRot = [arch * 0.28, 0, 0];
      p.headRot = [arch * 0.26, 0, 0];
      p.lHip = [-1.42 - arch * 0.12, 0, 0.06];
      p.rHip = [-1.42 - arch * 0.12, 0, -0.06];
      p.lKnee = [1.55, 0, 0];
      p.rKnee = [1.55, 0, 0];
      // Keep shoulders compensating spine pitch so hands remain planted on the mat
      p.lShoulder = [-1.52 - arch * 0.44, 0, 0.1];
      p.rShoulder = [-1.52 - arch * 0.44, 0, -0.1];
      p.lWrist = [0.85, 0, 0];
      p.rWrist = [0.85, 0, 0];
      p.effort = clamp01(0.35 + Math.abs(arch) * 0.5);
      p.phaseLabel = arch > 0 ? 'Peak Contraction' : 'Eccentric';
      p.breathingLabel = arch > 0 ? 'Exhale · Drive' : 'Inhale · Control';
      return p;
    }

    case 'childs_pose': {
      // Smooth continuous rock-back & lat-reach cycle from quadruped kneel into full child's pose
      const sink = rs;
      p.hipPos = [0, 0.42 - sink * 0.17, -0.08 - sink * 0.28];
      p.pelvisRot = [1.28 - sink * 0.16, 0, 0];
      p.torsoRot = [0.22 + sink * 0.56, 0, 0];
      p.headRot = [sink * 0.22, 0, 0];
      p.lHip = [-1.45 - sink * 0.62, 0, 0.18];
      p.rHip = [-1.45 - sink * 0.62, 0, -0.18];
      p.lKnee = [1.65 + sink * 0.72, 0, 0];
      p.rKnee = [1.65 + sink * 0.72, 0, 0];
      p.lShoulder = [-1.72 - sink * 0.96, 0, 0.12];
      p.rShoulder = [-1.72 - sink * 0.96, 0, -0.12];
      p.effort = clamp01(0.3 + sink * 0.45);
      Object.assign(p, derivePhaseMeta(phase, true));
      return p;
    }

    case 'hip_flexor_stretch': {
      const glide = rs;
      p.hipPos = [0, 0.58 - glide * 0.04, glide * 0.12];
      p.lHip = [-1.42, 0, 0.05];
      p.lKnee = [1.38, 0, 0];
      p.rHip = [0.34 + glide * 0.34, 0, -0.05];
      p.rKnee = [1.24, 0, 0];
      p.lShoulder = [-2.45 - glide * 0.18, 0, 0.14];
      p.rShoulder = [-2.45 - glide * 0.18, 0, -0.14];
      p.effort = clamp01(0.35 + glide * 0.5);
      Object.assign(p, derivePhaseMeta(phase, true));
      return p;
    }

    case 'seated_forward_fold': {
      const reach = rs;
      p.hipPos = [0, 0.16, -0.25];
      p.torsoRot = [0.32 + reach * 0.86, 0, 0];
      p.lHip = [-1.52, 0, 0.03];
      p.rHip = [-1.52, 0, -0.03];
      p.lKnee = [0.08, 0, 0];
      p.rKnee = [0.08, 0, 0];
      p.lShoulder = [-1.42 - reach * 0.36, 0, 0.08];
      p.rShoulder = [-1.42 - reach * 0.36, 0, -0.08];
      p.effort = clamp01(0.3 + reach * 0.55);
      Object.assign(p, derivePhaseMeta(phase, true));
      return p;
    }

    case 'worlds_greatest_stretch': {
      const twist = rs;
      p.hipPos = [0, 0.58, 0.05];
      p.torsoRot = [0.82 - twist * 0.22, twist * 1.1, 0];
      p.lHip = [-1.48, 0, 0.12];
      p.lKnee = [1.42, 0, 0];
      p.rHip = [0.92, 0, -0.06];
      p.rKnee = [0.16, 0, 0];
      p.lShoulder = [-1.48 - twist * 1.25, 0, 0.2 + twist * 0.9];
      p.rShoulder = [-1.42, 0, -0.15];
      p.effort = clamp01(0.35 + twist * 0.55);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'superman_hold': {
      const lift = rs;
      p.hipPos = [0, 0.16, 0];
      p.pelvisRot = [Math.PI / 2, 0, 0];
      p.torsoRot = [-0.14 - lift * 0.24, 0, 0];
      p.lHip = [0.12 + lift * 0.34, 0, 0.05];
      p.rHip = [0.12 + lift * 0.34, 0, -0.05];
      p.lShoulder = [-2.78 - lift * 0.22, 0, 0.24];
      p.rShoulder = [-2.78 - lift * 0.22, 0, -0.24];
      p.effort = clamp01(0.35 + lift * 0.65);
      Object.assign(p, derivePhaseMeta(phase, true));
      return p;
    }

    case 'band_pull_apart': {
      const open = rs;
      p.hipPos = [0, 0.94, 0];
      p.lShoulder = [-1.48 * (1 - open * 0.9), 0, 0.14 + open * 1.38];
      p.rShoulder = [-1.48 * (1 - open * 0.9), 0, -0.14 - open * 1.38];
      p.effort = clamp01(0.24 + open * 0.76);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }

    case 'leg_press': {
      const push = rs;
      p.hipPos = [0, 0.44, -0.28];
      p.pelvisRot = [-1.1, 0, 0];
      p.torsoRot = [0.22, 0, 0];
      p.lHip = [-1.52 + push * 0.76, 0, 0.12];
      p.rHip = [-1.52 + push * 0.76, 0, -0.12];
      p.lKnee = [1.56 - push * 1.36, 0, 0];
      p.rKnee = [1.56 - push * 1.36, 0, 0];
      p.lShoulder = [0.18, 0, 0.22];
      p.rShoulder = [0.18, 0, -0.22];
      p.effort = clamp01(0.25 + push * 0.75);
      Object.assign(p, derivePhaseMeta(phase, false, true));
      return p;
    }
  }
}

export function evaluateExercisePose(
  pattern: AnimationPatternKey,
  rawPhase: number,
  mistakeMode = false,
  experienceLevel: ExperienceLevel = 'advanced',
): PoseState {
  const phase = ((rawPhase % 1) + 1) % 1;
  const s = smoothRep(phase);
  const w = Math.sin(phase * Math.PI * 2);
  const p = basePose();
  p.groundFeet = !UNGROUNDED_PATTERNS.has(pattern);
  const romScale = experienceLevel === 'beginner' ? 0.82 : 1.0;
  const result = evaluateCleanPose(pattern, phase, s, w, p, romScale);
  return mistakeMode ? applyConservativeMistakeDelta(pattern, phase, result) : result;
}

const CAMERA_DIRS: Record<CameraAngleView, [number, number, number]> = {
  '3/4 Studio View': [1.68, 1.56, 2.82],
  'Side View': [3.05, 1.24, 0.06],
  'Front View': [0.05, 1.34, 3.08],
  'Rear View': [-0.08, 1.4, -3.05],
};

const OVERHEAD_TALL_PATTERNS = new Set<AnimationPatternKey>([
  'pullup',
  'lat_pulldown',
  'cable_pushdown',
  'hanging_leg_raise',
  'overhead_press',
  'seated_db_press',
  'thruster',
  'jumping_jacks',
]);

const LOW_FLOOR_PATTERNS = new Set<AnimationPatternKey>([
  'pushup_standard',
  'pushup_decline',
  'pushup_pike',
  'plank_hold',
  'plank_to_pushup',
  'dead_bug',
  'bicycle_crunch',
  'russian_twist',
  'glute_bridge',
  'band_glute_bridge',
  'mountain_climber',
  'burpee',
  'cat_cow',
  'childs_pose',
  'hip_flexor_stretch',
  'seated_forward_fold',
  'superman_hold',
  'worlds_greatest_stretch',
]);

const SEATED_BENCH_PATTERNS = new Set<AnimationPatternKey>([
  'bench_press',
  'leg_press',
  'wrist_curl',
  'calf_raise_seated',
]);

const WIDE_SPAN_PATTERNS = new Set<AnimationPatternKey>([
  'squat_barbell',
  'rdl_hinge',
  'overhead_press',
  'barbell_row',
  'bench_press',
  'jumping_jacks',
  'lateral_raise',
  'cable_fly',
  'band_pull_apart',
]);

const CAMERA_FOV_DEG = 38;
const TAN_HALF_V = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV_DEG * 0.5));

function getFramingPreset(
  view: CameraAngleView,
  pattern: AnimationPatternKey,
  aspect: number,
): { pos: [number, number, number]; target: [number, number, number] } {
  const rawDir = CAMERA_DIRS[view];
  const safeAspect = Math.max(0.45, aspect);
  const tanHalfH = TAN_HALF_V * safeAspect;

  let minY = 0.0;
  let maxY = 1.84;
  let halfSpan = WIDE_SPAN_PATTERNS.has(pattern) ? 0.92 : 0.62;
  let targetY = 0.91;
  let targetZ = 0;

  if (OVERHEAD_TALL_PATTERNS.has(pattern)) {
    const isMachineTall =
      pattern === 'pullup' ||
      pattern === 'hanging_leg_raise' ||
      pattern === 'lat_pulldown' ||
      pattern === 'cable_pushdown';
    maxY = isMachineTall ? 2.38 : 2.18;
    targetY = isMachineTall ? 1.15 : 1.02;
    halfSpan = Math.max(halfSpan, isMachineTall ? 0.94 : 0.82);
    if (pattern === 'lat_pulldown') targetZ = -0.22;
    if (pattern === 'cable_pushdown') targetZ = -0.34;
  } else if (pattern === 'cable_face_pull' || pattern === 'cable_row') {
    maxY = 2.4;
    targetY = pattern === 'cable_row' ? 1.12 : 1.14;
    halfSpan = pattern === 'cable_row' ? 1.06 : 0.94;
    targetZ = -0.32;
  } else if (LOW_FLOOR_PATTERNS.has(pattern)) {
    maxY = pattern === 'burpee' ? 1.85 : 0.95;
    targetY = pattern === 'burpee' ? 0.82 : 0.44;
    halfSpan = 0.96;
  } else if (SEATED_BENCH_PATTERNS.has(pattern)) {
    maxY = pattern === 'bench_press' ? 1.66 : 1.42;
    targetY = pattern === 'bench_press' ? 0.72 : 0.62;
    halfSpan = pattern === 'bench_press' ? 1.06 : 0.88;
    if (pattern === 'bench_press') targetZ = -0.14;
  }

  // Exact perspective projection distance fitting full vertical height AND horizontal width with margin
  const totalHeight = maxY - minY;
  const isRepairedFraming =
    pattern === 'lat_pulldown' ||
    pattern === 'cable_face_pull' ||
    pattern === 'cable_pushdown' ||
    pattern === 'cable_row' ||
    pattern === 'bench_press';
  const verticalHalf = isRepairedFraming
    ? Math.max(maxY - targetY, targetY - minY)
    : totalHeight * 0.5;
  const distV = (verticalHalf * 1.2) / TAN_HALF_V;
  const distH = (halfSpan * 1.18) / tanHalfH;
  const requiredDist = Math.max(2.55, distV, distH);

  const dirVec = new THREE.Vector3(
    rawDir[0],
    rawDir[1] - 0.88,
    rawDir[2],
  ).normalize();

  const camY = Math.max(0.42, targetY + dirVec.y * requiredDist);
  return {
    target: [0, targetY, targetZ],
    pos: [dirVec.x * requiredDist, camY, targetZ + dirVec.z * requiredDist],
  };
}

export const Exercise3DDemo: React.FC<Exercise3DDemoProps> = ({
  exercise,
  heightClass = 'aspect-[4/5] max-h-[56dvh] min-h-[300px] sm:aspect-[16/10] sm:max-h-[460px]',
  trainerGender,
  buildLevel = 'athletic',
  visualMode,
  showMuscleOverlay,
  experienceLevel = 'advanced',
  playing = true,
  onPlayingChange,
  loop = true,
  speed,
  activeView = '3/4 Studio View',
  mistakeMode = false,
  resetCameraTick = 0,
  replayTick = 0,
  scrubPhaseSignal = null,
  onPhaseUpdate,
  onModelStatusChange,
  externalVisualMode,
  externalSpeed,
  externalShowMuscleOverlay,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [modelLoading, setModelLoading] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [phaseMeta, setPhaseMeta] = useState<{
    phaseLabel: MovementPhaseLabel;
    breathingLabel: BreathingCueLabel;
    effort: number;
  }>({
    phaseLabel: 'Starting Position',
    breathingLabel: 'Inhale · Control',
    effort: 0.3,
  });

  const resolvedGender: AthleteGender = trainerGender ?? 'male';
  const resolvedVisualMode: VisualStyleMode = visualMode ?? externalVisualMode ?? 'natural';
  const resolvedOverlay: boolean = showMuscleOverlay ?? externalShowMuscleOverlay ?? true;
  const resolvedSpeed: number = speed ?? externalSpeed ?? 1;

  const onPhaseUpdateRef = useRef(onPhaseUpdate);
  const onPlayingChangeRef = useRef(onPlayingChange);
  const onModelStatusChangeRef = useRef(onModelStatusChange);

  useEffect(() => {
    onPhaseUpdateRef.current = onPhaseUpdate;
    onPlayingChangeRef.current = onPlayingChange;
    onModelStatusChangeRef.current = onModelStatusChange;
  }, [onPhaseUpdate, onPlayingChange, onModelStatusChange]);

  const stateRef = useRef({
    pattern: exercise.animationPattern,
    equip: exercise.equipmentProp,
    targetZones: new Set<MuscleZoneKey>(exercise.targetMuscleZones),
    secondaryZones: new Set<MuscleZoneKey>(exercise.secondaryMuscleZones),
    gender: resolvedGender,
    buildLevel,
    visualMode: resolvedVisualMode,
    speed: resolvedSpeed,
    playing,
    loop,
    showMuscleOverlay: resolvedOverlay,
    mistakeMode: Boolean(mistakeMode),
    experienceLevel,
    phase: 0,
    activeView,
    aspect: 1.4,
    cameraPreset: getFramingPreset(activeView, exercise.animationPattern, 1.4),
    cameraTransitionActive: false,
  });

  useEffect(() => {
    stateRef.current.pattern = exercise.animationPattern;
    stateRef.current.equip = exercise.equipmentProp;
    stateRef.current.targetZones = new Set(exercise.targetMuscleZones);
    stateRef.current.secondaryZones = new Set(exercise.secondaryMuscleZones);
    stateRef.current.phase = 0;
    const containerAspect = mountRef.current
      ? (mountRef.current.clientWidth || 560) / Math.max(1, mountRef.current.clientHeight || 400)
      : stateRef.current.aspect;
    stateRef.current.aspect = containerAspect;
    stateRef.current.cameraPreset = getFramingPreset(
      activeView,
      exercise.animationPattern,
      containerAspect,
    );
    stateRef.current.cameraTransitionActive = true;
  }, [exercise]);

  useEffect(() => {
    stateRef.current.activeView = activeView;
    stateRef.current.cameraPreset = getFramingPreset(
      activeView,
      stateRef.current.pattern,
      stateRef.current.aspect,
    );
    stateRef.current.cameraTransitionActive = true;
  }, [activeView, resetCameraTick]);

  useEffect(() => {
    stateRef.current.gender = resolvedGender;
    stateRef.current.buildLevel = buildLevel;
    stateRef.current.visualMode = resolvedVisualMode;
    stateRef.current.speed = resolvedSpeed;
    stateRef.current.playing = playing;
    stateRef.current.loop = loop;
    stateRef.current.showMuscleOverlay = resolvedOverlay;
    stateRef.current.mistakeMode = Boolean(mistakeMode);
    stateRef.current.experienceLevel = experienceLevel;
  }, [
    resolvedGender,
    buildLevel,
    resolvedVisualMode,
    resolvedSpeed,
    playing,
    loop,
    resolvedOverlay,
    mistakeMode,
    experienceLevel,
  ]);

  useEffect(() => {
    if (replayTick <= 0) return;
    stateRef.current.phase = 0;
    stateRef.current.playing = true;
    const immediate = evaluateExercisePose(
      stateRef.current.pattern,
      0,
      stateRef.current.mistakeMode,
      stateRef.current.experienceLevel,
    );
    setPhaseMeta({
      phaseLabel: immediate.phaseLabel,
      breathingLabel: immediate.breathingLabel,
      effort: immediate.effort,
    });
    onPhaseUpdateRef.current?.({
      phase01: 0,
      phaseLabel: immediate.phaseLabel,
      breathingLabel: immediate.breathingLabel,
      effort: immediate.effort,
    });
  }, [replayTick]);

  useEffect(() => {
    if (!scrubPhaseSignal) return;
    const clamped = clamp01(scrubPhaseSignal.phase01);
    stateRef.current.phase = clamped;
    const immediate = evaluateExercisePose(
      stateRef.current.pattern,
      clamped,
      stateRef.current.mistakeMode,
      stateRef.current.experienceLevel,
    );
    setPhaseMeta({
      phaseLabel: immediate.phaseLabel,
      breathingLabel: immediate.breathingLabel,
      effort: immediate.effort,
    });
    onPhaseUpdateRef.current?.({
      phase01: clamped,
      phaseLabel: immediate.phaseLabel,
      breathingLabel: immediate.breathingLabel,
      effort: immediate.effort,
    });
  }, [scrubPhaseSignal]);

  const primaryLabels = useMemo(
    () => exercise.targetMuscleZones.map(z => MUSCLE_ZONE_LABELS[z]).join(' · '),
    [exercise.targetMuscleZones],
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 400;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      const errMsg = 'Interactive 3D canvas unavailable on this device.';
      setWebglError(errMsg);
      onModelStatusChangeRef.current?.({ loading: false, error: errMsg });
      return;
    }

    const glCtx = renderer.getContext();
    const debugRendererInfo = glCtx.getExtension('WEBGL_debug_renderer_info');
    const rendererName = debugRendererInfo
      ? String(glCtx.getParameter(debugRendererInfo.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(rendererName);
    const profile = detectRenderProfile(renderer, isSoftwareGl);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.maxDpr));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context paused by device memory manager. Tap Replay or switch tabs to restore.');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const textures = createProceduralStudioTextures(renderer, profile.texSize);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09090b);
    scene.fog = new THREE.FogExp2(0x09090b, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const initialAspect = width / Math.max(1, height);
    stateRef.current.aspect = initialAspect;
    stateRef.current.cameraPreset = getFramingPreset(
      stateRef.current.activeView,
      stateRef.current.pattern,
      initialAspect,
    );

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, initialAspect, 0.1, 45);
    const initPreset = stateRef.current.cameraPreset;
    camera.position.set(...initPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(...initPreset.target);
    controls.minDistance = 1.5;
    controls.maxDistance = 7.5;
    controls.maxPolarAngle = Math.PI * 0.49;

    let isUserDraggingCam = false;
    let swayWeight = 1;
    const prevSwayOffset = new THREE.Vector3();

    const onControlStart = () => {
      stateRef.current.cameraTransitionActive = false;
      isUserDraggingCam = true;
      swayWeight = 0;
      camera.position.sub(prevSwayOffset);
      prevSwayOffset.set(0, 0, 0);
    };
    const onControlEnd = () => {
      isUserDraggingCam = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // 3-Point Studio Lighting Rig + Restrained Dark-Floor Hemisphere Bounce
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0b0e14, 0.46);
    scene.add(hemi);

    // 1. Warm Front-Top Directional Key Light: cleanly illuminates face, torso & athletic form with soft shadows
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.75);
    keyLight.position.set(1.85, 4.1, 3.65);
    keyLight.target.position.set(0, 0.95, 0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(profile.shadowSize, profile.shadowSize);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.6;
    keyLight.shadow.camera.bottom = -0.8;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 4.0;
    scene.add(keyLight, keyLight.target);

    // 2. Soft Cool Side Fill Light: lifts shadow-side muscle contour and gym attire depth
    const fillLight = new THREE.DirectionalLight(0xa5cbff, 1.32);
    fillLight.position.set(-3.6, 1.95, 1.15);
    fillLight.target.position.set(0, 0.92, 0);
    scene.add(fillLight, fillLight.target);

    // 3. Bright Rear Rim Light Behind Trainer: crisp edge separation against dark studio background
    const rimLight = new THREE.DirectionalLight(0xe0f7ff, 2.85);
    rimLight.position.set(-0.65, 2.85, -3.55);
    rimLight.target.position.set(0, 0.98, 0);
    scene.add(rimLight, rimLight.target);

    // Dark Matte Charcoal Circular Studio Platform + Subtle Glowing Emerald Accent Rings
    const floorGeo = new THREE.CylinderGeometry(2.6, 2.65, 0.08, profile.latheSegs * 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1a1c22,
      map: textures.floorAlbedoMap,
      roughnessMap: textures.floorRoughnessMap,
      roughness: 0.84,
      metalness: 0.12,
      envMapIntensity: 0.72,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    scene.add(floor);

    const innerRingGeo = new THREE.TorusGeometry(1.52, 0.01, 12, 72);
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
      roughness: 0.34,
      metalness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const innerEmeraldRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerEmeraldRing.rotation.x = Math.PI / 2;
    innerEmeraldRing.position.y = 0.01;
    scene.add(innerEmeraldRing);

    const emeraldRingGeo = new THREE.TorusGeometry(2.38, 0.011, 10, 72);
    const emeraldRingMat = new THREE.MeshStandardMaterial({
      color: 0x059669,
      emissive: 0x10b981,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.2,
    });
    const emeraldRing = new THREE.Mesh(emeraldRingGeo, emeraldRingMat);
    emeraldRing.rotation.x = Math.PI / 2;
    emeraldRing.position.y = 0.012;
    scene.add(emeraldRing);

    // Matte Dark Architectural Portal Arch
    const portalArchGeo = new THREE.TorusGeometry(1.95, 0.045, 16, 60, Math.PI);
    const portalArchMat = new THREE.MeshStandardMaterial({
      color: 0x121216,
      metalness: 0.45,
      roughness: 0.5,
    });
    const portalArch = new THREE.Mesh(portalArchGeo, portalArchMat);
    portalArch.position.set(0, 0.0, -2.15);
    scene.add(portalArch);

    const portalGlowGeo = new THREE.TorusGeometry(1.88, 0.011, 10, 60, Math.PI);
    const portalGlowMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.45,
      roughness: 0.32,
    });
    const portalGlow = new THREE.Mesh(portalGlowGeo, portalGlowMat);
    portalGlow.position.set(0, 0.0, -2.14);
    scene.add(portalGlow);

    // Grounding Radial Contact Shadow
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    let contactTex: THREE.CanvasTexture | null = null;
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
      grad.addColorStop(0, 'rgba(0,0,0,0.72)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.3)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
      contactTex = new THREE.CanvasTexture(shadowCanvas);
      contactTex.colorSpace = THREE.SRGBColorSpace;
    }
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.008;
    scene.add(contactPlane);

    // Soft Dedicated Foot Contact Shadows Beneath Left & Right Shoes
    const footShadowGeo = new THREE.PlaneGeometry(0.46, 0.56);
    const footShadowMatL = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const footShadowMatR = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    const contactFootL = new THREE.Mesh(footShadowGeo, footShadowMatL);
    contactFootL.rotation.x = -Math.PI / 2;
    contactFootL.position.set(0.12, 0.009, 0);
    contactFootL.visible = false;
    const contactFootR = new THREE.Mesh(footShadowGeo, footShadowMatR);
    contactFootR.rotation.x = -Math.PI / 2;
    contactFootR.position.set(-0.12, 0.009, 0);
    contactFootR.visible = false;
    scene.add(contactFootL, contactFootR);

    // Rigged GLB Athletic Human Trainer Cache (male + female)
    const rigs: Partial<Record<AthleteGender, RiggedHumanTrainer>> = {};
    const rigPromises: Partial<Record<AthleteGender, Promise<RiggedHumanTrainer | null>>> = {};

    const ensureRig = (g: AthleteGender, backgroundPreload = false) => {
      if (rigs[g] || rigPromises[g]) return;
      if (!backgroundPreload && stateRef.current.gender === g) {
        setModelLoading(true);
        onModelStatusChangeRef.current?.({ loading: true, error: null });
      }
      const modelUrl = g === 'male' ? MALE_MODEL_URL : FEMALE_MODEL_URL;
      rigPromises[g] = loadRiggedHumanTrainer(g, !isSoftwareGl, modelUrl, DRACO_DECODER_URL)
        .then(rig => {
          if (disposed) {
            rig.dispose();
            return null;
          }
          rigs[g] = rig;
          rig.root.visible = stateRef.current.gender === g;
          scene.add(rig.root);
          if (stateRef.current.gender === g) {
            setModelLoading(false);
            onModelStatusChangeRef.current?.({ loading: false, error: null });
          }
          const otherGender: AthleteGender = g === 'male' ? 'female' : 'male';
          if (!backgroundPreload && !rigs[otherGender] && !rigPromises[otherGender]) {
            ensureRig(otherGender, true);
          }
          return rig;
        })
        .catch(() => {
          if (!disposed && !backgroundPreload) {
            const errMsg = '3D athletic trainer model could not be loaded.';
            setWebglError(errMsg);
            setModelLoading(false);
            onModelStatusChangeRef.current?.({ loading: false, error: errMsg });
          }
          return null;
        });
    };

    ensureRig(stateRef.current.gender);

    const addShadowMesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = !isSoftwareGl;
      return m;
    };

    // Multi-Part Luxury Gym Studio Equipment Props
    const propsGroup = new THREE.Group();
    scene.add(propsGroup);

    const metalChrome = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.steelKnurlMap,
      metalness: 0.88,
      roughness: 0.24,
    });
    const smoothSteel = new THREE.MeshStandardMaterial({
      color: 0xd0d8e6,
      metalness: 0.9,
      roughness: 0.2,
    });
    const matteIron = new THREE.MeshStandardMaterial({
      color: 0x161a22,
      metalness: 0.35,
      roughness: 0.56,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.leatherGrainMap,
      roughness: 0.46,
      metalness: 0.08,
    });
    const plateAccentMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      metalness: 0.5,
      roughness: 0.3,
    });

    // Olympic Barbell
    const barbellGroup = new THREE.Group();
    const barShaft = addShadowMesh(
      new THREE.CylinderGeometry(0.017, 0.017, 1.72, 16),
      metalChrome,
    );
    barShaft.rotation.z = Math.PI / 2;
    const plateGeo = createOlympicPlateGeometry(profile.latheSegs);
    const plateL = addShadowMesh(plateGeo, matteIron);
    plateL.rotation.z = Math.PI / 2;
    plateL.position.x = 0.7;
    const plateR = plateL.clone();
    plateR.position.x = -0.7;
    const innerPlateL = addShadowMesh(plateGeo, matteIron);
    innerPlateL.scale.set(0.78, 0.7, 0.78);
    innerPlateL.rotation.z = Math.PI / 2;
    innerPlateL.position.x = 0.65;
    const innerPlateR = innerPlateL.clone();
    innerPlateR.position.x = -0.65;
    const collarL = addShadowMesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.022, 16),
      plateAccentMat,
    );
    collarL.rotation.z = Math.PI / 2;
    collarL.position.x = 0.74;
    const collarR = collarL.clone();
    collarR.position.x = -0.74;
    barbellGroup.add(barShaft, plateL, plateR, innerPlateL, innerPlateR, collarL, collarR);
    propsGroup.add(barbellGroup);

    // Curved Lat Pulldown Chrome Bar Attachment + Center Swivel Carabiner
    const latBarGroup = new THREE.Group();
    const latBarCenter = addShadowMesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.54, 14),
      metalChrome,
    );
    latBarCenter.rotation.z = Math.PI / 2;
    const latGripL = addShadowMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 12), matteIron);
    latGripL.rotation.z = Math.PI / 2 + 0.26;
    latGripL.position.set(0.355, -0.025, 0);
    const latGripR = addShadowMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 12), matteIron);
    latGripR.rotation.z = Math.PI / 2 - 0.26;
    latGripR.position.set(-0.355, -0.025, 0);
    const latClevis = addShadowMesh(new THREE.TorusGeometry(0.02, 0.005, 8, 18), smoothSteel);
    latClevis.position.set(0, 0.022, 0);
    const latSwivel = addShadowMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), plateAccentMat);
    latSwivel.position.set(0, 0.042, 0);
    latBarGroup.add(latBarCenter, latGripL, latGripR, latClevis, latSwivel);
    propsGroup.add(latBarGroup);

    // Chamfered Hex Dumbbells
    const makeDumbbell = () => {
      const g = new THREE.Group();
      const handle = addShadowMesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.145, 12),
        metalChrome,
      );
      handle.rotation.z = Math.PI / 2;
      const wGeo = new THREE.CylinderGeometry(0.056, 0.058, 0.044, 6);
      const w1 = addShadowMesh(wGeo, matteIron);
      w1.rotation.z = Math.PI / 2;
      w1.position.x = 0.075;
      const ring1 = addShadowMesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.046, 12),
        plateAccentMat,
      );
      ring1.rotation.z = Math.PI / 2;
      ring1.position.x = 0.075;
      const w2 = w1.clone();
      w2.position.x = -0.075;
      const ring2 = ring1.clone();
      ring2.position.x = -0.075;
      g.add(handle, w1, ring1, w2, ring2);
      return g;
    };
    const dbL = makeDumbbell();
    const dbR = makeDumbbell();
    propsGroup.add(dbL, dbR);

    // Sculpted Cast-Iron Kettlebell
    const kbGroup = new THREE.Group();
    const kbBell = addShadowMesh(
      createKettlebellBodyGeometry(profile.latheSegs),
      matteIron,
    );
    const kbHandle = addShadowMesh(
      new THREE.TorusGeometry(0.072, 0.015, 10, 22, Math.PI),
      matteIron,
    );
    kbHandle.position.y = 0.088;
    const kbRing = addShadowMesh(
      new THREE.TorusGeometry(0.056, 0.005, 8, 20),
      plateAccentMat,
    );
    kbRing.rotation.x = Math.PI / 2;
    kbRing.position.y = 0.075;
    kbGroup.add(kbBell, kbHandle, kbRing);
    propsGroup.add(kbGroup);

    // Luxury Stitched Leather Bench + Steel Frame
    const benchGroup = new THREE.Group();
    const benchPad = addShadowMesh(new THREE.BoxGeometry(0.36, 0.085, 1.18), leatherMat);
    benchPad.position.y = 0.42;
    const benchBeam = addShadowMesh(new THREE.BoxGeometry(0.08, 0.06, 0.94), matteIron);
    benchBeam.position.y = 0.35;
    const benchLeg1 = addShadowMesh(new THREE.BoxGeometry(0.28, 0.36, 0.05), smoothSteel);
    benchLeg1.position.set(0, 0.18, 0.44);
    const benchLeg2 = benchLeg1.clone();
    benchLeg2.position.z = -0.44;
    benchGroup.add(benchPad, benchBeam, benchLeg1, benchLeg2);
    propsGroup.add(benchGroup);

    // Dedicated Plyo Step Box (for Step-Ups)
    const stepBoxGroup = new THREE.Group();
    const stepBody = addShadowMesh(new THREE.BoxGeometry(0.56, 0.35, 0.46), matteIron);
    stepBody.position.y = 0.175;
    const stepTop = addShadowMesh(new THREE.BoxGeometry(0.58, 0.025, 0.48), leatherMat);
    stepTop.position.y = 0.36;
    const stepTrim = addShadowMesh(new THREE.BoxGeometry(0.585, 0.012, 0.485), plateAccentMat);
    stepTrim.position.y = 0.34;
    stepBoxGroup.add(stepBody, stepTop, stepTrim);
    stepBoxGroup.position.set(0, 0, 0.32);
    propsGroup.add(stepBoxGroup);

    // Dedicated 45° Angled Leg Press Machine Assembly
    const legPressGroup = new THREE.Group();
    const lpBackPad = addShadowMesh(new THREE.BoxGeometry(0.46, 0.08, 0.96), leatherMat);
    lpBackPad.position.set(0, 0.42, -0.34);
    lpBackPad.rotation.x = 0.48;
    const lpSeatPad = addShadowMesh(new THREE.BoxGeometry(0.42, 0.08, 0.44), leatherMat);
    lpSeatPad.position.set(0, 0.24, 0.1);
    const lpBaseFrame = addShadowMesh(new THREE.BoxGeometry(0.54, 0.06, 1.45), matteIron);
    lpBaseFrame.position.set(0, 0.03, 0.25);
    const lpRailL = addShadowMesh(new THREE.CylinderGeometry(0.022, 0.022, 1.38, 12), smoothSteel);
    lpRailL.position.set(0.28, 0.65, 0.55);
    lpRailL.rotation.x = Math.PI / 4;
    const lpRailR = lpRailL.clone();
    lpRailR.position.x = -0.28;
    const lpSled = new THREE.Group();
    const lpFootplate = addShadowMesh(new THREE.BoxGeometry(0.58, 0.38, 0.05), leatherMat);
    const lpSledBar = addShadowMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.88, 12), metalChrome);
    lpSledBar.rotation.z = Math.PI / 2;
    lpSledBar.position.set(0, 0.14, 0.1);
    const lpSledPlateL = addShadowMesh(plateGeo, matteIron);
    lpSledPlateL.scale.setScalar(0.85);
    lpSledPlateL.rotation.z = Math.PI / 2;
    lpSledPlateL.position.set(0.38, 0.14, 0.1);
    const lpSledPlateR = lpSledPlateL.clone();
    lpSledPlateR.position.x = -0.38;
    lpSled.add(lpFootplate, lpSledBar, lpSledPlateL, lpSledPlateR);
    legPressGroup.add(lpBackPad, lpSeatPad, lpBaseFrame, lpRailL, lpRailR, lpSled);
    propsGroup.add(legPressGroup);

    // Pull-up Rig (height adjusts smoothly to match trainer grip)
    const pullupRig = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.028, 0.028, 2.42, 12);
    const postL = addShadowMesh(postGeo, matteIron);
    postL.position.set(0.62, 1.21, 0);
    const postR = postL.clone();
    postR.position.x = -0.62;
    const topBar = addShadowMesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1.32, 14),
      metalChrome,
    );
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 2.33, 0.03);
    pullupRig.add(postL, postR, topBar);
    propsGroup.add(pullupRig);

    // Bench Press Rack Uprights + J-Hooks (behind lifter's shoulders)
    const benchRackGroup = new THREE.Group();
    const rackPostGeo = new THREE.BoxGeometry(0.055, 1.12, 0.055);
    const rackPostL = addShadowMesh(rackPostGeo, matteIron);
    rackPostL.position.set(0.56, 0.56, 0);
    const rackPostR = addShadowMesh(rackPostGeo, matteIron);
    rackPostR.position.set(-0.56, 0.56, 0);
    const rackBaseL = addShadowMesh(new THREE.BoxGeometry(0.08, 0.04, 0.38), matteIron);
    rackBaseL.position.set(0.56, 0.02, 0.06);
    const rackBaseR = rackBaseL.clone();
    rackBaseR.position.x = -0.56;
    const rackCrossFloor = addShadowMesh(new THREE.BoxGeometry(1.18, 0.04, 0.06), matteIron);
    rackCrossFloor.position.set(0, 0.02, -0.06);
    const jHookMat = plateAccentMat;
    const jHookL = addShadowMesh(new THREE.BoxGeometry(0.045, 0.055, 0.085), jHookMat);
    jHookL.position.set(0.56, 0.92, 0.045);
    const jHookR = jHookL.clone();
    jHookR.position.x = -0.56;
    benchRackGroup.add(rackPostL, rackPostR, rackBaseL, rackBaseR, rackCrossFloor, jHookL, jHookR);
    propsGroup.add(benchRackGroup);

    // Reusable Cable Tower Helper (twin uprights, chrome guide rods, moving weight stack, top pulley)
    const pulleyWheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.024, 16);
    const guideRodGeo = new THREE.CylinderGeometry(0.011, 0.011, 2.12, 10);
    const plateGeoStack = new THREE.BoxGeometry(0.3, 0.036, 0.17);
    const makeTowerBase = (towerZ: number) => {
      const grp = new THREE.Group();
      const baseBeam = addShadowMesh(new THREE.BoxGeometry(0.68, 0.045, 0.34), matteIron);
      baseBeam.position.set(0, 0.0225, towerZ);
      const colL = addShadowMesh(new THREE.BoxGeometry(0.075, 2.24, 0.095), matteIron);
      colL.position.set(0.28, 1.12, towerZ);
      const colR = addShadowMesh(new THREE.BoxGeometry(0.075, 2.24, 0.095), matteIron);
      colR.position.set(-0.28, 1.12, towerZ);
      const topCap = addShadowMesh(new THREE.BoxGeometry(0.66, 0.075, 0.12), matteIron);
      topCap.position.set(0, 2.24, towerZ);
      const rodL = addShadowMesh(guideRodGeo, smoothSteel);
      rodL.position.set(0.11, 1.09, towerZ);
      const rodR = addShadowMesh(guideRodGeo, smoothSteel);
      rodR.position.set(-0.11, 1.09, towerZ);
      const stack = new THREE.Group();
      for (let i = 0; i < 10; i++) {
        const pMesh = addShadowMesh(
          plateGeoStack,
          i === 9 ? plateAccentMat : matteIron,
        );
        pMesh.position.y = 0.14 + i * 0.044;
        stack.add(pMesh);
      }
      const selectorShaft = addShadowMesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.46, 10),
        smoothSteel,
      );
      selectorShaft.position.y = 0.34;
      stack.add(selectorShaft);
      stack.position.set(0, 0, towerZ);
      grp.add(baseBeam, colL, colR, topCap, rodL, rodR, stack);
      return { grp, stack };
    };

    // 1. Dedicated Lat Pulldown Machine (Tower + Boom + Front/Rear Pulleys + Seat + Thigh Hold-Down Rollers)
    const { grp: latPulldownGroup, stack: latStackGroup } = makeTowerBase(-0.86);
    const latBoom = addShadowMesh(new THREE.BoxGeometry(0.085, 0.085, 1.08), matteIron);
    latBoom.position.set(0, 2.24, -0.34);
    const latFloorSpine = addShadowMesh(new THREE.BoxGeometry(0.09, 0.05, 1.18), matteIron);
    latFloorSpine.position.set(0, 0.025, -0.3);
    const latPulleyFront = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    latPulleyFront.rotation.z = Math.PI / 2;
    latPulleyFront.position.set(0, 2.16, 0.15);
    const latPulleyRear = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    latPulleyRear.rotation.z = Math.PI / 2;
    latPulleyRear.position.set(0, 2.16, -0.8);
    const latSeatPedestal = addShadowMesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), smoothSteel);
    latSeatPedestal.position.set(0, 0.23, -0.04);
    const latSeatPad = addShadowMesh(new THREE.BoxGeometry(0.34, 0.075, 0.4), leatherMat);
    latSeatPad.position.set(0, 0.44, -0.04);
    const latKneePost = addShadowMesh(new THREE.BoxGeometry(0.065, 0.62, 0.065), smoothSteel);
    latKneePost.position.set(0, 0.31, 0.24);
    const latThighPadBar = new THREE.Group();
    const latRollerCross = addShadowMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 12), smoothSteel);
    latRollerCross.rotation.z = Math.PI / 2;
    const latRollerL = addShadowMesh(new THREE.CylinderGeometry(0.052, 0.052, 0.17, 14), leatherMat);
    latRollerL.rotation.z = Math.PI / 2;
    latRollerL.position.x = 0.14;
    const latRollerR = latRollerL.clone();
    latRollerR.position.x = -0.14;
    latThighPadBar.add(latRollerCross, latRollerL, latRollerR);
    latThighPadBar.position.set(0, 0.6, 0.24);
    latPulldownGroup.add(
      latBoom,
      latFloorSpine,
      latPulleyFront,
      latPulleyRear,
      latSeatPedestal,
      latSeatPad,
      latKneePost,
      latThighPadBar,
    );
    propsGroup.add(latPulldownGroup);

    const cableLineMat = new THREE.LineBasicMaterial({ color: 0xc8d2e3 });
    const latCableGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const latCableLine = new THREE.Line(latCableGeo, cableLineMat);
    latCableLine.frustumCulled = false;
    propsGroup.add(latCableLine);

    // 2. Dedicated Face Pull Station + Adjustable Pulley + Braided Rope Attachment
    const { grp: facePullGroup, stack: fpStackGroup } = makeTowerBase(-0.96);
    const fpSlideRail = addShadowMesh(new THREE.CylinderGeometry(0.018, 0.018, 1.98, 12), smoothSteel);
    fpSlideRail.position.set(0, 1.12, -0.84);
    const fpPulleyCarriage = new THREE.Group();
    const fpCarriageBox = addShadowMesh(new THREE.BoxGeometry(0.08, 0.11, 0.08), matteIron);
    const fpPulleyWheel = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    fpPulleyWheel.rotation.z = Math.PI / 2;
    fpPulleyWheel.position.z = 0.03;
    fpPulleyCarriage.add(fpCarriageBox, fpPulleyWheel);
    fpPulleyCarriage.position.set(0, 1.44, -0.84);
    const fpTopPulley = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    fpTopPulley.rotation.z = Math.PI / 2;
    fpTopPulley.position.set(0, 2.16, -0.86);
    facePullGroup.add(fpSlideRail, fpPulleyCarriage, fpTopPulley);
    propsGroup.add(facePullGroup);

    const fpRopeMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.86, metalness: 0.05 });
    const facePullRopeGroup = new THREE.Group();
    const fpRopeHub = addShadowMesh(new THREE.SphereGeometry(0.022, 12, 12), smoothSteel);
    const fpRopeLegGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 12);
    const fpRopeLegL = addShadowMesh(fpRopeLegGeo, fpRopeMat);
    const fpRopeLegR = addShadowMesh(fpRopeLegGeo, fpRopeMat);
    const fpStopGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.038, 14);
    const fpStopL = addShadowMesh(fpStopGeo, matteIron);
    const fpStopR = addShadowMesh(fpStopGeo, matteIron);
    facePullRopeGroup.add(fpRopeHub, fpRopeLegL, fpRopeLegR, fpStopL, fpStopR);
    propsGroup.add(facePullRopeGroup);

    const fpCableGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const fpCableLine = new THREE.Line(fpCableGeo, cableLineMat);
    fpCableLine.frustumCulled = false;
    propsGroup.add(fpCableLine);

    // 3. Dedicated High-Pulley Pushdown Tower + Forward Boom + Chrome Pushdown Bar
    const { grp: pushdownGroup, stack: pdStackGroup } = makeTowerBase(-0.88);
    const pdBoom = addShadowMesh(new THREE.BoxGeometry(0.085, 0.085, 0.62), matteIron);
    pdBoom.position.set(0, 2.24, -0.61);
    const pdPulleyFront = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    pdPulleyFront.rotation.z = Math.PI / 2;
    pdPulleyFront.position.set(0, 2.16, -0.32);
    const pdPulleyRear = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    pdPulleyRear.rotation.z = Math.PI / 2;
    pdPulleyRear.position.set(0, 2.16, -0.82);
    pushdownGroup.add(pdBoom, pdPulleyFront, pdPulleyRear);
    propsGroup.add(pushdownGroup);

    const pushdownBarGroup = new THREE.Group();
    const pdBarShaft = addShadowMesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 14), metalChrome);
    pdBarShaft.rotation.z = Math.PI / 2;
    const pdGripL = addShadowMesh(new THREE.CylinderGeometry(0.017, 0.017, 0.13, 12), matteIron);
    pdGripL.rotation.z = Math.PI / 2;
    pdGripL.position.x = 0.14;
    const pdGripR = pdGripL.clone();
    pdGripR.position.x = -0.14;
    const pdClevis = addShadowMesh(new THREE.TorusGeometry(0.018, 0.005, 8, 16), smoothSteel);
    pdClevis.position.y = 0.02;
    const pdSwivel = addShadowMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.025, 10), plateAccentMat);
    pdSwivel.position.y = 0.038;
    pushdownBarGroup.add(pdBarShaft, pdGripL, pdGripR, pdClevis, pdSwivel);
    propsGroup.add(pushdownBarGroup);

    const pdCableGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const pdCableLine = new THREE.Line(pdCableGeo, cableLineMat);
    pdCableLine.frustumCulled = false;
    propsGroup.add(pdCableLine);

    // 4. Dedicated Seated Cable Row Machine (Bench + Floor Frame + Angled Footplate + Low Pulley + V-Handle)
    const { grp: seatedRowGroup, stack: rowStackGroup } = makeTowerBase(-0.96);
    const rowFrameSpine = addShadowMesh(new THREE.BoxGeometry(0.1, 0.055, 1.48), matteIron);
    rowFrameSpine.position.set(0, 0.0275, -0.22);
    const rowSeatPedestal = addShadowMesh(new THREE.BoxGeometry(0.09, 0.34, 0.09), smoothSteel);
    rowSeatPedestal.position.set(0, 0.17, 0.18);
    const rowSeatRearLeg = addShadowMesh(new THREE.BoxGeometry(0.28, 0.32, 0.05), matteIron);
    rowSeatRearLeg.position.set(0, 0.16, 0.44);
    const rowSeatPad = addShadowMesh(new THREE.BoxGeometry(0.34, 0.075, 0.48), leatherMat);
    rowSeatPad.position.set(0, 0.32, 0.24);
    const rowFootplateGroup = new THREE.Group();
    const rowFootPlate = addShadowMesh(new THREE.BoxGeometry(0.48, 0.38, 0.035), leatherMat);
    const rowFootTrim = addShadowMesh(new THREE.BoxGeometry(0.49, 0.022, 0.042), plateAccentMat);
    rowFootTrim.position.y = 0.17;
    const rowFootStrut = addShadowMesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), matteIron);
    rowFootStrut.position.set(0, -0.14, -0.04);
    rowFootplateGroup.add(rowFootPlate, rowFootTrim, rowFootStrut);
    rowFootplateGroup.position.set(0, 0.22, -0.7);
    rowFootplateGroup.rotation.x = -0.38;
    const rowPulleyLow = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    rowPulleyLow.rotation.z = Math.PI / 2;
    rowPulleyLow.position.set(0, 0.48, -0.84);
    const rowPulleyTop = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    rowPulleyTop.rotation.z = Math.PI / 2;
    rowPulleyTop.position.set(0, 2.16, -0.88);
    seatedRowGroup.add(
      rowFrameSpine,
      rowSeatPedestal,
      rowSeatRearLeg,
      rowSeatPad,
      rowFootplateGroup,
      rowPulleyLow,
      rowPulleyTop,
    );
    propsGroup.add(seatedRowGroup);

    const vRowHandleGroup = new THREE.Group();
    const vGripL = addShadowMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 12), matteIron);
    vGripL.position.set(-0.09, 0, 0.02);
    const vGripR = addShadowMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 12), matteIron);
    vGripR.position.set(0.09, 0, 0.02);
    const vArmL = addShadowMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.13, 10), metalChrome);
    vArmL.rotation.x = Math.PI / 2;
    vArmL.rotation.z = -0.68;
    vArmL.position.set(-0.045, 0.02, -0.03);
    const vArmR = addShadowMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.13, 10), metalChrome);
    vArmR.rotation.x = Math.PI / 2;
    vArmR.rotation.z = 0.68;
    vArmR.position.set(0.045, 0.02, -0.03);
    const vNoseEye = addShadowMesh(new THREE.SphereGeometry(0.018, 10, 10), plateAccentMat);
    vNoseEye.position.set(0, 0.02, -0.085);
    vRowHandleGroup.add(vGripL, vGripR, vArmL, vArmR, vNoseEye);
    propsGroup.add(vRowHandleGroup);

    const rowCableGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const rowCableLine = new THREE.Line(rowCableGeo, cableLineMat);
    rowCableLine.frustumCulled = false;
    propsGroup.add(rowCableLine);

    // Cable Station (preserved for dual-pulley Cable Chest Fly)
    const cableRig = new THREE.Group();
    const towerGeo = new THREE.BoxGeometry(0.11, 2.22, 0.14);
    const cableColL = addShadowMesh(towerGeo, matteIron);
    cableColL.position.set(0.86, 1.11, -1.05);
    const cableColR = addShadowMesh(towerGeo, matteIron);
    cableColR.position.set(-0.86, 1.11, -1.05);
    const cableCrossbar = addShadowMesh(
      new THREE.BoxGeometry(1.82, 0.08, 0.12),
      matteIron,
    );
    cableCrossbar.position.set(0, 2.2, -1.05);
    const cableCenterStack = addShadowMesh(
      new THREE.BoxGeometry(0.24, 1.75, 0.18),
      smoothSteel,
    );
    cableCenterStack.position.set(0, 0.9, -1.12);
    const pulleyL = addShadowMesh(pulleyWheelGeo, plateAccentMat);
    pulleyL.rotation.z = Math.PI / 2;
    pulleyL.position.set(0.84, 1.4, -0.97);
    const pulleyR = pulleyL.clone();
    pulleyR.position.x = -0.84;
    cableRig.add(cableColL, cableColR, cableCrossbar, cableCenterStack, pulleyL, pulleyR);
    propsGroup.add(cableRig);

    const cableGeoL = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const cableGeoR = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const cableLineL = new THREE.Line(cableGeoL, cableLineMat);
    const cableLineR = new THREE.Line(cableGeoR, cableLineMat);
    cableLineL.frustumCulled = false;
    cableLineR.frustumCulled = false;
    propsGroup.add(cableLineL, cableLineR);

    // Resistance Band Line
    const bandMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
    const bandGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const bandLine = new THREE.Line(bandGeo, bandMat);
    bandLine.frustumCulled = false;
    propsGroup.add(bandLine);

    // Textured Exercise Mat
    const matMesh = addShadowMesh(new THREE.BoxGeometry(0.95, 0.02, 1.85), leatherMat);
    matMesh.position.y = 0.012;
    propsGroup.add(matMesh);

    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth || 560;
      const h = mountRef.current.clientHeight || 400;
      const nextAspect = w / Math.max(1, h);
      const prevAspect = stateRef.current.aspect;
      stateRef.current.aspect = nextAspect;
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (Math.abs(nextAspect - prevAspect) > 0.08) {
        stateRef.current.cameraPreset = getFramingPreset(
          stateRef.current.activeView,
          stateRef.current.pattern,
          nextAspect,
        );
        stateRef.current.cameraTransitionActive = true;
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    window.addEventListener('orientationchange', handleResize);

    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let telemetryTick = 0;
    let prevLoadingState = true;
    let disposed = false;

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const scheduleNextFrame = () => {
      if (disposed || document.hidden) return;
      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(tick);
        }, 42);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed || document.hidden) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const st = stateRef.current;

      ensureRig(st.gender);
      const activeRig = rigs[st.gender];
      const isLoadingRig = !activeRig;
      if (isLoadingRig !== prevLoadingState) {
        prevLoadingState = isLoadingRig;
        setModelLoading(isLoadingRig);
        onModelStatusChangeRef.current?.({ loading: isLoadingRig, error: null });
      }
      if (rigs.male) rigs.male.root.visible = st.gender === 'male';
      if (rigs.female) rigs.female.root.visible = st.gender === 'female';

      if (st.playing) {
        const next = st.phase + dt * 0.32 * st.speed;
        if (next >= 1 && !st.loop) {
          st.phase = 1;
          st.playing = false;
          onPlayingChangeRef.current?.(false);
        } else {
          st.phase = next % 1;
        }
      }

      const pose = evaluateExercisePose(
        st.pattern,
        st.phase,
        st.mistakeMode,
        st.experienceLevel,
      );
      const eq: EquipmentPropType = st.equip;
      const isHoldingGear =
        eq === 'barbell' ||
        eq === 'dumbbells' ||
        eq === 'kettlebell' ||
        eq === 'cable' ||
        eq === 'pullup_bar' ||
        st.pattern === 'lat_pulldown' ||
        st.pattern === 'bench_press';

      const romScale = st.experienceLevel === 'beginner' ? 0.82 : 1.0;
      const repS = smoothRep(st.phase) * romScale;
      const mistakeScale = st.mistakeMode ? 0.72 : 1.0;
      const effS = repS * mistakeScale;

      // Subtle natural idle breathing & athletic readiness bounce when paused or resting between reps
      const restNearZero = 1 - smoothstep01(0.0, 0.09, st.phase);
      const restNearOne = smoothstep01(0.91, 1.0, st.phase);
      const restWindow = Math.max(restNearZero, restNearOne);
      const idleFactor = st.playing ? restWindow : 1.0;
      const breathWave = 0.5 + 0.5 * Math.sin(now * 0.0024);

      if (
        idleFactor > 0.01 &&
        pose.groundFeet !== false &&
        !isHoldingGear &&
        !UNGROUNDED_PATTERNS.has(st.pattern) &&
        !LOW_FLOOR_PATTERNS.has(st.pattern) &&
        !SEATED_BENCH_PATTERNS.has(st.pattern) &&
        st.pattern !== 'cable_face_pull' &&
        st.pattern !== 'cable_pushdown' &&
        st.pattern !== 'cable_fly'
      ) {
        const bounceWave = 0.5 - 0.5 * Math.cos(now * 0.0036);
        const shiftWave = Math.sin(now * 0.0012);
        pose.hipPos[1] -= bounceWave * 0.011 * idleFactor;
        pose.hipPos[0] += shiftWave * 0.007 * idleFactor;
        pose.lKnee[0] += bounceWave * 0.05 * idleFactor;
        pose.rKnee[0] += bounceWave * 0.05 * idleFactor;
        pose.lHip[0] -= bounceWave * 0.028 * idleFactor;
        pose.rHip[0] -= bounceWave * 0.028 * idleFactor;
        pose.torsoRot[0] += (0.012 * bounceWave - 0.01 * (breathWave - 0.5)) * idleFactor;
        pose.torsoRot[2] += shiftWave * 0.014 * idleFactor;
        pose.headRot[0] += Math.sin(now * 0.0024) * 0.011 * idleFactor;
        pose.lShoulder[0] += Math.sin(now * 0.0018) * 0.02 * idleFactor;
        pose.rShoulder[0] -= Math.sin(now * 0.0018) * 0.02 * idleFactor;
        pose.lShoulder[2] += (breathWave - 0.5) * 0.014 * idleFactor;
        pose.rShoulder[2] -= (breathWave - 0.5) * 0.014 * idleFactor;
      }

      if (activeRig) {
        const activeBreath = st.playing
          ? THREE.MathUtils.lerp(pose.breath ?? 0, breathWave, restWindow * 0.65)
          : breathWave;
        applyAnatomicalPose(
          activeRig,
          { ...pose, breath: activeBreath, gripOffset: isHoldingGear },
          st.buildLevel,
        );

        // Analytic 2-bone IK refinement across barbell, pull-up, dip, and cable patterns
        // so both male (1.76m) and female (1.66m) trainers lock hands accurately onto rigid gear
        const useArmIK =
          st.pattern === 'lat_pulldown' ||
          st.pattern === 'cable_face_pull' ||
          st.pattern === 'cable_pushdown' ||
          st.pattern === 'cable_row' ||
          st.pattern === 'bench_press' ||
          st.pattern === 'pullup' ||
          st.pattern === 'hanging_leg_raise' ||
          st.pattern === 'barbell_row' ||
          st.pattern === 'rdl_hinge' ||
          (st.pattern === 'overhead_press' && eq === 'barbell') ||
          st.pattern === 'tricep_dips';

        if (useArmIK) {
          if (st.pattern === 'bench_press') {
            activeRig.bones.spine2?.getWorldPosition(_sp2);
            activeRig.bones.hips?.getWorldPosition(_hpPos);
            const backMinY = Math.min(_sp2.y, _hpPos.y);
            // Keep supine back/glutes flush atop the 0.4625m bench cushion for both male and female rigs
            const benchLiftDelta = 0.512 - backMinY;
            if (Math.abs(benchLiftDelta) > 0.002) {
              activeRig.root.position.y += benchLiftDelta;
              activeRig.root.updateMatrixWorld(true);
            }
          }
          activeRig.bones.lArm?.getWorldPosition(_shL);
          activeRig.bones.rArm?.getWorldPosition(_shR);
          activeRig.bones.spine2?.getWorldPosition(_sp2);
          activeRig.bones.head?.getWorldPosition(_hdPos);
          activeRig.bones.hips?.getWorldPosition(_hpPos);
          activeRig.bones.lLeg?.getWorldPosition(_knPos);

          const reach = activeRig.upperArmLen + activeRig.forearmGripLen;
          const shY = (_shL.y + _shR.y) * 0.5;
          const shZ = (_shL.z + _shR.z) * 0.5;

          if (st.pattern === 'lat_pulldown') {
            const gripHalfW = Math.max(0.32, activeRig.shoulderSpanX * 2.25);
            const barTopY = shY + reach * 0.92;
            const barBottomY = _sp2.y + 0.15 + (st.mistakeMode ? 0.14 : 0);
            const barY = barTopY + (barBottomY - barTopY) * effS;
            const barZ = 0.15 + (st.mistakeMode ? 0.08 * effS : 0);

            _ikTargetL.set(gripHalfW, barY, barZ);
            _ikTargetR.set(-gripHalfW, barY, barZ);
            _ikPoleL.set(0.85, -0.45, 0.25);
            _ikPoleR.set(-0.85, -0.45, 0.25);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -1.52);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 1.52);
          } else if (st.pattern === 'cable_face_pull') {
            const startY = shY + 0.03;
            const endY = _hdPos.y + 0.02 - (st.mistakeMode ? 0.12 : 0);
            const y = startY + (endY - startY) * effS;
            const startZ = shZ - reach * 0.88;
            const endZ = shZ - 0.11;
            const z = startZ + (endZ - startZ) * effS;
            const halfW = 0.075 + (Math.max(0.24, activeRig.shoulderSpanX * 1.75) - 0.075) * effS;

            // Trainer faces -Z: left arm is -X world, right arm is +X world
            _ikTargetL.set(-halfW, y, z);
            _ikTargetR.set(halfW, y, z);
            _ikPoleL.set(-0.96, 0.08 - (st.mistakeMode ? 0.45 : 0), 0.26);
            _ikPoleR.set(0.96, 0.08 - (st.mistakeMode ? 0.45 : 0), 0.26);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -0.35 + effS * 0.25);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 0.35 - effS * 0.25);
          } else if (st.pattern === 'cable_pushdown') {
            // Pinned elbows beside ribs, sweeping purely through elbow extension arc
            const halfW = Math.max(0.12, activeRig.shoulderSpanX * 0.98);
            const elbY = shY - activeRig.upperArmLen * 0.95;
            const elbZ = shZ - (st.mistakeMode ? 0.08 + effS * 0.08 : 0.04);
            const startAng = 1.92; // flexed ~110 deg (hands near chest level)
            const endAng = 0.18; // locked downward in front of thighs
            const ang = startAng + (endAng - startAng) * effS;
            const handY = elbY - activeRig.forearmGripLen * Math.cos(ang);
            const handZ = elbZ - activeRig.forearmGripLen * Math.sin(ang);

            _ikTargetL.set(-halfW, handY, handZ);
            _ikTargetR.set(halfW, handY, handZ);
            _ikPoleL.set(-0.22, -0.3, 0.92);
            _ikPoleR.set(0.22, -0.3, 0.92);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -1.45);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 1.45);
          } else if (st.pattern === 'cable_row') {
            const halfW = 0.09; // close-grip V-bar
            const yStart = _sp2.y - 0.03;
            const yEnd = _hpPos.y + 0.15;
            const y = yStart + (yEnd - yStart) * effS;
            const zStart = shZ - reach * 0.92;
            const zEnd = shZ - 0.18 - (st.mistakeMode ? 0.08 : 0);
            const z = zStart + (zEnd - zStart) * effS;

            _ikTargetL.set(-halfW, y, z);
            _ikTargetR.set(halfW, y, z);
            _ikPoleL.set(-0.42, -0.36, 0.84);
            _ikPoleR.set(0.42, -0.36, 0.84);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, 0);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 0);
          } else if (st.pattern === 'bench_press') {
            const gripHalfW = Math.max(0.27, activeRig.shoulderSpanX * 2.15);
            const topY = shY + reach * 0.94;
            const chestSurfaceY = _sp2.y + 0.105;
            const bottomY = chestSurfaceY + 0.025 + (st.mistakeMode ? 0.1 : 0);
            const barY = topY + (bottomY - topY) * effS;
            const barZ = shZ + effS * 0.125; // classic diagonal bar path over lower sternum

            _ikTargetL.set(gripHalfW, barY, barZ);
            _ikTargetR.set(-gripHalfW, barY, barZ);
            // ~45° tucked elbows (flared in mistakeMode)
            const flareX = st.mistakeMode ? 0.96 : 0.74;
            const tuckZ = st.mistakeMode ? 0.18 : 0.62;
            _ikPoleL.set(flareX, -0.24, tuckZ);
            _ikPoleR.set(-flareX, -0.24, tuckZ);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -1.48);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 1.48);
          } else if (st.pattern === 'pullup' || st.pattern === 'hanging_leg_raise') {
            // Fixed overhead bar height calibrated per trainer rig so hands remain locked onto topBar across every phase
            const gripHalfW = Math.max(
              0.24,
              activeRig.shoulderSpanX * (st.pattern === 'pullup' ? 1.85 : 1.55),
            );
            const restShY = st.pattern === 'pullup' ? shY - effS * 0.38 : shY;
            const fixedBarY =
              pullupRig.userData.gender === st.gender && typeof pullupRig.userData.barY === 'number'
                ? (pullupRig.userData.barY as number)
                : Math.max(
                    2.12,
                    Math.min(2.44, Math.max(restShY + reach * 0.96, activeRig.figureHeightMeters + 0.52)),
                  );
            const barZ = 0.03;
            pullupRig.userData.barY = fixedBarY;
            pullupRig.userData.barZ = barZ;
            pullupRig.userData.gender = st.gender;

            _ikTargetL.set(gripHalfW, fixedBarY, barZ);
            _ikTargetR.set(-gripHalfW, fixedBarY, barZ);
            _ikPoleL.set(0.75, -0.5, 0.35);
            _ikPoleR.set(-0.75, -0.5, 0.35);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -1.45);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 1.45);
          } else if (st.pattern === 'barbell_row') {
            const gripHalfW = Math.max(0.24, activeRig.shoulderSpanX * 1.75);
            const barYStart = Math.max(0.32, shY - reach * 0.9);
            const barYEnd = _sp2.y - 0.1 + (st.mistakeMode ? 0.08 : 0);
            const barY = barYStart + (barYEnd - barYStart) * effS;
            const barZ = shZ + 0.04 - effS * 0.06;

            _ikTargetL.set(gripHalfW, barY, barZ);
            _ikTargetR.set(-gripHalfW, barY, barZ);
            _ikPoleL.set(0.45, 0.42, -0.78);
            _ikPoleR.set(-0.45, 0.42, -0.78);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -0.82);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 0.82);
          } else if (st.pattern === 'rdl_hinge') {
            const gripHalfW = Math.max(0.22, activeRig.shoulderSpanX * 1.6);
            const barYStart = Math.max(0.58, shY - reach * 0.94);
            const barYEnd = Math.max(0.34, _knPos.y - 0.08);
            const barY = barYStart + (barYEnd - barYStart) * effS;
            const barZ = shZ + 0.05 + (st.mistakeMode ? 0.1 * effS : 0);

            _ikTargetL.set(gripHalfW, barY, barZ);
            _ikTargetR.set(-gripHalfW, barY, barZ);
            _ikPoleL.set(0.38, 0.25, -0.88);
            _ikPoleR.set(-0.38, 0.25, -0.88);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -0.78);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 0.78);
          } else if (st.pattern === 'overhead_press' && eq === 'barbell') {
            const gripHalfW = Math.max(0.24, activeRig.shoulderSpanX * 1.78);
            const startY = shY + 0.04;
            const endY = shY + reach * 0.95 - (st.mistakeMode ? 0.08 : 0);
            const barY = startY + (endY - startY) * effS;
            const startZ = shZ + 0.14;
            const endZ = shZ + 0.03 + (st.mistakeMode ? 0.11 * effS : 0);
            const barZ = startZ + (endZ - startZ) * effS;

            _ikTargetL.set(gripHalfW, barY, barZ);
            _ikTargetR.set(-gripHalfW, barY, barZ);
            _ikPoleL.set(0.45, -0.35, 0.82);
            _ikPoleR.set(-0.45, -0.35, 0.82);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -1.4);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 1.4);
          } else if (st.pattern === 'tricep_dips') {
            const gripHalfW = Math.max(0.21, activeRig.shoulderSpanX * 1.45);
            const benchHandY = 0.468;
            const benchHandZ = -0.415;

            _ikTargetL.set(gripHalfW, benchHandY, benchHandZ);
            _ikTargetR.set(-gripHalfW, benchHandY, benchHandZ);
            _ikPoleL.set(0.2, 0.25, -0.94);
            _ikPoleR.set(-0.2, 0.25, -0.94);
            applyRigArmIK(activeRig, 'left', _ikTargetL, _ikPoleL, -0.2);
            applyRigArmIK(activeRig, 'right', _ikTargetR, _ikPoleR, 0.2);
          }
        }

        updateMuscleShaderUniforms(
          activeRig,
          st.targetZones,
          st.secondaryZones,
          pose.effort,
          st.showMuscleOverlay,
          st.visualMode,
        );
        if (activeRig.bones.hips) {
          activeRig.bones.hips.getWorldPosition(_vD);
          contactPlane.position.set(_vD.x, 0.008, _vD.z);
        }

        // Track left & right feet for soft per-foot grounding shadows
        if (activeRig.bones.lFoot && activeRig.bones.rFoot) {
          _footLPos.copy(activeRig.lHeelLocal).applyMatrix4(activeRig.bones.lFoot.matrixWorld);
          _footRPos.copy(activeRig.rHeelLocal).applyMatrix4(activeRig.bones.rFoot.matrixWorld);
          let elevL = _footLPos.y;
          let elevR = _footRPos.y;
          if (activeRig.bones.lToe && activeRig.bones.rToe) {
            _toeLPos.copy(activeRig.lToeLocal).applyMatrix4(activeRig.bones.lToe.matrixWorld);
            _toeRPos.copy(activeRig.rToeLocal).applyMatrix4(activeRig.bones.rToe.matrixWorld);
            elevL = Math.min(elevL, _toeLPos.y);
            elevR = Math.min(elevR, _toeRPos.y);
            _footLPos.lerp(_toeLPos, 0.45);
            _footRPos.lerp(_toeRPos, 0.45);
          }
          const fadeL = clamp01(1 - Math.max(0, elevL) / 0.55);
          const fadeR = clamp01(1 - Math.max(0, elevR) / 0.55);
          contactFootL.visible = true;
          contactFootR.visible = true;
          contactFootL.position.set(_footLPos.x, 0.009, _footLPos.z);
          contactFootR.position.set(_footRPos.x, 0.009, _footRPos.z);
          footShadowMatL.opacity = 0.84 * fadeL * fadeL;
          footShadowMatR.opacity = 0.84 * fadeR * fadeR;
          contactFootL.scale.setScalar(1 + Math.max(0, elevL) * 0.45);
          contactFootR.scale.setScalar(1 + Math.max(0, elevR) * 0.45);
        }

        activeRig.gripAnchorL.getWorldPosition(_vA);
        activeRig.gripAnchorR.getWorldPosition(_vB);
        activeRig.gripAnchorL.getWorldQuaternion(_qA);
        activeRig.gripAnchorR.getWorldQuaternion(_qB);
        _vC.addVectors(_vA, _vB).multiplyScalar(0.5);
      } else {
        contactFootL.visible = false;
        contactFootR.visible = false;
        _vA.set(0.24, 1.0, 0.1);
        _vB.set(-0.24, 1.0, 0.1);
        _vC.set(0, 1.0, 0.1);
        _qA.identity();
        _qB.identity();
      }

      // Sync live HUD phase/breathing badge & scrubber cleanly (~12Hz)
      telemetryTick += dt;
      if (telemetryTick >= 0.085) {
        telemetryTick = 0;
        setPhaseMeta({
          phaseLabel: pose.phaseLabel,
          breathingLabel: pose.breathingLabel,
          effort: pose.effort,
        });
        onPhaseUpdateRef.current?.({
          phase01: st.phase,
          phaseLabel: pose.phaseLabel,
          breathingLabel: pose.breathingLabel,
          effort: pose.effort,
        });
      }

      // Position & Orient Equipment Props Accurately
      barbellGroup.visible =
        Boolean(activeRig) && (eq === 'barbell' || st.pattern === 'bench_press');
      if (barbellGroup.visible && activeRig) {
        if (st.pattern === 'squat_barbell') {
          activeRig.barBackAnchor.getWorldPosition(_vD);
          barbellGroup.position.copy(_vD);
        } else {
          barbellGroup.position.copy(_vC);
        }
        barbellGroup.rotation.set(pose.barWorldRotX ?? 0, 0, 0);
      }

      benchRackGroup.visible = Boolean(activeRig) && st.pattern === 'bench_press';
      if (benchRackGroup.visible && activeRig) {
        activeRig.bones.lArm?.getWorldPosition(_shL);
        benchRackGroup.position.set(0, 0, _shL.z - 0.19);
      }

      latBarGroup.visible = Boolean(activeRig) && st.pattern === 'lat_pulldown';
      if (latBarGroup.visible) {
        latBarGroup.position.set(_vC.x, _vC.y + 0.024, _vC.z);
        latBarGroup.rotation.set(0, 0, 0);
      }

      dbL.visible = Boolean(activeRig) && eq === 'dumbbells';
      dbR.visible = Boolean(activeRig) && eq === 'dumbbells';
      if (dbL.visible) {
        dbL.position.copy(_vA);
        dbL.quaternion.copy(_qA);
        dbR.position.copy(_vB);
        dbR.quaternion.copy(_qB);
      }

      kbGroup.visible = Boolean(activeRig) && eq === 'kettlebell';
      if (kbGroup.visible) {
        if (st.pattern === 'kb_swing') {
          kbGroup.position.set(_vC.x, _vC.y - 0.04, _vC.z + 0.04);
          const swingAngle = (1 - smoothRep(st.phase)) * -0.45 + smoothRep(st.phase) * 0.95;
          _kbEuler.set(swingAngle, 0, 0, 'XYZ');
          _qKb.setFromEuler(_kbEuler);
          kbGroup.quaternion.copy(_qKb);
        } else {
          kbGroup.position.set(_vC.x, _vC.y - 0.05, _vC.z + 0.03);
          kbGroup.quaternion.identity();
        }
      }

      benchGroup.visible =
        eq === 'bench' && st.pattern !== 'step_up'
          ? true
          : st.pattern === 'split_squat' ||
            st.pattern === 'seated_db_press' ||
            st.pattern === 'calf_raise_seated' ||
            st.pattern === 'wrist_curl';
      if (benchGroup.visible) {
        if (
          st.pattern === 'split_squat' ||
          st.pattern === 'tricep_dips' ||
          st.pattern === 'pushup_decline'
        ) {
          benchGroup.position.set(0, 0, -0.58);
          benchGroup.rotation.y = Math.PI / 2;
        } else if (
          st.pattern === 'seated_db_press' ||
          st.pattern === 'calf_raise_seated' ||
          st.pattern === 'wrist_curl'
        ) {
          benchGroup.position.set(0, 0, -0.06);
          benchGroup.rotation.y = 0;
        } else if (st.pattern === 'bench_press' && activeRig) {
          activeRig.bones.lArm?.getWorldPosition(_shL);
          benchGroup.position.set(0, 0, _shL.z + 0.24);
          benchGroup.rotation.y = 0;
        } else {
          benchGroup.position.set(0, 0, -0.1);
          benchGroup.rotation.y = 0;
        }
      }

      stepBoxGroup.visible = st.pattern === 'step_up';

      legPressGroup.visible = st.pattern === 'leg_press';
      if (legPressGroup.visible && activeRig) {
        if (activeRig.bones.lFoot && activeRig.bones.rFoot) {
          activeRig.bones.lFoot.getWorldPosition(_vD);
          lpSled.position.set(0, Math.max(0.45, _vD.y + 0.08), _vD.z + 0.18);
          lpSled.rotation.x = -0.68;
        }
      }

      pullupRig.visible = eq === 'pullup_bar';
      if (pullupRig.visible && activeRig) {
        const barY =
          typeof pullupRig.userData.barY === 'number' ? (pullupRig.userData.barY as number) : 2.33;
        const barZ =
          typeof pullupRig.userData.barZ === 'number' ? (pullupRig.userData.barZ as number) : 0.03;
        topBar.position.set(0, barY, barZ);
        postL.position.set(0.62, barY * 0.5, barZ);
        postL.scale.y = barY / 2.42;
        postR.position.set(-0.62, barY * 0.5, barZ);
        postR.scale.y = barY / 2.42;
      } else {
        pullupRig.userData.barY = undefined;
        pullupRig.userData.gender = undefined;
      }

      // Dedicated Lat Pulldown Machine, Cable, Thigh Pads & Weight Stack
      latPulldownGroup.visible = st.pattern === 'lat_pulldown';
      latCableLine.visible = Boolean(activeRig) && st.pattern === 'lat_pulldown';
      if (latPulldownGroup.visible && activeRig) {
        activeRig.bones.hips?.getWorldPosition(_hpPos);
        activeRig.bones.lLeg?.getWorldPosition(_knPos);
        const seatTopY = Math.max(0.36, _hpPos.y - 0.1);
        latSeatPad.position.y = seatTopY - 0.0375;
        latSeatPedestal.scale.y = Math.max(0.5, seatTopY / 0.46);
        latSeatPedestal.position.y = seatTopY * 0.5;
        latThighPadBar.position.set(0, Math.max(0.52, _knPos.y + 0.065), Math.max(0.18, _knPos.z - 0.08));
        latKneePost.position.z = latThighPadBar.position.z;

        const stackLift = effS * 0.46;
        latStackGroup.position.y = stackLift;
        const cPos = latCableGeo.attributes.position as THREE.BufferAttribute;
        cPos.setXYZ(0, _vC.x, _vC.y + 0.072, _vC.z);
        cPos.setXYZ(1, 0, 2.13, 0.15);
        cPos.setXYZ(2, 0, 2.21, -0.8);
        cPos.setXYZ(3, 0, 0.56 + stackLift, -0.86);
        cPos.needsUpdate = true;
      }

      // Dedicated Face Pull Tower, Rope V-Attachment & Moving Weight Stack
      facePullGroup.visible = st.pattern === 'cable_face_pull';
      facePullRopeGroup.visible = Boolean(activeRig) && st.pattern === 'cable_face_pull';
      fpCableLine.visible = Boolean(activeRig) && st.pattern === 'cable_face_pull';
      if (facePullGroup.visible && activeRig) {
        activeRig.bones.lArm?.getWorldPosition(_shL);
        const pulleyY = Math.max(1.18, Math.min(1.62, _shL.y + 0.04));
        fpPulleyCarriage.position.y = pulleyY;

        const halfHandSpan = _vA.distanceTo(_vB) * 0.5;
        const ropeLegLen = Math.max(0.34, halfHandSpan + 0.08);
        const hubDepth = Math.sqrt(Math.max(0.015, ropeLegLen * ropeLegLen - halfHandSpan * halfHandSpan));
        _ropeDir.set(0, pulleyY, -0.84).sub(_vC);
        if (_ropeDir.lengthSq() > 1e-5) _ropeDir.normalize();
        else _ropeDir.set(0, 0, -1);
        _hubPos.copy(_vC).addScaledVector(_ropeDir, hubDepth);

        fpRopeHub.position.copy(_hubPos);

        const placeRopeCyl = (mesh: THREE.Mesh, stopMesh: THREE.Mesh, pEnd: THREE.Vector3) => {
          _ropeDir.subVectors(pEnd, _hubPos);
          const len = Math.max(0.05, _ropeDir.length());
          _ropeMid.addVectors(_hubPos, pEnd).multiplyScalar(0.5);
          mesh.position.copy(_ropeMid);
          mesh.scale.set(1, len, 1);
          _ropeDir.divideScalar(len);
          _qRope.setFromUnitVectors(_upVec, _ropeDir);
          mesh.quaternion.copy(_qRope);
          stopMesh.position.copy(pEnd).addScaledVector(_ropeDir, 0.025);
          stopMesh.quaternion.copy(_qRope);
        };
        placeRopeCyl(fpRopeLegL, fpStopL, _vA);
        placeRopeCyl(fpRopeLegR, fpStopR, _vB);

        const stackLift = effS * 0.36;
        fpStackGroup.position.y = stackLift;
        const cPos = fpCableGeo.attributes.position as THREE.BufferAttribute;
        cPos.setXYZ(0, _hubPos.x, _hubPos.y, _hubPos.z);
        cPos.setXYZ(1, 0, pulleyY, -0.82);
        cPos.setXYZ(2, 0, 2.16, -0.86);
        cPos.setXYZ(3, 0, 0.56 + stackLift, -0.96);
        cPos.needsUpdate = true;
      }

      // Dedicated High-Pulley Pushdown Tower, Bar Attachment & Weight Stack
      pushdownGroup.visible = st.pattern === 'cable_pushdown';
      pushdownBarGroup.visible = Boolean(activeRig) && st.pattern === 'cable_pushdown';
      pdCableLine.visible = Boolean(activeRig) && st.pattern === 'cable_pushdown';
      if (pushdownGroup.visible && activeRig) {
        pushdownBarGroup.position.copy(_vC);
        pushdownBarGroup.rotation.set(0, 0, 0);
        const stackLift = effS * 0.38;
        pdStackGroup.position.y = stackLift;
        const cPos = pdCableGeo.attributes.position as THREE.BufferAttribute;
        cPos.setXYZ(0, _vC.x, _vC.y + 0.045, _vC.z);
        cPos.setXYZ(1, 0, 2.14, -0.32);
        cPos.setXYZ(2, 0, 2.2, -0.82);
        cPos.setXYZ(3, 0, 0.56 + stackLift, -0.88);
        cPos.needsUpdate = true;
      }

      // Dedicated Seated Cable Row Station, Footplate, V-Handle & Weight Stack
      seatedRowGroup.visible = st.pattern === 'cable_row';
      vRowHandleGroup.visible = Boolean(activeRig) && st.pattern === 'cable_row';
      rowCableLine.visible = Boolean(activeRig) && st.pattern === 'cable_row';
      if (seatedRowGroup.visible && activeRig) {
        activeRig.bones.hips?.getWorldPosition(_hpPos);
        if (activeRig.bones.lFoot) {
          activeRig.bones.lFoot.getWorldPosition(_ftPos);
          if (activeRig.bones.lToe) {
            activeRig.bones.lToe.getWorldPosition(_toePos);
          } else {
            _toePos.copy(_ftPos);
          }
          const soleFrontZ = Math.min(_ftPos.z, _toePos.z) - 0.055;
          const soleMidY = (_ftPos.y + _toePos.y) * 0.5 + 0.06;
          rowFootplateGroup.position.set(0, Math.max(0.18, soleMidY), soleFrontZ);
        }
        const seatTopY = Math.max(0.24, _hpPos.y - 0.085);
        rowSeatPad.position.y = seatTopY - 0.0375;
        rowSeatPedestal.scale.y = Math.max(0.4, seatTopY / 0.34);
        rowSeatPedestal.position.y = seatTopY * 0.5;
        rowSeatRearLeg.scale.y = Math.max(0.4, seatTopY / 0.32);
        rowSeatRearLeg.position.y = seatTopY * 0.5;

        const pulleyY = Math.max(0.38, _hpPos.y + 0.1);
        rowPulleyLow.position.y = pulleyY;

        vRowHandleGroup.position.copy(_vC);
        vRowHandleGroup.rotation.set(0, 0, 0);

        const stackLift = effS * 0.38;
        rowStackGroup.position.y = stackLift;
        const cPos = rowCableGeo.attributes.position as THREE.BufferAttribute;
        cPos.setXYZ(0, _vC.x, _vC.y + 0.02, _vC.z - 0.085);
        cPos.setXYZ(1, 0, pulleyY, -0.84);
        cPos.setXYZ(2, 0, 2.16, -0.88);
        cPos.setXYZ(3, 0, 0.56 + stackLift, -0.96);
        cPos.needsUpdate = true;
      }

      // Generic dual-column Cable Rig preserved specifically for Cable Chest Fly
      cableRig.visible = st.pattern === 'cable_fly';
      cableLineL.visible = Boolean(activeRig) && st.pattern === 'cable_fly';
      cableLineR.visible = Boolean(activeRig) && st.pattern === 'cable_fly';
      if (cableRig.visible) {
        const posL = cableGeoL.attributes.position as THREE.BufferAttribute;
        const posR = cableGeoR.attributes.position as THREE.BufferAttribute;
        posL.setXYZ(0, 0.84, 1.38, -1.04);
        posL.setXYZ(1, _vA.x, _vA.y, _vA.z);
        posR.setXYZ(0, -0.84, 1.38, -1.04);
        posR.setXYZ(1, _vB.x, _vB.y, _vB.z);
        posL.needsUpdate = true;
        posR.needsUpdate = true;
      }

      bandLine.visible = Boolean(activeRig) && eq === 'band';
      if (bandLine.visible && activeRig) {
        const bAttr = bandGeo.attributes.position as THREE.BufferAttribute;
        if (st.pattern === 'band_row') {
          if (activeRig.bones.lFoot && activeRig.bones.rFoot) {
            activeRig.bones.lFoot.getWorldPosition(_footLPos);
            activeRig.bones.rFoot.getWorldPosition(_footRPos);
            _vD.addVectors(_footLPos, _footRPos).multiplyScalar(0.5);
            _vD.y = Math.max(0.08, _vD.y + 0.04);
          } else {
            _vD.set(0, 0.24, -0.68);
          }
          bAttr.setXYZ(0, _vA.x, _vA.y, _vA.z);
          bAttr.setXYZ(1, _vD.x, _vD.y, _vD.z);
          bAttr.setXYZ(2, _vB.x, _vB.y, _vB.z);
        } else if (st.pattern === 'band_glute_bridge') {
          if (activeRig.bones.lLeg && activeRig.bones.rLeg) {
            activeRig.bones.lLeg.getWorldPosition(_footLPos);
            activeRig.bones.rLeg.getWorldPosition(_footRPos);
            _vD.addVectors(_footLPos, _footRPos).multiplyScalar(0.5);
            bAttr.setXYZ(0, _footLPos.x, _footLPos.y, _footLPos.z);
            bAttr.setXYZ(1, _vD.x, _vD.y + 0.03, _vD.z + 0.04);
            bAttr.setXYZ(2, _footRPos.x, _footRPos.y, _footRPos.z);
          } else {
            bAttr.setXYZ(0, 0.18, pose.hipPos[1] + 0.16, 0.44);
            bAttr.setXYZ(1, 0, pose.hipPos[1] + 0.2, 0.48);
            bAttr.setXYZ(2, -0.18, pose.hipPos[1] + 0.16, 0.44);
          }
        } else {
          bAttr.setXYZ(0, _vA.x, _vA.y, _vA.z);
          bAttr.setXYZ(1, _vC.x, _vC.y, _vC.z);
          bAttr.setXYZ(2, _vB.x, _vB.y, _vB.z);
        }
        bAttr.needsUpdate = true;
      }

      matMesh.visible =
        eq === 'mat' ||
        st.pattern === 'band_glute_bridge' ||
        st.pattern === 'band_row';

      // Strip previous frame's zero-drift sway offset before preset transitions & OrbitControls
      camera.position.sub(prevSwayOffset);
      prevSwayOffset.set(0, 0, 0);

      // Smooth exponential camera preset transitions
      if (st.cameraTransitionActive) {
        _camGoalPos.set(...st.cameraPreset.pos);
        _camGoalTarget.set(...st.cameraPreset.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 7.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 7.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 7.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 7.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 7.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 7.5, dt);
        if (camera.position.distanceTo(_camGoalPos) < 0.015) {
          camera.position.copy(_camGoalPos);
          controls.target.copy(_camGoalTarget);
          st.cameraTransitionActive = false;
        }
      }

      controls.update();

      // Subtle zero-drift studio breathing / orbital sway (pauses while dragging, transitioning, or under reduced motion)
      const reduceMotionActive = Boolean(reducedMotionQuery?.matches);
      const wantSway =
        !reduceMotionActive && !isUserDraggingCam && !st.cameraTransitionActive
          ? st.playing
            ? 1
            : 0.45
          : 0;
      swayWeight = THREE.MathUtils.damp(swayWeight, wantSway, 3.2, dt);
      if (swayWeight > 0.002) {
        _swayDir.subVectors(camera.position, controls.target).normalize();
        _swayRight.crossVectors(_upVec, _swayDir).normalize();
        _curSwayOffset
          .copy(_swayRight)
          .multiplyScalar(Math.sin(now * 0.00072) * 0.05 * swayWeight);
        _curSwayOffset.y += Math.sin(now * 0.00145) * 0.018 * swayWeight;
        camera.position.add(_curSwayOffset);
        prevSwayOffset.copy(_curSwayOffset);
      }

      renderer.render(scene, camera);
      scheduleNextFrame();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && !disposed) {
        lastTime = performance.now();
        scheduleNextFrame();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      window.removeEventListener('orientationchange', handleResize);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      rigs.male?.dispose();
      rigs.female?.dispose();
      scene.traverse(obj => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      textures.dispose();
      contactTex?.dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#121216] p-6 text-center text-xs text-white/80">
        <p className="font-semibold text-white">{exercise.name}</p>
        <p className="mt-1">{webglError}</p>
        <p className="mt-2 text-[#10B981]">Target: {primaryLabels}</p>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden bg-[#09090b]">
      {/* Unobstructed 3D Trainer Canvas */}
      <div
        ref={mountRef}
        className={`${heightClass} w-full cursor-grab active:cursor-grabbing`}
      />

      {/* Rigged Human Model Loading Indicator */}
      {modelLoading && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#09090b]/92 text-xs text-white">
          <Loader2 className="h-5 w-5 animate-spin text-[#10B981]" />
          <span className="font-medium capitalize">
            Loading {resolvedGender} athletic trainer...
          </span>
        </div>
      )}

      {/* Minimal Top-Left Corner Phase Cue (Single Slim Non-Blocking Pill) */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex flex-col gap-1">
        <div className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-[#10B981]/25 bg-[#121216]/90 px-2 py-0.5 text-[10px] font-semibold text-white">
          <Activity className="h-3 w-3 text-[#10B981]" />
          <span>{phaseMeta.phaseLabel}</span>
          <span className="text-white/35" aria-hidden="true">·</span>
          <span className="text-[#34D399]">{phaseMeta.breathingLabel}</span>
        </div>

        {mistakeMode && (
          <div className="inline-flex w-fit items-center gap-1 rounded-lg border border-[#F59E0B]/45 bg-[#121216]/92 px-2 py-0.5 text-[10px] font-semibold text-[#FBBF24]">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span>Common Form Error</span>
          </div>
        )}
      </div>

      {/* Subtle Orbit Hint Top-Right */}
      <div className="pointer-events-none absolute right-2.5 top-2.5 z-10 hidden sm:block">
        <span className="rounded-md border border-white/10 bg-[#121216]/85 px-2 py-0.5 text-[10px] font-medium text-white/80">
          Drag to rotate · Scroll to zoom
        </span>
      </div>
    </div>
  );
};
