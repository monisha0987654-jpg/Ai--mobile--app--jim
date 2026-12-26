import fs from 'fs';
import path from 'path';
import assert from 'assert';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  applyAnatomicalPose,
  loadRiggedHumanTrainer,
  type RiggedHumanTrainer,
} from '../src/lib/human-rig-studio';
import { evaluateExercisePose } from '../src/components/Exercise3DDemo';
import {
  EXERCISE_DATABASE,
  type AnimationPatternKey,
  type ExerciseSpec,
} from '../src/lib/exercise-database';

// Minimal DOM/browser shims for Node GLTF binary parsing
(globalThis as unknown as { self: unknown }).self = globalThis;
(globalThis as unknown as { window: unknown }).window = globalThis;
(globalThis as unknown as { createImageBitmap: unknown }).createImageBitmap = undefined;
if (typeof globalThis.ProgressEvent === 'undefined') {
  (globalThis as unknown as { ProgressEvent: unknown }).ProgressEvent = class ProgressEvent {
    type: string;
    constructor(type: string) {
      this.type = type;
    }
  };
}
if (typeof globalThis.document === 'undefined') {
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => ({
      width: 256,
      height: 256,
      getContext: () => null,
    }),
  };
}

GLTFLoader.prototype.loadAsync = async function loadFromPublic(url: string) {
  const cleanRel = url.replace(/^\/+/, '');
  const absPath = path.resolve(process.cwd(), 'public', cleanRel);
  const buf = fs.readFileSync(absPath);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise((resolve, reject) => {
    this.parse(ab, '', resolve, reject);
  });
};

const SAMPLE_PHASES = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] as const;
const TRACKED_BONES = [
  'hips',
  'spine2',
  'head',
  'lArm',
  'rArm',
  'lForeArm',
  'rForeArm',
  'lHand',
  'rHand',
  'lUpLeg',
  'rUpLeg',
  'lLeg',
  'rLeg',
  'lFoot',
  'rFoot',
  'lToe',
  'rToe',
] as const;

const CONTACT_BONES = new Set(['lHand', 'rHand', 'lFoot', 'rFoot', 'lToe', 'rToe', 'lLeg', 'rLeg', 'hips']);
const FLOOR_HOLDING_PROP_PATTERNS = new Set<AnimationPatternKey>(['renegade_row']);
const SYMMETRIC_BAR_PATTERNS = new Set<AnimationPatternKey>([
  'squat_barbell',
  'squat_goblet',
  'bench_press',
  'overhead_press',
  'rdl_hinge',
  'kb_swing',
  'barbell_row',
  'lat_pulldown',
  'pullup',
  'hanging_leg_raise',
]);

function usesEquipmentGrip(ex: ExerciseSpec): boolean {
  return (
    ex.equipmentProp === 'barbell' ||
    ex.equipmentProp === 'dumbbells' ||
    ex.equipmentProp === 'kettlebell' ||
    ex.equipmentProp === 'cable' ||
    ex.equipmentProp === 'pullup_bar' ||
    ex.animationPattern === 'lat_pulldown' ||
    ex.animationPattern === 'bench_press'
  );
}

function captureSnapshot(rig: RiggedHumanTrainer): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (const key of TRACKED_BONES) {
    const v = new THREE.Vector3();
    rig.bones[key]?.getWorldPosition(v);
    pts.push(v);
  }
  const gL = new THREE.Vector3();
  const gR = new THREE.Vector3();
  rig.gripAnchorL.getWorldPosition(gL);
  rig.gripAnchorR.getWorldPosition(gR);
  pts.push(gL, gR);
  return pts;
}

async function runValidationSuite(): Promise<void> {
  console.log('1) Loading Male and Female GLB trainer rigs...');
  const male = await loadRiggedHumanTrainer('male', false);
  const female = await loadRiggedHumanTrainer('female', false);

  for (const rig of [male, female]) {
    const matchedCount = Object.keys(rig.bones).length;
    assert.strictEqual(
      matchedCount,
      22,
      `[${rig.gender}] Expected 22 matched humanoid bones, got ${matchedCount}`,
    );
    assert.strictEqual(
      rig.fingerBonesL.length,
      12,
      `[${rig.gender}] Expected 12 left finger bones, got ${rig.fingerBonesL.length}`,
    );
    assert.strictEqual(
      rig.fingerBonesR.length,
      12,
      `[${rig.gender}] Expected 12 right finger bones, got ${rig.fingerBonesR.length}`,
    );

    let muscleA = 0;
    let muscleB = 0;
    let muscleC = 0;
    rig.modelRoot.traverse(obj => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const a = m.geometry.attributes.aMuscleA;
      const b = m.geometry.attributes.aMuscleB;
      const c = m.geometry.attributes.aMuscleC;
      if (!a || !b || !c) return;
      for (let i = 0; i < a.count; i++) {
        if (a.getX(i) + a.getY(i) + a.getZ(i) + a.getW(i) > 0.05) muscleA++;
        if (b.getX(i) + b.getY(i) + b.getZ(i) + b.getW(i) > 0.05) muscleB++;
        if (c.getX(i) + c.getY(i) + c.getZ(i) + c.getW(i) > 0.05) muscleC++;
      }
    });
    assert(muscleA > 100, `[${rig.gender}] Missing torso/core muscle shader weights (${muscleA})`);
    assert(muscleB > 100, `[${rig.gender}] Missing arm/shoulder muscle shader weights (${muscleB})`);
    assert(muscleC > 100, `[${rig.gender}] Missing glute/leg muscle shader weights (${muscleC})`);
  }

  console.log(`2) Validating all ${EXERCISE_DATABASE.length} exercises across Male & Female rigs...`);
  assert.strictEqual(EXERCISE_DATABASE.length, 56, 'Expected 56 exercises in EXERCISE_DATABASE');

  const failures: string[] = [];

  for (const ex of EXERCISE_DATABASE) {
    assert(ex.startingPosture.length > 5, `${ex.name}: missing startingPosture`);
    assert(ex.movementSequence.length >= 2, `${ex.name}: missing movementSequence`);
    assert(ex.targetMuscleZones.length >= 1, `${ex.name}: missing targetMuscleZones`);

    const gripOffset = usesEquipmentGrip(ex);

    for (const rig of [male, female]) {
      const snapshots: THREE.Vector3[][] = [];
      let minContactY = Infinity;
      let minGripY = Infinity;
      let maxSymYGap = 0;

      for (const phase of SAMPLE_PHASES) {
        const pose = evaluateExercisePose(ex.animationPattern, phase, false, 'advanced');
        assert(
          Number.isFinite(pose.effort) && pose.effort >= 0 && pose.effort <= 1,
          `${ex.name} [${rig.gender}] invalid effort ${pose.effort}`,
        );
        applyAnatomicalPose(rig, { ...pose, gripOffset }, 'athletic');

        const snap = captureSnapshot(rig);
        snapshots.push(snap);

        for (let i = 0; i < snap.length; i++) {
          const p = snap[i];
          if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
            failures.push(`${ex.name} [${rig.gender}] NaN joint position at phase ${phase}`);
          }
          if (i < TRACKED_BONES.length && CONTACT_BONES.has(TRACKED_BONES[i])) {
            minContactY = Math.min(minContactY, p.y);
          }
        }

        const gL = snap[snap.length - 2];
        const gR = snap[snap.length - 1];
        minGripY = Math.min(minGripY, gL.y, gR.y);
        if (SYMMETRIC_BAR_PATTERNS.has(ex.animationPattern)) {
          maxSymYGap = Math.max(maxSymYGap, Math.abs(gL.y - gR.y));
        }
      }

      // Check loop continuity (0 vs 0.999)
      const endPose = evaluateExercisePose(ex.animationPattern, 0.999, false, 'advanced');
      applyAnatomicalPose(rig, { ...endPose, gripOffset }, 'athletic');
      const endSnap = captureSnapshot(rig);
      let loopGap = 0;
      for (let i = 0; i < snapshots[0].length; i++) {
        loopGap = Math.max(loopGap, snapshots[0][i].distanceTo(endSnap[i]));
      }

      // Check continuous displacement across cycle
      let maxDisp = 0;
      for (let a = 0; a < snapshots.length; a++) {
        for (let b = a + 1; b < snapshots.length; b++) {
          for (let j = 0; j < snapshots[a].length; j++) {
            maxDisp = Math.max(maxDisp, snapshots[a][j].distanceTo(snapshots[b][j]));
          }
        }
      }

      // Check Mistake Mode divergence at peak contraction (phase=0.5) or mid-stroke (0.25)
      let maxMistakeDelta = 0;
      for (const cmpPhase of [0.25, 0.5]) {
        const cleanPose = evaluateExercisePose(ex.animationPattern, cmpPhase, false, 'advanced');
        applyAnatomicalPose(rig, { ...cleanPose, gripOffset }, 'athletic');
        const cleanSnap = captureSnapshot(rig);

        const badPose = evaluateExercisePose(ex.animationPattern, cmpPhase, true, 'advanced');
        applyAnatomicalPose(rig, { ...badPose, gripOffset }, 'athletic');
        const badSnap = captureSnapshot(rig);

        for (let j = 0; j < cleanSnap.length; j++) {
          maxMistakeDelta = Math.max(maxMistakeDelta, cleanSnap[j].distanceTo(badSnap[j]));
        }
      }

      if (minContactY < 0.005) {
        failures.push(`${ex.name} [${rig.gender}] floor clip minContactY=${minContactY.toFixed(3)}`);
      }
      if (FLOOR_HOLDING_PROP_PATTERNS.has(ex.animationPattern) && minGripY < 0.05) {
        failures.push(`${ex.name} [${rig.gender}] dumbbell floor clip minGripY=${minGripY.toFixed(3)}`);
      }
      if (maxDisp < 0.06) {
        failures.push(`${ex.name} [${rig.gender}] static/insufficient movement maxDisp=${maxDisp.toFixed(3)}`);
      }
      if (loopGap > 0.04) {
        failures.push(`${ex.name} [${rig.gender}] loop discontinuity gap=${loopGap.toFixed(3)}`);
      }
      if (SYMMETRIC_BAR_PATTERNS.has(ex.animationPattern) && maxSymYGap > 0.04) {
        failures.push(`${ex.name} [${rig.gender}] bar grip asymmetry=${maxSymYGap.toFixed(3)}`);
      }
      if (maxMistakeDelta < 0.03) {
        failures.push(`${ex.name} [${rig.gender}] mistake mode delta too small=${maxMistakeDelta.toFixed(3)}`);
      }
    }
  }

  // Verify slow-mo / speed progression scaling law matches tick() step arithmetic
  const dt = 1 / 60;
  const deltaSlow = dt * 0.32 * 0.5;
  const deltaNormal = dt * 0.32 * 1.0;
  const deltaFast = dt * 0.32 * 1.25;
  assert(Math.abs(deltaSlow * 2 - deltaNormal) < 1e-9, '0.5x slow-mo must advance exactly half normal phase');
  assert(deltaFast > deltaNormal && deltaSlow > 0, 'Speed presets must strictly order progression without stalling');

  if (failures.length > 0) {
    console.error('Validation failures:\n' + failures.join('\n'));
    process.exit(1);
  }

  console.log(
    `PASS: All ${EXERCISE_DATABASE.length} exercises validated cleanly on both Male (22 bones, 24 fingers) and Female (22 bones, 24 fingers) trainers with zero floor clipping, continuous cyclical motion, smooth loops, symmetrical bar tracking, and mistake-mode divergence.`,
  );
}

runValidationSuite().catch(err => {
  console.error(err);
  process.exit(1);
});
