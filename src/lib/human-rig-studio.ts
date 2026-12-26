import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { MuscleZoneKey } from '@/lib/exercise-database';

export type TrainerGender = 'male' | 'female';
export type BuildLevel = 'lean' | 'athletic' | 'strength';
export type VisualStyleMode = 'natural' | 'anatomy';

export const DEFAULT_DRACO_DECODER_URL =
  'https://www.gstatic.com/draco/versioned/decoders/1.5.6/';

export const DEFAULT_MODEL_URLS: Record<TrainerGender, string> = {
  male: 'https://raw.githubusercontent.com/wass08/r3f-lipsync-tutorial/main/public/models/646d9dcdc8a5f5bddbfac913.glb',
  female: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Michelle.glb',
};

const LOCAL_FALLBACK_URLS: Record<TrainerGender, string> = {
  male: '/models/trainer-male.glb',
  female: '/models/trainer-female.glb',
};

export const ORDERED_MUSCLE_ZONES: MuscleZoneKey[] = [
  'chest',       // 0 -> aMuscleA.x
  'upper_back',  // 1 -> aMuscleA.y
  'lats',        // 2 -> aMuscleA.z
  'core',        // 3 -> aMuscleA.w
  'shoulders',   // 4 -> aMuscleB.x
  'biceps',      // 5 -> aMuscleB.y
  'triceps',     // 6 -> aMuscleB.z
  'forearms',    // 7 -> aMuscleB.w
  'glutes',      // 8 -> aMuscleC.x
  'quads',       // 9 -> aMuscleC.y
  'hamstrings',  // 10 -> aMuscleC.z
  'calves',      // 11 -> aMuscleC.w
];

export interface AnatomicalPoseInput {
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
  effort: number;
  groundFeet?: boolean;
  gripOffset?: boolean;
  allowSubZero?: boolean;
}

type RigBoneKey =
  | 'hips'
  | 'spine'
  | 'spine1'
  | 'spine2'
  | 'neck'
  | 'head'
  | 'lShoulderClav'
  | 'lArm'
  | 'lForeArm'
  | 'lHand'
  | 'rShoulderClav'
  | 'rArm'
  | 'rForeArm'
  | 'rHand'
  | 'lUpLeg'
  | 'lLeg'
  | 'lFoot'
  | 'lToe'
  | 'rUpLeg'
  | 'rLeg'
  | 'rFoot'
  | 'rToe';

/**
 * Normalizes rig bone names across ReadyPlayerMe (`Hips`, `Spine`), Mixamo (`mixamorig:Hips`),
 * and GLTFLoader-sanitized Mixamo (`mixamorigHips`, `mixamorigSpine`, `mixamorigLeftUpLeg`, etc.).
 */
export function normalizeHumanoidBoneName(rawName: string): string {
  return rawName
    .replace(/^mixamorig:?/i, '')
    .replace(/^Armature\|/i, '')
    .replace(/^Character\|/i, '')
    .trim();
}

interface MuscleShaderUniforms {
  uZoneWeights: { value: number[] };
  uZoneColors: { value: THREE.Vector3[] };
  uAnatomyMode: { value: number };
  uOverlayEnabled: { value: number };
}

export interface RiggedHumanTrainer {
  gender: TrainerGender;
  root: THREE.Group;
  modelRoot: THREE.Object3D;
  bones: Partial<Record<RigBoneKey, THREE.Bone>>;
  neutralWorld: Partial<Record<RigBoneKey, THREE.Quaternion>>;
  restHipsPos: THREE.Vector3;
  hipsHeightMeters: number;
  figureHeightMeters: number;
  restLowestFootY: number;
  lHeelLocal: THREE.Vector3;
  rHeelLocal: THREE.Vector3;
  lToeLocal: THREE.Vector3;
  rToeLocal: THREE.Vector3;
  shoulderSpanX: number;
  upperArmLen: number;
  forearmGripLen: number;
  gripAnchorL: THREE.Object3D;
  gripAnchorR: THREE.Object3D;
  barBackAnchor: THREE.Object3D;
  fingerBonesL: Array<{ bone: THREE.Bone; restQuat: THREE.Quaternion }>;
  fingerBonesR: Array<{ bone: THREE.Bone; restQuat: THREE.Quaternion }>;
  uniforms: MuscleShaderUniforms;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  dispose: () => void;
}

// Enable Three.js built-in network cache alongside our in-memory parsed ArrayBuffer cache
THREE.Cache.enabled = true;

let sharedDracoLoader: DRACOLoader | null = null;
let sharedDracoPath = '';
const glbBufferCache = new Map<string, Promise<ArrayBuffer>>();

function getConfiguredGLTFLoader(dracoDecoderUrl: string): GLTFLoader {
  if (!sharedDracoLoader || sharedDracoPath !== dracoDecoderUrl) {
    sharedDracoLoader?.dispose();
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath(dracoDecoderUrl);
    sharedDracoLoader.preload();
    sharedDracoPath = dracoDecoderUrl;
  }
  const loader = new GLTFLoader();
  loader.setCrossOrigin('anonymous');
  loader.setDRACOLoader(sharedDracoLoader);
  return loader;
}

async function fetchGlbArrayBuffer(url: string, timeoutMs = 12000): Promise<ArrayBuffer> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { mode: 'cors', signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} loading ${url}`);
    }
    return await res.arrayBuffer();
  } finally {
    window.clearTimeout(timer);
  }
}

async function getCachedGlbBuffer(
  primaryUrl: string,
  fallbackUrl: string,
): Promise<ArrayBuffer> {
  const cacheKey = `${primaryUrl}|${fallbackUrl}`;
  let pending = glbBufferCache.get(cacheKey);
  if (!pending) {
    pending = (async () => {
      try {
        return await fetchGlbArrayBuffer(primaryUrl);
      } catch {
        return await fetchGlbArrayBuffer(fallbackUrl, 15000);
      }
    })().catch(err => {
      glbBufferCache.delete(cacheKey);
      throw err;
    });
    glbBufferCache.set(cacheKey, pending);
  }
  return pending;
}

// Scratch math objects for zero per-frame allocations
const _qPelvis = new THREE.Quaternion();
const _qTorso = new THREE.Quaternion();
const _qHead = new THREE.Quaternion();
const _qSpine = new THREE.Quaternion();
const _qSpine1 = new THREE.Quaternion();
const _qLClav = new THREE.Quaternion();
const _qRClav = new THREE.Quaternion();
const _qLArm = new THREE.Quaternion();
const _qLFore = new THREE.Quaternion();
const _qLHand = new THREE.Quaternion();
const _qRArm = new THREE.Quaternion();
const _qRFore = new THREE.Quaternion();
const _qRHand = new THREE.Quaternion();
const _qLUpLeg = new THREE.Quaternion();
const _qLLeg = new THREE.Quaternion();
const _qLFoot = new THREE.Quaternion();
const _qRUpLeg = new THREE.Quaternion();
const _qRLeg = new THREE.Quaternion();
const _qRFoot = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _qTwist = new THREE.Quaternion();
const _qParent = new THREE.Quaternion();
const _qDesired = new THREE.Quaternion();
const _qFingerCurl = new THREE.Quaternion();
const _fingerEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _vF = new THREE.Vector3();
const _ikS = new THREE.Vector3();
const _ikD = new THREE.Vector3();
const _ikU = new THREE.Vector3();
const _ikN = new THREE.Vector3();
const _ikE = new THREE.Vector3();
const _ikUArm = new THREE.Vector3();
const _ikUFore = new THREE.Vector3();
const _ikX = new THREE.Vector3();
const _ikY = new THREE.Vector3();
const _ikZ = new THREE.Vector3();
const _ikM = new THREE.Matrix4();
const _ikQArm = new THREE.Quaternion();
const _ikQFore = new THREE.Quaternion();
const _ikQHand = new THREE.Quaternion();
const _downVec = new THREE.Vector3(0, -1, 0);

function createAthleticApparelTextures(kind: 'top' | 'bottom'): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (aCtx && bCtx) {
    const grad = aCtx.createLinearGradient(0, 0, 0, size);
    if (kind === 'top') {
      grad.addColorStop(0, '#1e242e');
      grad.addColorStop(0.5, '#191e27');
      grad.addColorStop(1, '#141820');
    } else {
      grad.addColorStop(0, '#14171f');
      grad.addColorStop(1, '#0d1016');
    }
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, size, size);

    // Performance compression knit weave micro-pattern
    const step = 4;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const odd = ((x + y) / step) % 2 === 0;
        aCtx.fillStyle = odd ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.22)';
        aCtx.fillRect(x, y, step - 1, step - 1);
        bCtx.fillStyle = odd ? 'rgb(146,146,146)' : 'rgb(110,110,110)';
        bCtx.fillRect(x, y, step - 1, step - 1);
      }
    }

    // Subtle emerald flatlock athletic seam trim
    aCtx.fillStyle = kind === 'top' ? 'rgba(16, 185, 129, 0.38)' : 'rgba(16, 185, 129, 0.24)';
    aCtx.fillRect(0, 0, 3, size);
    aCtx.fillRect(size - 3, 0, 3, size);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 4);

  return { map, bumpMap };
}

function createUniforms(): MuscleShaderUniforms {
  const weights = new Array<number>(12).fill(0);
  const colors = Array.from({ length: 12 }, () => new THREE.Vector3(0.063, 0.725, 0.506));
  return {
    uZoneWeights: { value: weights },
    uZoneColors: { value: colors },
    uAnatomyMode: { value: 0 },
    uOverlayEnabled: { value: 1 },
  };
}

function injectMuscleShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: MuscleShaderUniforms,
): void {
  mat.customProgramCacheKey = () => `${mat.type}-transform-glb-muscle-v4`;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uZoneWeights = uniforms.uZoneWeights;
    shader.uniforms.uZoneColors = uniforms.uZoneColors;
    shader.uniforms.uAnatomyMode = uniforms.uAnatomyMode;
    shader.uniforms.uOverlayEnabled = uniforms.uOverlayEnabled;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aMuscleA;
        attribute vec4 aMuscleB;
        attribute vec4 aMuscleC;
        varying vec4 vMuscleA;
        varying vec4 vMuscleB;
        varying vec4 vMuscleC;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMuscleA = aMuscleA;
        vMuscleB = aMuscleB;
        vMuscleC = aMuscleC;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec4 vMuscleA;
        varying vec4 vMuscleB;
        varying vec4 vMuscleC;
        uniform float uZoneWeights[12];
        uniform vec3 uZoneColors[12];
        uniform float uAnatomyMode;
        uniform float uOverlayEnabled;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float m0 = vMuscleA.x * uZoneWeights[0];
        float m1 = vMuscleA.y * uZoneWeights[1];
        float m2 = vMuscleA.z * uZoneWeights[2];
        float m3 = vMuscleA.w * uZoneWeights[3];
        float m4 = vMuscleB.x * uZoneWeights[4];
        float m5 = vMuscleB.y * uZoneWeights[5];
        float m6 = vMuscleB.z * uZoneWeights[6];
        float m7 = vMuscleB.w * uZoneWeights[7];
        float m8 = vMuscleC.x * uZoneWeights[8];
        float m9 = vMuscleC.y * uZoneWeights[9];
        float m10 = vMuscleC.z * uZoneWeights[10];
        float m11 = vMuscleC.w * uZoneWeights[11];

        float sumW = m0 + m1 + m2 + m3 + m4 + m5 + m6 + m7 + m8 + m9 + m10 + m11;
        float maxW = max(
          max(max(m0, m1), max(m2, m3)),
          max(max(max(m4, m5), max(m6, m7)), max(max(m8, m9), max(m10, m11)))
        );

        vec3 blendedHighlight =
          uZoneColors[0] * m0 +
          uZoneColors[1] * m1 +
          uZoneColors[2] * m2 +
          uZoneColors[3] * m3 +
          uZoneColors[4] * m4 +
          uZoneColors[5] * m5 +
          uZoneColors[6] * m6 +
          uZoneColors[7] * m7 +
          uZoneColors[8] * m8 +
          uZoneColors[9] * m9 +
          uZoneColors[10] * m10 +
          uZoneColors[11] * m11;

        vec3 activeColor = sumW > 0.0001 ? blendedHighlight / sumW : vec3(0.0);
        float activation = clamp(maxW, 0.0, 1.0) * uOverlayEnabled;

        if (uAnatomyMode > 0.5) {
          float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 darkSlate = mix(diffuseColor.rgb, vec3(luma * 0.44), 0.72) * 0.78;
          diffuseColor.rgb = mix(darkSlate, activeColor * 1.12, clamp(activation * 0.85, 0.0, 0.88));
          totalEmissiveRadiance += activeColor * (activation * 0.52);
        } else if (activation > 0.005) {
          diffuseColor.rgb = mix(diffuseColor.rgb, activeColor, clamp(activation * 0.36, 0.0, 0.44));
          totalEmissiveRadiance += activeColor * (activation * 0.24);
        }`,
      );
  };
  mat.needsUpdate = true;
}

function setBoneWorldOrientation(
  bone: THREE.Bone | undefined,
  neutralWorld: THREE.Quaternion | undefined,
  qPoseWorld: THREE.Quaternion,
): void {
  if (!bone || !neutralWorld || !bone.parent) return;
  bone.parent.updateWorldMatrix(true, false);
  bone.parent.getWorldQuaternion(_qParent);
  _qDesired.copy(qPoseWorld).multiply(neutralWorld);
  bone.quaternion.copy(_qParent.invert().multiply(_qDesired));
}

function alignBoneVectorToWorldDir(
  bone: THREE.Bone | undefined,
  childPos: THREE.Vector3,
  targetWorldDir: THREE.Vector3,
  root: THREE.Object3D,
): void {
  if (!bone || !bone.parent) return;
  root.updateMatrixWorld(true);
  const bonePos = new THREE.Vector3();
  bone.getWorldPosition(bonePos);
  const currentDir = childPos.clone().sub(bonePos);
  if (currentDir.lengthSq() < 1e-6) return;
  currentDir.normalize();

  const qRot = new THREE.Quaternion().setFromUnitVectors(currentDir, targetWorldDir);
  const parentWorld = new THREE.Quaternion();
  const currWorld = new THREE.Quaternion();
  bone.parent.getWorldQuaternion(parentWorld);
  bone.getWorldQuaternion(currWorld);
  bone.quaternion.copy(parentWorld.invert().multiply(qRot.multiply(currWorld)));
  root.updateMatrixWorld(true);
}

const BONE_NAME_LOOKUP: Record<string, RigBoneKey> = {
  hips: 'hips',
  pelvis: 'hips',
  spine: 'spine',
  spine1: 'spine1',
  spine2: 'spine2',
  chest: 'spine2',
  neck: 'neck',
  head: 'head',
  leftshoulder: 'lShoulderClav',
  leftclavicle: 'lShoulderClav',
  leftarm: 'lArm',
  leftupperarm: 'lArm',
  leftforearm: 'lForeArm',
  leftlowerarm: 'lForeArm',
  lefthand: 'lHand',
  rightshoulder: 'rShoulderClav',
  rightclavicle: 'rShoulderClav',
  rightarm: 'rArm',
  rightupperarm: 'rArm',
  rightforearm: 'rForeArm',
  rightlowerarm: 'rForeArm',
  righthand: 'rHand',
  leftupleg: 'lUpLeg',
  leftthigh: 'lUpLeg',
  leftleg: 'lLeg',
  leftshin: 'lLeg',
  leftfoot: 'lFoot',
  lefttoebase: 'lToe',
  rightupleg: 'rUpLeg',
  rightthigh: 'rUpLeg',
  rightleg: 'rLeg',
  rightshin: 'rLeg',
  rightfoot: 'rFoot',
  righttoebase: 'rToe',
};

function tagSkinnedMeshMuscleAttributes(
  mesh: THREE.SkinnedMesh,
  hipsHeightWorld: number,
  modelRoot: THREE.Object3D,
): void {
  const geo = mesh.geometry;
  const posAttr = geo.attributes.position;
  const skinIdx = geo.attributes.skinIndex;
  const skinW = geo.attributes.skinWeight;
  const count = posAttr.count;

  const mA = new Float32Array(count * 4);
  const mB = new Float32Array(count * 4);
  const mC = new Float32Array(count * 4);

  const meshName = mesh.name.toLowerCase();
  const skipWholeMesh =
    meshName.includes('eye') ||
    meshName.includes('teeth') ||
    meshName.includes('hair');

  if (!skipWholeMesh && skinIdx && skinW && mesh.skeleton) {
    const bones = mesh.skeleton.bones;
    const vWorld = new THREE.Vector3();
    const rootInv = modelRoot.matrixWorld.clone().invert();

    for (let i = 0; i < count; i++) {
      // Pick strongest bone driving this vertex
      let bestBoneIdx = Math.round(skinIdx.getX(i));
      let bestW = skinW.getX(i);
      const wy = skinW.getY(i);
      const wz = skinW.getZ(i);
      const ww = skinW.getW(i);
      if (wy > bestW) {
        bestW = wy;
        bestBoneIdx = Math.round(skinIdx.getY(i));
      }
      if (wz > bestW) {
        bestW = wz;
        bestBoneIdx = Math.round(skinIdx.getZ(i));
      }
      if (ww > bestW) {
        bestBoneIdx = Math.round(skinIdx.getW(i));
      }

      const bone = bones[bestBoneIdx];
      const norm = bone ? normalizeHumanoidBoneName(bone.name).toLowerCase() : '';

      // Keep face, neck, hands, and shoes cleanly natural
      if (
        !norm ||
        norm.includes('head') ||
        norm.includes('eye') ||
        norm.includes('neck') ||
        norm.includes('hand') ||
        norm.includes('thumb') ||
        norm.includes('index') ||
        norm.includes('middle') ||
        norm.includes('ring') ||
        norm.includes('pinky') ||
        norm.includes('foot') ||
        norm.includes('toe')
      ) {
        continue;
      }

      mesh.getVertexPosition(i, vWorld);
      vWorld.applyMatrix4(mesh.matrixWorld).applyMatrix4(rootInv);
      const vx = vWorld.x;
      const vy = vWorld.y;
      const vz = vWorld.z;
      const off = i * 4;

      if (norm === 'spine2') {
        if (vz >= 0.015) {
          mA[off] = 1.0; // chest
        } else if (vz <= -0.02) {
          mA[off + 1] = vy > hipsHeightWorld + 0.34 ? 1.0 : 0.45; // upper_back
          mA[off + 2] = Math.abs(vx) > 0.07 ? 0.95 : 0.6; // lats
        } else {
          mA[off + 2] = 0.75; // lats
        }
      } else if (norm === 'spine1' || norm === 'spine') {
        if (vz >= 0.02) {
          mA[off + 3] = 1.0; // core
        } else {
          mA[off + 2] = 0.7; // lats / mid back
          mA[off + 1] = 0.4; // upper_back
        }
      } else if (norm === 'leftshoulder' || norm === 'rightshoulder') {
        mB[off] = 0.85; // shoulders
        if (vz < -0.01) mA[off + 1] = 0.75; // upper_back traps
      } else if (norm === 'leftarm' || norm === 'rightarm') {
        // Upper half near deltoid cap -> shoulders, lower -> biceps/triceps
        if (vy > hipsHeightWorld + 0.36) {
          mB[off] = 1.0; // shoulders
        } else if (vz >= 0) {
          mB[off + 1] = 1.0; // biceps
        } else {
          mB[off + 2] = 1.0; // triceps
        }
      } else if (norm === 'leftforearm' || norm === 'rightforearm') {
        mB[off + 3] = 1.0; // forearms
      } else if (norm === 'hips') {
        if (vz < -0.02) {
          mC[off] = 1.0; // glutes
        } else if (vz > 0.03) {
          mA[off + 3] = 0.75; // lower abs core
        }
      } else if (norm === 'leftupleg' || norm === 'rightupleg') {
        if (vy > hipsHeightWorld - 0.14 && vz < -0.025) {
          mC[off] = 0.95; // glutes
        } else if (vz >= 0) {
          mC[off + 1] = 1.0; // quads
        } else {
          mC[off + 2] = 1.0; // hamstrings
        }
      } else if (norm === 'leftleg' || norm === 'rightleg') {
        mC[off + 3] = 1.0; // calves
      }
    }
  }

  geo.setAttribute('aMuscleA', new THREE.BufferAttribute(mA, 4));
  geo.setAttribute('aMuscleB', new THREE.BufferAttribute(mB, 4));
  geo.setAttribute('aMuscleC', new THREE.BufferAttribute(mC, 4));
}

/**
 * Loads a real rigged humanoid `.glb` trainer model using Three.js `GLTFLoader` + `DRACOLoader`,
 * caches downloaded binary buffers in memory so Male <-> Female switches are instant,
 * canonicalizes skeletal bind orientations across Mixamo and ReadyPlayerMe rigs,
 * configures lifelike PBR shadows/IBL/muscle shaders, and returns a unified `RiggedHumanTrainer`.
 */
export async function loadRiggedHumanTrainer(
  gender: TrainerGender,
  enableShadows: boolean,
  modelUrl?: string,
  dracoDecoderUrl: string = DEFAULT_DRACO_DECODER_URL,
): Promise<RiggedHumanTrainer> {
  const primaryUrl = modelUrl ?? DEFAULT_MODEL_URLS[gender];
  const fallbackUrl = LOCAL_FALLBACK_URLS[gender];
  const loader = getConfiguredGLTFLoader(dracoDecoderUrl);

  const arrayBuffer = await getCachedGlbBuffer(primaryUrl, fallbackUrl);
  const gltf = await new Promise<GLTF>((resolve, reject) => {
    loader.parse(arrayBuffer.slice(0), '', resolve, reject);
  });

  const modelRoot = gltf.scene;
  const root = new THREE.Group();
  root.name = `RiggedGLBTrainer_${gender}`;
  root.add(modelRoot);

  const uniforms = createUniforms();
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  const bones: Partial<Record<RigBoneKey, THREE.Bone>> = {};
  const fingerBonesL: Array<{ bone: THREE.Bone; restQuat: THREE.Quaternion }> = [];
  const fingerBonesR: Array<{ bone: THREE.Bone; restQuat: THREE.Quaternion }> = [];

  // Traverse scene graph to index skeletal bones & prepare PBR materials
  modelRoot.traverse(obj => {
    if ((obj as THREE.Bone).isBone) {
      const bone = obj as THREE.Bone;
      const norm = normalizeHumanoidBoneName(bone.name);
      const lower = norm.toLowerCase();
      const mapped = BONE_NAME_LOOKUP[lower];
      if (mapped && !bones[mapped]) {
        bones[mapped] = bone;
      }

      if (/^LeftHand(Index|Middle|Ring|Pinky)[123]$/i.test(norm)) {
        fingerBonesL.push({ bone, restQuat: bone.quaternion.clone() });
      } else if (/^RightHand(Index|Middle|Ring|Pinky)[123]$/i.test(norm)) {
        fingerBonesR.push({ bone, restQuat: bone.quaternion.clone() });
      }
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = enableShadows;
      mesh.receiveShadow = enableShadows;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
        skinnedMeshes.push(mesh as THREE.SkinnedMesh);
      }
      if (mesh.geometry && !geometries.includes(mesh.geometry)) {
        geometries.push(mesh.geometry);
      }

      const upgradeToGymStandardMaterial = (rawMat: THREE.Material): THREE.Material => {
        if (!(rawMat instanceof THREE.MeshStandardMaterial)) {
          const cloned = rawMat.clone();
          materials.push(cloned);
          return cloned;
        }

        const matKey = (rawMat.name || '').toLowerCase();
        const std = new THREE.MeshStandardMaterial({
          name: rawMat.name,
          color: rawMat.color.clone(),
          map: rawMat.map,
          normalMap: rawMat.normalMap,
          normalScale: rawMat.normalScale ? rawMat.normalScale.clone() : new THREE.Vector2(1, 1),
          aoMap: rawMat.aoMap,
          aoMapIntensity: rawMat.aoMapIntensity,
          emissive: rawMat.emissive.clone(),
          emissiveMap: rawMat.emissiveMap,
          emissiveIntensity: rawMat.emissiveIntensity,
          transparent: rawMat.transparent,
          opacity: rawMat.opacity,
          alphaTest: rawMat.alphaTest,
          side: rawMat.side,
          roughness: 0.55,
          metalness: 0.0,
          envMapIntensity: 0.85,
        });

        if (matKey.includes('eye')) {
          std.roughness = 0.14;
          std.metalness = 0.0;
          std.envMapIntensity = 1.05;
        } else if (matKey.includes('teeth')) {
          std.roughness = 0.25;
          std.metalness = 0.0;
        } else if (matKey.includes('hair')) {
          std.roughness = 0.72;
          std.metalness = 0.02;
        } else if (matKey.includes('outfit_top')) {
          // Modern fitted charcoal athletic compression top
          const { map, bumpMap } = createAthleticApparelTextures('top');
          rawMat.map?.dispose();
          rawMat.normalMap?.dispose();
          std.map = map;
          std.normalMap = null;
          std.bumpMap = bumpMap;
          std.bumpScale = 0.008;
          std.color.setHex(0xffffff);
          std.roughness = 0.55;
          std.metalness = 0.04;
        } else if (matKey.includes('outfit_bottom')) {
          // Fitted matte obsidian shorts / compression leggings
          const { map, bumpMap } = createAthleticApparelTextures('bottom');
          rawMat.map?.dispose();
          rawMat.normalMap?.dispose();
          std.map = map;
          std.normalMap = null;
          std.bumpMap = bumpMap;
          std.bumpScale = 0.006;
          std.color.setHex(0xffffff);
          std.roughness = 0.55;
          std.metalness = 0.03;
        } else if (matKey.includes('footwear')) {
          // Clean athletic sneakers
          std.roughness = 0.45;
          std.metalness = 0.05;
          std.color.setHex(0xe2e8f0);
        } else if (matKey.includes('skin') || matKey.includes('body') || matKey.includes('ch03')) {
          // Smooth lifelike skin and fitted sportswear shading (0.55 roughness, zero metallic shine)
          std.roughness = 0.55;
          std.metalness = 0.0;
          std.color.setHex(0xf8fafc);
        } else {
          std.roughness = 0.55;
          std.metalness = 0.02;
        }

        // Discard raw GLB metallic/roughness atlas maps that cause plastic or metallic sheen
        rawMat.roughnessMap?.dispose();
        rawMat.metalnessMap?.dispose();
        injectMuscleShader(std, uniforms);
        rawMat.dispose();
        materials.push(std);
        return std;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(upgradeToGymStandardMaterial);
      } else if (mesh.material) {
        mesh.material = upgradeToGymStandardMaterial(mesh.material);
      }
    }
  });

  // Ensure initial bind matrices are up to date, compute figure bounds from actual SkinnedMesh vertices
  root.updateMatrixWorld(true);
  const measureFigureBounds = (): { minY: number; maxY: number } => {
    let minY = Infinity;
    let maxY = -Infinity;
    const vTmp = new THREE.Vector3();
    for (const sm of skinnedMeshes) {
      const posAttr = sm.geometry.attributes.position;
      if (!posAttr) continue;
      const stride = Math.max(1, Math.floor(posAttr.count / 1200));
      for (let i = 0; i < posAttr.count; i += stride) {
        sm.getVertexPosition(i, vTmp);
        vTmp.applyMatrix4(sm.matrixWorld);
        if (vTmp.y < minY) minY = vTmp.y;
        if (vTmp.y > maxY) maxY = vTmp.y;
      }
    }
    if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
      const b = new THREE.Box3().setFromObject(modelRoot);
      return { minY: b.min.y, maxY: b.max.y };
    }
    return { minY, maxY };
  };

  const initialBounds = measureFigureBounds();
  const rawHeight = Math.max(0.5, initialBounds.maxY - initialBounds.minY);
  const targetHeight = gender === 'male' ? 1.78 : 1.68;
  const scaleFactor = targetHeight / rawHeight;
  modelRoot.scale.multiplyScalar(scaleFactor);
  root.updateMatrixWorld(true);

  const scaledBounds = measureFigureBounds();
  modelRoot.position.y -= scaledBounds.minY;
  root.updateMatrixWorld(true);

  // Measure world hips height in rest pose BEFORE arm canonicalization
  const restHipsPos = new THREE.Vector3(0, 0.94, 0);
  if (bones.hips) {
    bones.hips.getWorldPosition(restHipsPos);
  }

  // Tag anatomical muscle weights on each SkinnedMesh before rotating arms
  for (const sm of skinnedMeshes) {
    tagSkinnedMeshMuscleAttributes(sm, restHipsPos.y, modelRoot);
  }

  // Canonicalize arms from T-pose (Mixamo Michelle) or A-pose (ReadyPlayerMe) straight down along (0, -1, 0)
  // so [0, 0, 0] pose angles behave identically across both skeletons.
  const childPos = new THREE.Vector3();
  if (bones.lArm && bones.lForeArm) {
    bones.lForeArm.getWorldPosition(childPos);
    alignBoneVectorToWorldDir(bones.lArm, childPos, _downVec, root);
  }
  if (bones.lForeArm && bones.lHand) {
    bones.lHand.getWorldPosition(childPos);
    alignBoneVectorToWorldDir(bones.lForeArm, childPos, _downVec, root);
  }
  if (bones.rArm && bones.rForeArm) {
    bones.rForeArm.getWorldPosition(childPos);
    alignBoneVectorToWorldDir(bones.rArm, childPos, _downVec, root);
  }
  if (bones.rForeArm && bones.rHand) {
    bones.rHand.getWorldPosition(childPos);
    alignBoneVectorToWorldDir(bones.rForeArm, childPos, _downVec, root);
  }
  if (bones.lHand && fingerBonesL.length > 0) {
    const mid = fingerBonesL.find(f => /Middle1/i.test(f.bone.name)) ?? fingerBonesL[0];
    mid.bone.getWorldPosition(childPos);
    alignBoneVectorToWorldDir(bones.lHand, childPos, _downVec, root);
  }
  if (bones.rHand && fingerBonesR.length > 0) {
    const mid = fingerBonesR.find(f => /Middle1/i.test(f.bone.name)) ?? fingerBonesR[0];
    mid.bone.getWorldPosition(childPos);
    alignBoneVectorToWorldDir(bones.rHand, childPos, _downVec, root);
  }

  root.updateMatrixWorld(true);

  // Record canonical neutral world quaternions for every mapped bone
  const neutralWorld: Partial<Record<RigBoneKey, THREE.Quaternion>> = {};
  (Object.keys(bones) as RigBoneKey[]).forEach(key => {
    const b = bones[key];
    if (b) {
      const q = new THREE.Quaternion();
      b.getWorldQuaternion(q);
      neutralWorld[key] = q;
    }
  });

  // Measure canonical shoulder span, arm lengths, and foot outsole clearance
  const pArmL = new THREE.Vector3();
  const pArmR = new THREE.Vector3();
  const pForeL = new THREE.Vector3();
  const pHandL = new THREE.Vector3();
  bones.lArm?.getWorldPosition(pArmL);
  bones.rArm?.getWorldPosition(pArmR);
  bones.lForeArm?.getWorldPosition(pForeL);
  bones.lHand?.getWorldPosition(pHandL);

  const shoulderSpanX = bones.lArm && bones.rArm ? Math.abs(pArmL.x - pArmR.x) * 0.5 : 0.175;
  const upperArmLen = bones.lArm && bones.lForeArm ? pArmL.distanceTo(pForeL) : 0.28;
  const forearmLen = bones.lForeArm && bones.lHand ? pForeL.distanceTo(pHandL) : 0.24;
  const palmGripOffsetDist = 0.068;
  const forearmGripLen = forearmLen + palmGripOffsetDist;

  // Attach world-accurate equipment grip anchors to hands (positioned distally down local palm vector)
  const attachGripAnchor = (handBone: THREE.Bone | undefined, name: string): THREE.Object3D => {
    const anchor = new THREE.Object3D();
    anchor.name = name;
    if (handBone) {
      const qHandInv = new THREE.Quaternion();
      handBone.getWorldQuaternion(qHandInv);
      qHandInv.invert();
      const localDown = new THREE.Vector3(0, -palmGripOffsetDist, 0).applyQuaternion(qHandInv);
      // Compensate parent bone scale (e.g. Mixamo Character 0.01 scale)
      const wScale = new THREE.Vector3(1, 1, 1);
      handBone.getWorldScale(wScale);
      anchor.position.set(
        localDown.x / Math.max(1e-4, wScale.x),
        localDown.y / Math.max(1e-4, wScale.y),
        localDown.z / Math.max(1e-4, wScale.z),
      );
      handBone.add(anchor);
    } else {
      root.add(anchor);
    }
    return anchor;
  };

  const gripAnchorL = attachGripAnchor(bones.lHand, 'GripAnchorL');
  const gripAnchorR = attachGripAnchor(bones.rHand, 'GripAnchorR');

  // Attach barbell back-squat rack anchor behind upper spine / traps
  const barBackAnchor = new THREE.Object3D();
  barBackAnchor.name = 'BarBackAnchor';
  if (bones.spine2) {
    const qSpInv = new THREE.Quaternion();
    bones.spine2.getWorldQuaternion(qSpInv);
    qSpInv.invert();
    const localBack = new THREE.Vector3(0, 0.08, -0.105).applyQuaternion(qSpInv);
    const wScale = new THREE.Vector3(1, 1, 1);
    bones.spine2.getWorldScale(wScale);
    barBackAnchor.position.set(
      localBack.x / Math.max(1e-4, wScale.x),
      localBack.y / Math.max(1e-4, wScale.y),
      localBack.z / Math.max(1e-4, wScale.z),
    );
    bones.spine2.add(barBackAnchor);
  } else {
    root.add(barBackAnchor);
  }

  // Compute exact bone-local heel and forefoot outsole points in canonical pose (y = 0 floor)
  // so any GLB bone orientation stays flush on floor across squats, lunges, calf raises & planks.
  const toFootLocal = (
    bone: THREE.Bone | undefined,
    worldOffsetZ: number,
    fallback: THREE.Vector3,
  ): THREE.Vector3 => {
    if (!bone) return fallback;
    const p = new THREE.Vector3();
    bone.getWorldPosition(p);
    p.y = 0;
    p.z += worldOffsetZ;
    bone.worldToLocal(p);
    return p;
  };
  const lHeelLocal = toFootLocal(bones.lFoot, -0.04, new THREE.Vector3(0, -0.09, 0));
  const rHeelLocal = toFootLocal(bones.rFoot, -0.04, new THREE.Vector3(0, -0.09, 0));
  const lToeLocal = toFootLocal(bones.lToe, 0.035, new THREE.Vector3(0, -0.02, 0));
  const rToeLocal = toFootLocal(bones.rToe, 0.035, new THREE.Vector3(0, -0.02, 0));

  const finalBounds = measureFigureBounds();

  return {
    gender,
    root,
    modelRoot,
    bones,
    neutralWorld,
    restHipsPos: restHipsPos.clone(),
    hipsHeightMeters: restHipsPos.y,
    figureHeightMeters: Math.max(1.4, finalBounds.maxY - finalBounds.minY),
    restLowestFootY: finalBounds.minY,
    lHeelLocal,
    rHeelLocal,
    lToeLocal,
    rToeLocal,
    shoulderSpanX,
    upperArmLen,
    forearmGripLen,
    gripAnchorL,
    gripAnchorR,
    barBackAnchor,
    fingerBonesL,
    fingerBonesR,
    uniforms,
    materials,
    geometries,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) {
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.normalMap?.dispose();
        std.bumpMap?.dispose();
        std.roughnessMap?.dispose();
        std.metalnessMap?.dispose();
        std.aoMap?.dispose();
        m.dispose();
      }
    },
  };
}

/**
 * Traverses & drives the loaded `.glb` SkinnedMesh skeleton for all gym & bodyweight exercises,
 * breathing, grip finger curl, and automatic floor contact preservation.
 */
export function applyAnatomicalPose(
  rig: RiggedHumanTrainer,
  pose: AnatomicalPoseInput,
  buildLevel: BuildLevel,
): void {
  const { bones, neutralWorld } = rig;

  // Athletic build frame modulation + subtle chest breathing & balanced torso proportions
  const frameFactor = buildLevel === 'lean' ? 0.95 : buildLevel === 'strength' ? 1.07 : 1.0;
  const breathAmt = pose.breath ?? 0;
  const torsoExtendY = rig.gender === 'female' ? 1.035 : 1.0;
  const upperTaperX = rig.gender === 'male' ? 1.035 : 1.015;
  rig.root.scale.set(1, 1, 1);
  if (bones.spine1) {
    bones.spine1.scale.set(frameFactor, torsoExtendY, 0.98 + (frameFactor - 1.0) * 0.55);
  }
  const chestScaleX = upperTaperX * (1 + (frameFactor - 1) * 1.1) + breathAmt * 0.018;
  const chestScaleZ = 1 + (frameFactor - 1) * 0.75 + breathAmt * 0.024;
  if (bones.spine2) {
    bones.spine2.scale.set(chestScaleX, torsoExtendY, chestScaleZ);
  }
  if (bones.neck) {
    bones.neck.scale.set(1 / chestScaleX, 1 / torsoExtendY, 1 / chestScaleZ);
  }

  // Pelvis -> Spine -> Spine1 -> Spine2 -> Head
  _euler.set(pose.pelvisRot[0], pose.pelvisRot[1], pose.pelvisRot[2], 'XYZ');
  _qPelvis.setFromEuler(_euler);
  setBoneWorldOrientation(bones.hips, neutralWorld.hips, _qPelvis);

  _euler.set(pose.torsoRot[0] - breathAmt * 0.022, pose.torsoRot[1], pose.torsoRot[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qTorso.copy(_qPelvis).multiply(_qDelta);
  _qSpine.copy(_qPelvis).slerp(_qTorso, 0.35);
  _qSpine1.copy(_qPelvis).slerp(_qTorso, 0.7);
  setBoneWorldOrientation(bones.spine, neutralWorld.spine, _qSpine);
  setBoneWorldOrientation(bones.spine1, neutralWorld.spine1, _qSpine1);
  setBoneWorldOrientation(bones.spine2, neutralWorld.spine2, _qTorso);

  _euler.set(pose.headRot[0], pose.headRot[1], pose.headRot[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qHead.copy(_qTorso).multiply(_qDelta);
  setBoneWorldOrientation(bones.head, neutralWorld.head, _qHead);

  // Clavicles
  if (bones.lShoulderClav && neutralWorld.lShoulderClav) {
    const cL = pose.lClavicle;
    _euler.set(cL ? cL[0] : 0, cL ? cL[1] : 0, cL ? cL[2] : 0, 'XYZ');
    _qDelta.setFromEuler(_euler);
    _qLClav.copy(_qTorso).multiply(_qDelta);
    setBoneWorldOrientation(bones.lShoulderClav, neutralWorld.lShoulderClav, _qLClav);
  }
  if (bones.rShoulderClav && neutralWorld.rShoulderClav) {
    const cR = pose.rClavicle;
    _euler.set(cR ? cR[0] : 0, cR ? cR[1] : 0, cR ? cR[2] : 0, 'XYZ');
    _qDelta.setFromEuler(_euler);
    _qRClav.copy(_qTorso).multiply(_qDelta);
    setBoneWorldOrientation(bones.rShoulderClav, neutralWorld.rShoulderClav, _qRClav);
  }

  // Arms
  _euler.set(pose.lShoulder[0], pose.lShoulder[1], pose.lShoulder[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qLArm.copy(_qTorso).multiply(_qDelta);
  setBoneWorldOrientation(bones.lArm, neutralWorld.lArm, _qLArm);

  _euler.set(pose.lElbow[0], pose.lElbow[1], pose.lElbow[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qLFore.copy(_qLArm).multiply(_qDelta);
  if (pose.lForeArmTwist) {
    _euler.set(0, pose.lForeArmTwist, 0, 'XYZ');
    _qTwist.setFromEuler(_euler);
    _qLFore.multiply(_qTwist);
  }
  setBoneWorldOrientation(bones.lForeArm, neutralWorld.lForeArm, _qLFore);

  _euler.set(pose.lWrist[0], pose.lWrist[1], pose.lWrist[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qLHand.copy(_qLFore).multiply(_qDelta);
  setBoneWorldOrientation(bones.lHand, neutralWorld.lHand, _qLHand);

  _euler.set(pose.rShoulder[0], pose.rShoulder[1], pose.rShoulder[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qRArm.copy(_qTorso).multiply(_qDelta);
  setBoneWorldOrientation(bones.rArm, neutralWorld.rArm, _qRArm);

  _euler.set(pose.rElbow[0], pose.rElbow[1], pose.rElbow[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qRFore.copy(_qRArm).multiply(_qDelta);
  if (pose.rForeArmTwist) {
    _euler.set(0, pose.rForeArmTwist, 0, 'XYZ');
    _qTwist.setFromEuler(_euler);
    _qRFore.multiply(_qTwist);
  }
  setBoneWorldOrientation(bones.rForeArm, neutralWorld.rForeArm, _qRFore);

  _euler.set(pose.rWrist[0], pose.rWrist[1], pose.rWrist[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qRHand.copy(_qRFore).multiply(_qDelta);
  setBoneWorldOrientation(bones.rHand, neutralWorld.rHand, _qRHand);

  // Legs
  _euler.set(pose.lHip[0], pose.lHip[1], pose.lHip[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qLUpLeg.copy(_qPelvis).multiply(_qDelta);
  setBoneWorldOrientation(bones.lUpLeg, neutralWorld.lUpLeg, _qLUpLeg);

  _euler.set(pose.lKnee[0], pose.lKnee[1], pose.lKnee[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qLLeg.copy(_qLUpLeg).multiply(_qDelta);
  setBoneWorldOrientation(bones.lLeg, neutralWorld.lLeg, _qLLeg);

  _euler.set(pose.lAnkle[0], pose.lAnkle[1], pose.lAnkle[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qLFoot.copy(_qLLeg).multiply(_qDelta);
  setBoneWorldOrientation(bones.lFoot, neutralWorld.lFoot, _qLFoot);

  _euler.set(pose.rHip[0], pose.rHip[1], pose.rHip[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qRUpLeg.copy(_qPelvis).multiply(_qDelta);
  setBoneWorldOrientation(bones.rUpLeg, neutralWorld.rUpLeg, _qRUpLeg);

  _euler.set(pose.rKnee[0], pose.rKnee[1], pose.rKnee[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qRLeg.copy(_qRUpLeg).multiply(_qDelta);
  setBoneWorldOrientation(bones.rLeg, neutralWorld.rLeg, _qRLeg);

  _euler.set(pose.rAnkle[0], pose.rAnkle[1], pose.rAnkle[2], 'XYZ');
  _qDelta.setFromEuler(_euler);
  _qRFoot.copy(_qRLeg).multiply(_qDelta);
  setBoneWorldOrientation(bones.rFoot, neutralWorld.rFoot, _qRFoot);

  // Natural finger grip curl for barbells/dumbbells/kettlebells/cables
  const curlRad = pose.gripOffset ? 0.72 : 0.14;
  _fingerEuler.set(curlRad, 0, 0, 'XYZ');
  _qFingerCurl.setFromEuler(_fingerEuler);
  for (let i = 0; i < rig.fingerBonesL.length; i++) {
    const f = rig.fingerBonesL[i];
    f.bone.quaternion.copy(f.restQuat).multiply(_qFingerCurl);
  }
  for (let i = 0; i < rig.fingerBonesR.length; i++) {
    const f = rig.fingerBonesR[i];
    f.bone.quaternion.copy(f.restQuat).multiply(_qFingerCurl);
  }

  // Position rig root & keep grounded/floor-contact poses flush on floor (y = 0)
  const hipRatio = rig.hipsHeightMeters / 0.94;
  const targetHipsY = pose.hipPos[1] * hipRatio;
  const restWorldHipsY = rig.hipsHeightMeters;
  rig.root.position.set(pose.hipPos[0], targetHipsY - restWorldHipsY, pose.hipPos[2]);
  rig.root.updateMatrixWorld(true);

  if (pose.groundFeet !== false && bones.lFoot && bones.rFoot) {
    let minSoleY = Infinity;
    _vA.copy(rig.lHeelLocal).applyMatrix4(bones.lFoot.matrixWorld);
    _vB.copy(rig.rHeelLocal).applyMatrix4(bones.rFoot.matrixWorld);
    minSoleY = Math.min(minSoleY, _vA.y, _vB.y);
    if (bones.lToe && bones.rToe) {
      _vC.copy(rig.lToeLocal).applyMatrix4(bones.lToe.matrixWorld);
      _vD.copy(rig.rToeLocal).applyMatrix4(bones.rToe.matrixWorld);
      minSoleY = Math.min(minSoleY, _vC.y, _vD.y);
    }
    if (Number.isFinite(minSoleY)) {
      rig.root.position.y -= minSoleY;
      rig.root.updateMatrixWorld(true);
    }
  } else if (!pose.allowSubZero) {
    let minContactY = Infinity;
    if (bones.lToe) {
      _vA.copy(rig.lToeLocal).applyMatrix4(bones.lToe.matrixWorld);
      minContactY = Math.min(minContactY, _vA.y);
    }
    if (bones.rToe) {
      _vB.copy(rig.rToeLocal).applyMatrix4(bones.rToe.matrixWorld);
      minContactY = Math.min(minContactY, _vB.y);
    }
    if (bones.lFoot) {
      _vC.copy(rig.lHeelLocal).applyMatrix4(bones.lFoot.matrixWorld);
      minContactY = Math.min(minContactY, _vC.y);
    }
    if (bones.rFoot) {
      _vD.copy(rig.rHeelLocal).applyMatrix4(bones.rFoot.matrixWorld);
      minContactY = Math.min(minContactY, _vD.y);
    }
    if (bones.lHand) {
      bones.lHand.getWorldPosition(_vE);
      minContactY = Math.min(minContactY, _vE.y - 0.02);
      rig.gripAnchorL.getWorldPosition(_vE);
      minContactY = Math.min(minContactY, _vE.y - 0.025);
    }
    if (bones.rHand) {
      bones.rHand.getWorldPosition(_vF);
      minContactY = Math.min(minContactY, _vF.y - 0.02);
      rig.gripAnchorR.getWorldPosition(_vF);
      minContactY = Math.min(minContactY, _vF.y - 0.025);
    }
    if (bones.lLeg) {
      bones.lLeg.getWorldPosition(_vA);
      minContactY = Math.min(minContactY, _vA.y - 0.045);
    }
    if (bones.rLeg) {
      bones.rLeg.getWorldPosition(_vB);
      minContactY = Math.min(minContactY, _vB.y - 0.045);
    }
    let gripDeltaY = 0;
    if (pose.gripOffset) {
      rig.gripAnchorL.getWorldPosition(_vC);
      rig.gripAnchorR.getWorldPosition(_vD);
      const minGripY = Math.min(_vC.y, _vD.y);
      if (minGripY < 0.058) {
        gripDeltaY = 0.058 - minGripY;
      }
    }
    const bodyDeltaY =
      Number.isFinite(minContactY) && minContactY < 0.015 ? 0.015 - minContactY : 0;
    const neededLiftY = Math.max(bodyDeltaY, gripDeltaY);
    if (neededLiftY > 0) {
      rig.root.position.y += neededLiftY;
      rig.root.updateMatrixWorld(true);
    }
  }
}

/**
 * Updates surface-mapped GPU shader uniforms for primary (Emerald) & secondary (Gold) muscles.
 */
export function updateMuscleShaderUniforms(
  rig: RiggedHumanTrainer,
  targetZones: Set<MuscleZoneKey>,
  secondaryZones: Set<MuscleZoneKey>,
  effort: number,
  showOverlay: boolean,
  visualMode: VisualStyleMode,
): void {
  const { uniforms } = rig;
  uniforms.uOverlayEnabled.value = showOverlay ? 1.0 : 0.0;
  uniforms.uAnatomyMode.value = visualMode === 'anatomy' ? 1.0 : 0.0;

  const isNatural = visualMode === 'natural';
  const primaryStrength = isNatural ? 0.24 + effort * 0.34 : 0.55 + effort * 0.45;
  const secondaryStrength = isNatural ? 0.14 + effort * 0.2 : 0.28 + effort * 0.32;

  for (let i = 0; i < ORDERED_MUSCLE_ZONES.length; i++) {
    const zone = ORDERED_MUSCLE_ZONES[i];
    const col = uniforms.uZoneColors.value[i];
    if (targetZones.has(zone)) {
      col.set(0.063, 0.725, 0.506); // Emerald #10B981
      uniforms.uZoneWeights.value[i] = primaryStrength;
    } else if (secondaryZones.has(zone)) {
      col.set(0.839, 0.725, 0.549); // Warm Champagne Gold #D6B98C
      uniforms.uZoneWeights.value[i] = secondaryStrength;
    } else {
      uniforms.uZoneWeights.value[i] = 0.0;
    }
  }
}

/**
 * Analytic 2-bone arm inverse kinematics pass (shoulder -> elbow -> grip target)
 * keeping hands accurately locked onto bars, handles, or rope attachments across both male and female rigs.
 */
export function applyRigArmIK(
  rig: RiggedHumanTrainer,
  side: 'left' | 'right',
  targetGripWorld: THREE.Vector3,
  poleWorldDir: THREE.Vector3,
  forearmTwistRad = 0,
  wristPitchRad = 0,
): void {
  const armBone = side === 'left' ? rig.bones.lArm : rig.bones.rArm;
  const foreBone = side === 'left' ? rig.bones.lForeArm : rig.bones.rForeArm;
  const handBone = side === 'left' ? rig.bones.lHand : rig.bones.rHand;
  const neuArm = side === 'left' ? rig.neutralWorld.lArm : rig.neutralWorld.rArm;
  const neuFore = side === 'left' ? rig.neutralWorld.lForeArm : rig.neutralWorld.rForeArm;
  const neuHand = side === 'left' ? rig.neutralWorld.lHand : rig.neutralWorld.rHand;
  if (!armBone || !foreBone || !handBone || !neuArm || !neuFore || !neuHand) return;

  armBone.getWorldPosition(_ikS);
  const L1 = rig.upperArmLen;
  const L2 = rig.forearmGripLen;

  _ikD.subVectors(targetGripWorld, _ikS);
  const rawDist = _ikD.length();
  if (rawDist < 1e-4) return;
  _ikU.copy(_ikD).divideScalar(rawDist);

  const minReach = Math.abs(L1 - L2) + 0.03;
  const maxReach = (L1 + L2) * 0.996;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const cosAlpha = Math.max(
    -1,
    Math.min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist)),
  );
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  _ikN.copy(poleWorldDir).addScaledVector(_ikU, -poleWorldDir.dot(_ikU));
  if (_ikN.lengthSq() < 1e-6) {
    _ikN.set(side === 'left' ? 1 : -1, 0, 0).addScaledVector(_ikU, -_ikU.x * (side === 'left' ? 1 : -1));
    if (_ikN.lengthSq() < 1e-6) _ikN.set(0, 0, 1);
  }
  _ikN.normalize();

  _ikE.copy(_ikS).addScaledVector(_ikU, L1 * cosAlpha).addScaledVector(_ikN, L1 * sinAlpha);

  _ikUArm.subVectors(_ikE, _ikS).normalize();
  _ikUFore.copy(_ikS).addScaledVector(_ikU, dist).sub(_ikE);
  if (_ikUFore.lengthSq() < 1e-6) {
    _ikUFore.copy(_ikUArm);
  } else {
    _ikUFore.normalize();
  }

  _ikY.copy(_ikUArm).negate();
  _ikZ.copy(_ikUFore).addScaledVector(_ikUArm, -_ikUFore.dot(_ikUArm));
  if (_ikZ.lengthSq() < 1e-5) {
    _ikZ.copy(_ikN).negate();
  }
  _ikZ.normalize();
  _ikX.crossVectors(_ikY, _ikZ).normalize();
  _ikZ.crossVectors(_ikX, _ikY).normalize();
  _ikM.makeBasis(_ikX, _ikY, _ikZ);
  _ikQArm.setFromRotationMatrix(_ikM);
  setBoneWorldOrientation(armBone, neuArm, _ikQArm);

  _ikY.copy(_ikUFore).negate();
  _ikZ.crossVectors(_ikX, _ikY);
  if (_ikZ.lengthSq() < 1e-6) {
    _ikZ.copy(_ikUFore).cross(_ikUArm);
  }
  _ikZ.normalize();
  _ikX.crossVectors(_ikY, _ikZ).normalize();
  _ikM.makeBasis(_ikX, _ikY, _ikZ);
  _ikQFore.setFromRotationMatrix(_ikM);

  if (forearmTwistRad !== 0) {
    _euler.set(0, forearmTwistRad, 0, 'XYZ');
    _qTwist.setFromEuler(_euler);
    _ikQFore.multiply(_qTwist);
  }
  setBoneWorldOrientation(foreBone, neuFore, _ikQFore);

  _ikQHand.copy(_ikQFore);
  if (wristPitchRad !== 0) {
    _euler.set(wristPitchRad, 0, 0, 'XYZ');
    _qTwist.setFromEuler(_euler);
    _ikQHand.multiply(_qTwist);
  }
  setBoneWorldOrientation(handBone, neuHand, _ikQHand);
  rig.root.updateMatrixWorld(true);
}
