import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw, Sparkles } from 'lucide-react';
import { useMotionPreferences } from '@/lib/motion';

interface FitnessTwin3DProps {
  heightCm: number;
  weightKg: number;
  bodyFatPct: number | null;
  goal: string;
  recoveryScore: number | null;
  workoutsCompleted: number;
}

type MuscleFocusKey = 'all' | 'upper' | 'core' | 'lower';
type CameraPresetKey = 'studio' | 'front' | 'back' | 'side';

function getGoalMuscleHighlights(goal: string): {
  upper: number;
  core: number;
  lower: number;
  summary: string;
} {
  switch (goal) {
    case 'muscle_gain':
    case 'hypertrophy':
      return {
        upper: 0.44,
        core: 0.14,
        lower: 0.3,
        summary: 'Goal focus: Upper & Lower Hypertrophy Matrix',
      };
    case 'strength':
    case 'athletic_performance':
      return {
        upper: 0.34,
        core: 0.28,
        lower: 0.38,
        summary: 'Goal focus: Kinetic Force & Posterior Chain',
      };
    case 'fat_loss':
    case 'body_recomposition':
      return {
        upper: 0.2,
        core: 0.46,
        lower: 0.28,
        summary: 'Goal focus: Metabolic Core & Lean Conditioning',
      };
    case 'glute_leg_development':
      return {
        upper: 0.14,
        core: 0.2,
        lower: 0.48,
        summary: 'Goal focus: Glute, Quad & Lower Chain Priority',
      };
    default:
      return {
        upper: 0.26,
        core: 0.28,
        lower: 0.28,
        summary: 'Goal focus: Full Kinetic Balance',
      };
  }
}

const FOCUS_LABELS: Record<MuscleFocusKey, { title: string; detail: string }> = {
  all: {
    title: 'Goal-Weighted Kinetic Twin',
    detail: 'Balanced athletic posture reflecting goal muscles and recovery aura.',
  },
  upper: {
    title: 'Shoulders, Chest & Upper Back',
    detail: 'Tracks pressing and pulling hypertrophy focus along deltoid and pectoral geometry.',
  },
  core: {
    title: 'Core & Waist Ratio',
    detail: 'Responds to body fat % trend, waist entries, and stabilization work.',
  },
  lower: {
    title: 'Quads, Glutes & Posterior Chain',
    detail: 'Reflects lower-body compound lifts, squat volume, and metabolic conditioning.',
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createStudioGridTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090B10';
    ctx.fillRect(0, 0, size, size);

    // Subtle radial ambient pool
    const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(214, 185, 140, 0.22)');
    grad.addColorStop(0.55, 'rgba(16, 185, 129, 0.08)');
    grad.addColorStop(1, 'rgba(7, 8, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Concentric precision biometric rings
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
    ctx.lineWidth = 1.5;
    [90, 150, 210].forEach(r => {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crosshairs
    ctx.strokeStyle = 'rgba(214, 185, 140, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(size / 2, 30);
    ctx.lineTo(size / 2, size - 30);
    ctx.moveTo(30, size / 2);
    ctx.lineTo(size - 30, size / 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export const FitnessTwin3D: React.FC<FitnessTwin3DProps> = ({
  heightCm,
  weightKg,
  bodyFatPct,
  goal,
  recoveryScore,
  workoutsCompleted,
}) => {
  const { prefersReducedMotion, canAnimate } = useMotionPreferences();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'current' | 'projected'>('current');
  const [focus, setFocus] = useState<MuscleFocusKey>('all');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>('studio');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [flexPulseTick, setFlexPulseTick] = useState(0);

  // Sync live React UI controls cleanly into WebGL ref without tearing down renderer
  const liveParamsRef = useRef({
    heightCm,
    weightKg,
    bodyFatPct,
    goal,
    recoveryScore,
    workoutsCompleted,
    mode,
    focus,
    cameraPreset,
    prefersReducedMotion,
    canAnimate,
    flexPulseUntil: 0,
  });
  liveParamsRef.current = {
    heightCm,
    weightKg,
    bodyFatPct,
    goal,
    recoveryScore,
    workoutsCompleted,
    mode,
    focus,
    cameraPreset,
    prefersReducedMotion,
    canAnimate,
    flexPulseUntil: liveParamsRef.current.flexPulseUntil,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(380, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09090b');
    scene.fog = new THREE.FogExp2('#09090b', 0.055);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(1.85, 1.55, 3.15);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      if (!renderer.getContext()) {
        renderer.dispose();
        throw new Error('WebGL context unavailable');
      }
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      setWebglUnavailable(false);
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.02, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.0;
    controls.maxDistance = 5.2;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.minPolarAngle = Math.PI * 0.15;
    controls.enablePan = false;
    controls.update();

    // 3-Point Athletic Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdce6ff, 0x16121f, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5ed, 2.2);
    keyLight.position.set(3.2, 4.6, 3.6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.5;
    keyLight.shadow.camera.right = 2.5;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -1;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimChampagne = new THREE.DirectionalLight(0xd6b98c, 1.75);
    rimChampagne.position.set(-2.8, 2.6, -2.5);
    scene.add(rimChampagne);

    const fillEmerald = new THREE.PointLight(0x10b981, 1.35, 8);
    fillEmerald.position.set(2.0, 1.2, -1.8);
    scene.add(fillEmerald);

    // Pedestal & Studio Disc (grounded cleanly at y = 0)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const gridTex = createStudioGridTexture(maxAniso);

    const floorGeo = new THREE.CircleGeometry(4.5, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x07080b,
      roughness: 0.72,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const plinthTopGeo = new THREE.CylinderGeometry(0.95, 1.04, 0.05, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x12151e,
      map: gridTex,
      roughness: 0.35,
      metalness: 0.78,
    });
    const plinth = new THREE.Mesh(plinthTopGeo, plinthMat);
    plinth.position.y = 0.025;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const haloRingGeo = new THREE.TorusGeometry(1.01, 0.015, 16, 72);
    const haloRingMat = new THREE.MeshStandardMaterial({
      color: 0xd6b98c,
      emissive: 0xd6b98c,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.6,
    });
    const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 0.052;
    scene.add(haloRing);

    // Procedural Articulated Athletic Twin Group (12+ sculptural segments)
    const avatarGroup = new THREE.Group();
    avatarGroup.position.y = 0.05; // flush atop plinth
    scene.add(avatarGroup);

    const baseArmorMat = new THREE.MeshPhysicalMaterial({
      color: 0x262936,
      metalness: 0.68,
      roughness: 0.28,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
    });

    const highlightUpperMat = baseArmorMat.clone();
    const highlightCoreMat = baseArmorMat.clone();
    const highlightLowerMat = baseArmorMat.clone();

    const silverJointMat = new THREE.MeshStandardMaterial({
      color: 0xc0c6d4,
      metalness: 0.92,
      roughness: 0.16,
    });

    // Feet (grounded at local y = 0)
    const footGeo = new THREE.BoxGeometry(0.11, 0.07, 0.23);
    const leftFoot = new THREE.Mesh(footGeo, silverJointMat);
    leftFoot.position.set(-0.14, 0.035, 0.04);
    leftFoot.castShadow = true;
    const rightFoot = new THREE.Mesh(footGeo, silverJointMat);
    rightFoot.position.set(0.14, 0.035, 0.04);
    rightFoot.castShadow = true;
    avatarGroup.add(leftFoot, rightFoot);

    // Lower legs (Calves)
    const calfGeo = new THREE.CapsuleGeometry(0.058, 0.36, 12, 18);
    const leftCalf = new THREE.Mesh(calfGeo, highlightLowerMat);
    leftCalf.position.set(-0.14, 0.29, -0.01);
    leftCalf.castShadow = true;
    const rightCalf = new THREE.Mesh(calfGeo, highlightLowerMat);
    rightCalf.position.set(0.14, 0.29, -0.01);
    rightCalf.castShadow = true;
    avatarGroup.add(leftCalf, rightCalf);

    // Upper legs (Quads / Hamstrings)
    const thighGeo = new THREE.CapsuleGeometry(0.082, 0.38, 12, 20);
    const leftThigh = new THREE.Mesh(thighGeo, highlightLowerMat);
    leftThigh.position.set(-0.13, 0.72, 0);
    leftThigh.castShadow = true;
    const rightThigh = new THREE.Mesh(thighGeo, highlightLowerMat);
    rightThigh.position.set(0.13, 0.72, 0);
    rightThigh.castShadow = true;
    avatarGroup.add(leftThigh, rightThigh);

    // Pelvis / Core Waist
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 1.07, 0);
    avatarGroup.add(coreGroup);

    const pelvisGeo = new THREE.CylinderGeometry(0.16, 0.175, 0.16, 24);
    const pelvis = new THREE.Mesh(pelvisGeo, highlightCoreMat);
    pelvis.position.y = -0.11;
    pelvis.castShadow = true;
    coreGroup.add(pelvis);

    const waistGeo = new THREE.CylinderGeometry(0.175, 0.155, 0.24, 24);
    const waist = new THREE.Mesh(waistGeo, highlightCoreMat);
    waist.position.y = 0.08;
    waist.castShadow = true;
    coreGroup.add(waist);

    // Chest / Ribcage & Shoulders
    const chestGroup = new THREE.Group();
    chestGroup.position.set(0, 1.35, 0);
    avatarGroup.add(chestGroup);

    const chestGeo = new THREE.CylinderGeometry(0.245, 0.18, 0.30, 28);
    const chest = new THREE.Mesh(chestGeo, highlightUpperMat);
    chest.scale.set(1.12, 1, 0.72);
    chest.castShadow = true;
    chestGroup.add(chest);

    const deltGeo = new THREE.SphereGeometry(0.085, 20, 16);
    const leftDelt = new THREE.Mesh(deltGeo, highlightUpperMat);
    leftDelt.position.set(-0.29, 0.1, 0);
    leftDelt.castShadow = true;
    const rightDelt = new THREE.Mesh(deltGeo, highlightUpperMat);
    rightDelt.position.set(0.29, 0.1, 0);
    rightDelt.castShadow = true;
    chestGroup.add(leftDelt, rightDelt);

    // Biometric Chest Core Accent Node
    const coreBeaconGeo = new THREE.OctahedronGeometry(0.042, 0);
    const coreBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.85,
      metalness: 0.4,
      roughness: 0.15,
    });
    const coreBeacon = new THREE.Mesh(coreBeaconGeo, coreBeaconMat);
    coreBeacon.position.set(0, 0.03, 0.185);
    chestGroup.add(coreBeacon);

    // Articulated Shoulder -> Upper Arm -> Elbow -> Forearm Pivots
    const armGeo = new THREE.CapsuleGeometry(0.052, 0.24, 10, 16);
    const forearmGeo = new THREE.CapsuleGeometry(0.042, 0.23, 10, 16);

    const leftShoulderPivot = new THREE.Group();
    leftShoulderPivot.position.set(-0.29, 0.08, 0);
    const rightShoulderPivot = new THREE.Group();
    rightShoulderPivot.position.set(0.29, 0.08, 0);
    chestGroup.add(leftShoulderPivot, rightShoulderPivot);

    const leftUpperArm = new THREE.Mesh(armGeo, highlightUpperMat);
    leftUpperArm.position.set(-0.02, -0.17, 0.01);
    leftUpperArm.rotation.z = 0.08;
    leftUpperArm.castShadow = true;
    leftShoulderPivot.add(leftUpperArm);

    const leftElbowPivot = new THREE.Group();
    leftElbowPivot.position.set(-0.035, -0.32, 0.01);
    leftShoulderPivot.add(leftElbowPivot);

    const leftForearm = new THREE.Mesh(forearmGeo, silverJointMat);
    leftForearm.position.set(-0.015, -0.12, 0.04);
    leftForearm.rotation.x = -0.22;
    leftForearm.castShadow = true;
    leftElbowPivot.add(leftForearm);

    const rightUpperArm = new THREE.Mesh(armGeo, highlightUpperMat);
    rightUpperArm.position.set(0.02, -0.17, 0.01);
    rightUpperArm.rotation.z = -0.08;
    rightUpperArm.castShadow = true;
    rightShoulderPivot.add(rightUpperArm);

    const rightElbowPivot = new THREE.Group();
    rightElbowPivot.position.set(0.035, -0.32, 0.01);
    rightShoulderPivot.add(rightElbowPivot);

    const rightForearm = new THREE.Mesh(forearmGeo, silverJointMat);
    rightForearm.position.set(0.015, -0.12, 0.04);
    rightForearm.rotation.x = -0.22;
    rightForearm.castShadow = true;
    rightElbowPivot.add(rightForearm);

    // Neck & Sculpted Head Pivot
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.18, 0);
    chestGroup.add(headPivot);

    const neckGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.1, 18);
    const neck = new THREE.Mesh(neckGeo, silverJointMat);
    neck.position.set(0, 0.01, 0);
    headPivot.add(neck);

    const headGeo = new THREE.SphereGeometry(0.112, 24, 20);
    const head = new THREE.Mesh(headGeo, baseArmorMat);
    head.scale.set(0.92, 1.15, 0.98);
    head.position.set(0, 0.16, 0.01);
    head.castShadow = true;
    headPivot.add(head);

    // Visor brow accent (emerald studio optic)
    const visorGeo = new THREE.BoxGeometry(0.145, 0.025, 0.05);
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.1,
      metalness: 0.85,
    });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.175, 0.098);
    headPivot.add(visor);

    // Smooth camera preset transition controller
    let lastPreset: CameraPresetKey = 'studio';
    const targetCamPos = new THREE.Vector3(1.85, 1.55, 3.15);
    let camTransitioning = false;
    const onControlStart = () => {
      camTransitioning = false;
    };
    controls.addEventListener('start', onControlStart);

    // Tap-to-flex / athletic stance cue on non-drag pointer tap
    let downX = 0;
    let downY = 0;
    const handlePointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
    };
    const handlePointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - downX, ev.clientY - downY);
      if (dist < 6 && !liveParamsRef.current.prefersReducedMotion) {
        liveParamsRef.current.flexPulseUntil = performance.now() + 1350;
        setFlexPulseTick(v => v + 1);
      }
    };
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(380, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Animation & Paced Loop (Software WebGL & Tab-Visibility Safe)
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const scheduleNext = () => {
      if (disposed || document.hidden) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    const tick = () => {
      if (disposed) return;
      if (document.hidden) return;

      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const p = liveParamsRef.current;
      const animateActive = !p.prefersReducedMotion && p.canAnimate;

      // Preset camera transitions
      if (p.cameraPreset !== lastPreset) {
        lastPreset = p.cameraPreset;
        camTransitioning = true;
        if (p.cameraPreset === 'front') targetCamPos.set(0, 1.35, 3.35);
        else if (p.cameraPreset === 'back') targetCamPos.set(0, 1.35, -3.35);
        else if (p.cameraPreset === 'side') targetCamPos.set(3.25, 1.35, 0.15);
        else targetCamPos.set(1.85, 1.55, 3.15);
      }
      if (camTransitioning) {
        if (p.prefersReducedMotion) {
          camera.position.copy(targetCamPos);
          camTransitioning = false;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 6, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 6, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 6, delta);
          if (camera.position.distanceTo(targetCamPos) < 0.03) camTransitioning = false;
        }
      }

      // Compute physiological scales from real profile + projected target
      const projFactor = p.mode === 'projected' ? 1 : 0;
      const goalMuscleBoost = p.goal === 'muscle_gain' || p.goal === 'strength' ? 0.14 : 0.05;
      const goalTrimBoost = p.goal === 'fat_loss' || p.goal === 'body_recomposition' ? 0.13 : 0.04;
      const heightScale = THREE.MathUtils.clamp(p.heightCm / 176, 0.92, 1.1);
      const massRatio = THREE.MathUtils.clamp(p.weightKg / 76, 0.84, 1.24);
      const bfAdjust = p.bodyFatPct ? THREE.MathUtils.clamp((p.bodyFatPct - 16) * 0.012, -0.06, 0.14) : 0;

      const targetUpperScale = 1 + (massRatio - 1) * 0.35 + projFactor * goalMuscleBoost + Math.min(0.08, p.workoutsCompleted * 0.008);
      const targetWaistScale = Math.max(0.82, 1 + bfAdjust - projFactor * goalTrimBoost);
      const targetLowerScale = 1 + (massRatio - 1) * 0.28 + projFactor * (goalMuscleBoost * 0.75);

      const isFlexing = animateActive && performance.now() < p.flexPulseUntil;
      const flexBoost = isFlexing ? 0.045 : 0;

      avatarGroup.scale.y = THREE.MathUtils.damp(avatarGroup.scale.y, heightScale, 6, delta);
      chestGroup.scale.x = THREE.MathUtils.damp(chestGroup.scale.x, targetUpperScale + flexBoost, 6, delta);
      chestGroup.scale.z = THREE.MathUtils.damp(chestGroup.scale.z, targetUpperScale * 0.96 + flexBoost * 0.6, 6, delta);
      coreGroup.scale.x = THREE.MathUtils.damp(coreGroup.scale.x, targetWaistScale, 6, delta);
      coreGroup.scale.z = THREE.MathUtils.damp(coreGroup.scale.z, targetWaistScale, 6, delta);
      leftThigh.scale.x = THREE.MathUtils.damp(leftThigh.scale.x, targetLowerScale + flexBoost * 0.5, 6, delta);
      rightThigh.scale.x = leftThigh.scale.x;

      // Living athletic movement: breathing + subtle torso counter-sway + poised arm flare
      if (animateActive) {
        const breath = Math.sin(elapsed * 2.05);
        const poise = Math.sin(elapsed * 0.95);
        chestGroup.position.y = 1.35 + breath * 0.0085 + (isFlexing ? 0.01 : 0);
        chestGroup.rotation.y = poise * 0.042;
        coreGroup.rotation.y = -poise * 0.022;
        headPivot.rotation.y = -poise * 0.024;
        headPivot.rotation.x = breath * 0.016 - (isFlexing ? 0.04 : 0);

        const targetArmAbduct = isFlexing ? 0.22 : 0.035 + breath * 0.015;
        const targetElbowFlex = isFlexing ? -0.62 : -0.06 + poise * 0.025;
        leftShoulderPivot.rotation.z = THREE.MathUtils.damp(leftShoulderPivot.rotation.z, -targetArmAbduct, 7, delta);
        rightShoulderPivot.rotation.z = THREE.MathUtils.damp(rightShoulderPivot.rotation.z, targetArmAbduct, 7, delta);
        leftElbowPivot.rotation.x = THREE.MathUtils.damp(leftElbowPivot.rotation.x, targetElbowFlex, 7, delta);
        rightElbowPivot.rotation.x = THREE.MathUtils.damp(rightElbowPivot.rotation.x, targetElbowFlex, 7, delta);
        coreBeacon.rotation.y += delta * (isFlexing ? 3.2 : 1.35);
      } else {
        chestGroup.position.y = 1.35;
        chestGroup.rotation.y = 0;
        coreGroup.rotation.y = 0;
        headPivot.rotation.y = 0;
        headPivot.rotation.x = 0;
        leftShoulderPivot.rotation.z = -0.03;
        rightShoulderPivot.rotation.z = 0.03;
        leftElbowPivot.rotation.x = -0.05;
        rightElbowPivot.rotation.x = -0.05;
      }

      // Cohesive obsidian-emerald goal & focus muscle illumination
      const goalWeights = getGoalMuscleHighlights(p.goal);
      const pulseWave = animateActive ? 0.08 * Math.sin(elapsed * 2.8) : 0;
      const flexGlow = isFlexing ? 0.24 : 0;

      let upperTargetEmissive = goalWeights.upper + pulseWave + flexGlow;
      let coreTargetEmissive = goalWeights.core + pulseWave * 0.8 + flexGlow;
      let lowerTargetEmissive = goalWeights.lower + pulseWave * 0.8 + flexGlow;

      if (p.focus === 'upper') {
        upperTargetEmissive = 0.58 + pulseWave + flexGlow;
        coreTargetEmissive = 0.08;
        lowerTargetEmissive = 0.08;
        highlightUpperMat.emissive.setHex(0x34d399);
        highlightCoreMat.emissive.setHex(0xd6b98c);
        highlightLowerMat.emissive.setHex(0xd6b98c);
      } else if (p.focus === 'core') {
        upperTargetEmissive = 0.08;
        coreTargetEmissive = 0.58 + pulseWave + flexGlow;
        lowerTargetEmissive = 0.08;
        highlightUpperMat.emissive.setHex(0xd6b98c);
        highlightCoreMat.emissive.setHex(0x34d399);
        highlightLowerMat.emissive.setHex(0xd6b98c);
      } else if (p.focus === 'lower') {
        upperTargetEmissive = 0.08;
        coreTargetEmissive = 0.08;
        lowerTargetEmissive = 0.58 + pulseWave + flexGlow;
        highlightUpperMat.emissive.setHex(0xd6b98c);
        highlightCoreMat.emissive.setHex(0xd6b98c);
        highlightLowerMat.emissive.setHex(0x34d399);
      } else {
        highlightUpperMat.emissive.setHex(0x10b981);
        highlightCoreMat.emissive.setHex(0x34d399);
        highlightLowerMat.emissive.setHex(0x10b981);
      }

      highlightUpperMat.emissiveIntensity = THREE.MathUtils.damp(highlightUpperMat.emissiveIntensity, upperTargetEmissive, 8, delta);
      highlightCoreMat.emissiveIntensity = THREE.MathUtils.damp(highlightCoreMat.emissiveIntensity, coreTargetEmissive, 8, delta);
      highlightLowerMat.emissiveIntensity = THREE.MathUtils.damp(highlightLowerMat.emissiveIntensity, lowerTargetEmissive, 8, delta);

      // Recovery aura plinth ring glow (emerald >= 65, champagne < 65)
      const rec = p.recoveryScore ?? 72;
      const ringColor = rec >= 65 ? 0x34d399 : 0xd6b98c;
      haloRingMat.emissive.setHex(ringColor);
      haloRingMat.color.setHex(ringColor);
      haloRingMat.emissiveIntensity = isFlexing ? 1.95 : 1.3 + (animateActive ? Math.sin(elapsed * 2.1) * 0.18 : 0);

      controls.update();
      renderer.render(scene, camera);
      scheduleNext();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && !disposed) {
        clock.getDelta();
        scheduleNext();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();

      scene.traverse(obj => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach(mat => mat.dispose());
          else m.material.dispose();
        }
      });
      gridTex.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const focusMeta = FOCUS_LABELS[focus];
  const goalMeta = getGoalMuscleHighlights(goal);

  return (
    <div className="phoenix-surface relative h-[470px] w-full overflow-hidden rounded-3xl sm:h-[520px]">
      {/* Dedicated WebGL Mount Container — unobstructed center */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {webglUnavailable && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#07080B] px-6 pb-24 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#D6B98C]">
            3D Biometric Twin Preview Unavailable
          </p>
          <p className="mt-1.5 max-w-md text-xs text-[#94A3B8]">
            WebGL rendering is unavailable in this browser session. Your live biometric measurements remain active below.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-[#0D0F14] px-3 py-2">
              <div className="text-[10px] uppercase text-[#94A3B8]">Height</div>
              <div className="font-mono-tabular text-sm font-bold text-white">{heightCm} cm</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D0F14] px-3 py-2">
              <div className="text-[10px] uppercase text-[#94A3B8]">Weight</div>
              <div className="font-mono-tabular text-sm font-bold text-white">{weightKg} kg</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D0F14] px-3 py-2">
              <div className="text-[10px] uppercase text-[#94A3B8]">Recovery</div>
              <div className="font-mono-tabular text-sm font-bold text-white">
                {recoveryScore !== null ? `${recoveryScore}%` : '—'}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D0F14] px-3 py-2">
              <div className="text-[10px] uppercase text-[#94A3B8]">Workouts</div>
              <div className="font-mono-tabular text-sm font-bold text-white">{workoutsCompleted}</div>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Biometric Readout (solid rgba, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute left-4 top-4 rounded-xl border border-[#34D399]/25 bg-[#0D0F14]/92 px-3.5 py-2.5">
        <p className="text-[11px] font-semibold text-[#6EE7B7]">
          Interactive 3D Twin · {mode === 'current' ? 'Current State' : 'Goal Projection'}
        </p>
        <p className="font-mono-tabular mt-0.5 text-xs text-[#F8FAFC]">
          {heightCm} cm · {weightKg} kg {bodyFatPct ? `· ${bodyFatPct}% BF` : ''}
        </p>
        <p className="mt-0.5 text-[11px] text-[#94A3B8]">
          {focus === 'all' ? goalMeta.summary : focusMeta.title} · Tap twin to flex
        </p>
        {flexPulseTick > 0 && (
          <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
            Kinetic Stance Engaged
          </p>
        )}
      </div>

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-3 left-1/2 z-10 flex w-[94%] max-w-2xl -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed(v => !v)}
          className="mb-1.5 inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-white/15 bg-[#0D0F14]/95 px-3.5 text-[11px] font-semibold text-[#CBD5E1] hover:text-white"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5 text-[#D6B98C]" />
              <span>Show Twin Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5 text-[#D6B98C]" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full space-y-2 rounded-2xl border border-white/12 bg-[#0D0F14]/95 p-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-xl border border-white/10 bg-[#07080B] p-0.5">
                {(['current', 'projected'] as const).map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold capitalize whitespace-nowrap transition ${
                      mode === m
                        ? 'bg-gradient-to-r from-[#D6B98C] to-[#C2A06C] text-[#07080B]'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {m === 'projected' && <Sparkles className="h-3 w-3" />}
                    <span>{m === 'current' ? 'Current Twin' : 'Goal Projection'}</span>
                  </button>
                ))}
              </div>

              <div className="flex gap-1">
                {(
                  [
                    { key: 'studio', label: '3/4' },
                    { key: 'front', label: 'Front' },
                    { key: 'side', label: 'Side' },
                    { key: 'back', label: 'Back' },
                  ] as const
                ).map(cam => (
                  <button
                    key={cam.key}
                    type="button"
                    onClick={() => setCameraPreset(cam.key)}
                    className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap transition ${
                      cameraPreset === cam.key
                        ? 'border-[#34D399] bg-[#10B981]/20 text-white'
                        : 'border-white/10 bg-[#12151E] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setFocus('all');
                    setCameraPreset('studio');
                  }}
                  aria-label="Reset camera view"
                  className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/10 bg-[#12151E] text-[#94A3B8] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'all', label: 'Full Twin' },
                    { key: 'upper', label: 'Upper Body' },
                    { key: 'core', label: 'Core & Waist' },
                    { key: 'lower', label: 'Lower Body' },
                  ] as const
                ).map(z => (
                  <button
                    key={z.key}
                    type="button"
                    onClick={() => setFocus(z.key)}
                    className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap transition ${
                      focus === z.key
                        ? 'bg-white/15 text-white'
                        : 'bg-white/[0.04] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#94A3B8]">{focusMeta.detail}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
