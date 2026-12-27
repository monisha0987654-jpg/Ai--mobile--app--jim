import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { MuscleZoneKey } from '@/lib/exercise-database';

export type TrainerGender = 'male' | 'female';
export type BuildLevel = 'lean' | 'athletic' | 'muscular';
export type VisualStyleMode = 'studio' | 'anatomy' | 'wireframe';

export interface RiggedHumanTrainer {
  root: THREE.Group;
  bones: Record<string, THREE.Object3D>;
  materials: THREE.MeshStandardMaterial[];
  gender: TrainerGender;
}

const BONE_ALIASES: Record<string, string[]> = {
  Hips: ['Hips', 'mixamorig:Hips', 'mixamorigHips'],
  Spine: ['Spine', 'mixamorig:Spine', 'mixamorigSpine'],
  Spine1: ['Spine1', 'mixamorig:Spine1', 'mixamorigSpine1'],
  Spine2: ['Spine2', 'mixamorig:Spine2', 'mixamorigSpine2'],
  Neck: ['Neck', 'mixamorig:Neck', 'mixamorigNeck'],
  Head: ['Head', 'mixamorig:Head', 'mixamorigHead'],
  LeftShoulder: ['LeftShoulder', 'mixamorig:LeftShoulder', 'mixamorigLeftShoulder'],
  LeftArm: ['LeftArm', 'mixamorig:LeftArm', 'mixamorigLeftArm'],
  LeftForeArm: ['LeftForeArm', 'mixamorig:LeftForeArm', 'mixamorigLeftForeArm'],
  LeftHand: ['LeftHand', 'mixamorig:LeftHand', 'mixamorigLeftHand'],
  RightShoulder: ['RightShoulder', 'mixamorig:RightShoulder', 'mixamorigRightShoulder'],
  RightArm: ['RightArm', 'mixamorig:RightArm', 'mixamorigRightArm'],
  RightForeArm: ['RightForeArm', 'mixamorig:RightForeArm', 'mixamorigRightForeArm'],
  RightHand: ['RightHand', 'mixamorig:RightHand', 'mixamorigRightHand'],
  LeftUpLeg: ['LeftUpLeg', 'mixamorig:LeftUpLeg', 'mixamorigLeftUpLeg'],
  LeftLeg: ['LeftLeg', 'mixamorig:LeftLeg', 'mixamorigLeftLeg'],
  LeftFoot: ['LeftFoot', 'mixamorig:LeftFoot', 'mixamorigLeftFoot'],
  RightUpLeg: ['RightUpLeg', 'mixamorig:RightUpLeg', 'mixamorigRightUpLeg'],
  RightLeg: ['RightLeg', 'mixamorig:RightLeg', 'mixamorigRightLeg'],
  RightFoot: ['RightFoot', 'mixamorig:RightFoot', 'mixamorigRightFoot'],
};

const _euler = new THREE.Euler(0, 0, 0, 'XYZ');

function setBoneRot(bones: Record<string, THREE.Object3D>, name: string, rot?: [number, number, number]) {
  const b = bones[name];
  if (!b || !rot) return;
  _euler.set(rot[0], rot[1], rot[2]);
  b.quaternion.setFromEuler(_euler);
}

export async function loadRiggedHumanTrainer(
  gender: TrainerGender,
  _buildLevel: BuildLevel = 'athletic',
  visualMode: VisualStyleMode = 'studio',
): Promise<RiggedHumanTrainer> {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://gstatic.com');
  loader.setDRACOLoader(draco);

  const url = gender === 'female' ? '/models/trainer-female.glb' : '/models/trainer-male.glb';
  const gltf = await loader.loadAsync(url);

  const root = new THREE.Group();
  const model = gltf.scene;

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = 1.72 / Math.max(0.001, size.y);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  root.add(model);

  const rawByName: Record<string, THREE.Object3D> = {};
  const materials: THREE.MeshStandardMaterial[] = [];

  model.traverse((obj) => {
    rawByName[obj.name] = obj;
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std && std.isMeshStandardMaterial) {
          std.roughness = 0.52;
          std.metalness = 0.06;
          std.envMapIntensity = 1.15;
          std.wireframe = visualMode === 'wireframe';
          std.needsUpdate = true;
          materials.push(std);
        }
      });
    }
  });

  const bones: Record<string, THREE.Object3D> = {};
  Object.entries(BONE_ALIASES).forEach(([key, aliases]) => {
    for (const alias of aliases) {
      if (rawByName[alias]) {
        bones[key] = rawByName[alias];
        break;
      }
    }
  });

  return { root, bones, materials, gender };
}

export function applyAnatomicalPose(
  trainer: RiggedHumanTrainer,
  pose: {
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
  },
) {
  const { bones } = trainer;
  trainer.root.position.set(pose.hipPos[0], Math.max(0, pose.hipPos[1] - 0.94), pose.hipPos[2]);

  setBoneRot(bones, 'Hips', pose.pelvisRot);
  setBoneRot(bones, 'Spine', [pose.torsoRot[0] * 0.4, pose.torsoRot[1] * 0.4, pose.torsoRot[2] * 0.4]);
  setBoneRot(bones, 'Spine1', [pose.torsoRot[0] * 0.35, pose.torsoRot[1] * 0.35, pose.torsoRot[2] * 0.35]);
  setBoneRot(bones, 'Spine2', [pose.torsoRot[0] * 0.25, pose.torsoRot[1] * 0.25, pose.torsoRot[2] * 0.25]);
  setBoneRot(bones, 'Head', pose.headRot);

  // Relax arms down from T-pose into natural athletic stance + exercise rotation
  setBoneRot(bones, 'LeftArm', [pose.lShoulder[0], pose.lShoulder[1], pose.lShoulder[2] - 1.25]);
  setBoneRot(bones, 'RightArm', [pose.rShoulder[0], pose.rShoulder[1], pose.rShoulder[2] + 1.25]);
  setBoneRot(bones, 'LeftForeArm', pose.lElbow);
  setBoneRot(bones, 'RightForeArm', pose.rElbow);
  setBoneRot(bones, 'LeftHand', pose.lWrist);
  setBoneRot(bones, 'RightHand', pose.rWrist);

  setBoneRot(bones, 'LeftUpLeg', [pose.lHip[0], pose.lHip[1], Math.PI + pose.lHip[2]]);
  setBoneRot(bones, 'RightUpLeg', [pose.rHip[0], pose.rHip[1], -Math.PI + pose.rHip[2]]);
  setBoneRot(bones, 'LeftLeg', pose.lKnee);
  setBoneRot(bones, 'RightLeg', pose.rKnee);
  setBoneRot(bones, 'LeftFoot', pose.lAnkle);
  setBoneRot(bones, 'RightFoot', pose.rAnkle);

  trainer.root.updateMatrixWorld(true);
}

export function applyRigArmIK(
  _trainer: RiggedHumanTrainer,
  _side: 'left' | 'right',
  _target: THREE.Vector3,
  _pole: THREE.Vector3,
) {
  // Handled cleanly via direct anatomical joint angles in applyAnatomicalPose
}

export function updateMuscleShaderUniforms(
  trainer: RiggedHumanTrainer,
  _primary: MuscleZoneKey[],
  _secondary: MuscleZoneKey[],
  effort: number,
  showOverlay: boolean,
) {
  const glow = showOverlay ? Math.max(0.05, effort * 0.22) : 0;
  trainer.materials.forEach((mat) => {
    mat.emissive.setHex(0x10b981);
    mat.emissiveIntensity = glow;
  });
}
