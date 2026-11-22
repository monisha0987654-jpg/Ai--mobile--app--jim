import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw, Sparkles } from 'lucide-react';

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

const FOCUS_LABELS: Record<MuscleFocusKey, { title: string; detail: string }> = {
  all: {
    title: 'Full Kinetic Balance',
    detail: 'Balanced athletic posture reflecting current training volume and recovery aura.',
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
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(0, 0, size, size);

    // Subtle radial ambient pool
    const grad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(225, 29, 116, 0.22)');
    grad.addColorStop(0.55, 'rgba(168, 85, 247, 0.08)');
    grad.addColorStop(1, 'rgba(9, 9, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Concentric precision biometric rings
    ctx.strokeStyle = 'rgba(192, 198, 212, 0.16)';
    ctx.lineWidth = 1.5;
    [90, 150, 210].forEach(r => {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Crosshairs
    ctx.strokeStyle = 'rgba(244, 63, 142, 0.25)';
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
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<'current' | 'projected'>('current');
  const [focus, setFocus] = useState<MuscleFocusKey>('all');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>('studio');
  const [dockCollapsed, setDockCollapsed] = useState(false);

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

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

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

    const rimMagenta = new THREE.DirectionalLight(0xe11d74, 1.8);
    rimMagenta.position.set(-2.8, 2.6, -2.5);
    scene.add(rimMagenta);

    const fillViolet = new THREE.PointLight(0xa855f7, 1.4, 8);
    fillViolet.position.set(2.0, 1.2, -1.8);
    scene.add(fillViolet);

    // Pedestal & Studio Disc (grounded cleanly at y = 0)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const gridTex = createStudioGridTexture(maxAniso);

    const floorGeo = new THREE.CircleGeometry(4.5, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0c10,
      roughness: 0.72,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const plinthTopGeo = new THREE.CylinderGeometry(0.95, 1.04, 0.05, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x151722,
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
      color: 0xf43f8e,
      emissive: 0xe11d74,
      emissiveIntensity: 1.4,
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
      color: 0xf43f8e,
      emissive: 0xe11d74,
      emissiveIntensity: 2.0,
      metalness: 0.4,
      roughness: 0.15,
    });
    const coreBeacon = new THREE.Mesh(coreBeaconGeo, coreBeaconMat);
    coreBeacon.position.set(0, 0.03, 0.185);
    chestGroup.add(coreBeacon);

    // Arms (Upper + Forearm)
    const armGeo = new THREE.CapsuleGeometry(0.052, 0.24, 10, 16);
    const forearmGeo = new THREE.CapsuleGeometry(0.042, 0.23, 10, 16);

    const leftUpperArm = new THREE.Mesh(armGeo, highlightUpperMat);
    leftUpperArm.position.set(-0.31, -0.09, 0.01);
    leftUpperArm.rotation.z = 0.09;
    leftUpperArm.castShadow = true;
    const rightUpperArm = new THREE.Mesh(armGeo, highlightUpperMat);
    rightUpperArm.position.set(0.31, -0.09, 0.01);
    rightUpperArm.rotation.z = -0.09;
    rightUpperArm.castShadow = true;

    const leftForearm = new THREE.Mesh(forearmGeo, silverJointMat);
    leftForearm.position.set(-0.34, -0.36, 0.05);
    leftForearm.rotation.x = -0.18;
    leftForearm.castShadow = true;
    const rightForearm = new THREE.Mesh(forearmGeo, silverJointMat);
    rightForearm.position.set(0.34, -0.36, 0.05);
    rightForearm.rotation.x = -0.18;
    rightForearm.castShadow = true;
    chestGroup.add(leftUpperArm, rightUpperArm, leftForearm, rightForearm);

    // Neck & Sculpted Head
    const neckGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.1, 18);
    const neck = new THREE.Mesh(neckGeo, silverJointMat);
    neck.position.set(0, 0.19, 0);
    chestGroup.add(neck);

    const headGeo = new THREE.SphereGeometry(0.112, 24, 20);
    const head = new THREE.Mesh(headGeo, baseArmorMat);
    head.scale.set(0.92, 1.15, 0.98);
    head.position.set(0, 0.34, 0.01);
    head.castShadow = true;
    chestGroup.add(head);

    // Visor brow accent
    const visorGeo = new THREE.BoxGeometry(0.145, 0.025, 0.05);
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xe11d74,
      emissiveIntensity: 1.5,
      roughness: 0.1,
      metalness: 0.85,
    });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.355, 0.098);
    chestGroup.add(visor);

    // Smooth camera preset transition controller
    let lastPreset: CameraPresetKey = 'studio';
    const targetCamPos = new THREE.Vector3(1.85, 1.55, 3.15);
    let camTransitioning = false;
    const onControlStart = () => {
      camTransitioning = false;
    };
    controls.addEventListener('start', onControlStart);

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

    // Animation & Paced Loop (Software WebGL Safe)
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

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.1, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const p = liveParamsRef.current;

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
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 6, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 6, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 6, delta);
        if (camera.position.distanceTo(targetCamPos) < 0.03) camTransitioning = false;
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

      avatarGroup.scale.y = THREE.MathUtils.damp(avatarGroup.scale.y, heightScale, 6, delta);
      chestGroup.scale.x = THREE.MathUtils.damp(chestGroup.scale.x, targetUpperScale, 6, delta);
      chestGroup.scale.z = THREE.MathUtils.damp(chestGroup.scale.z, targetUpperScale * 0.96, 6, delta);
      coreGroup.scale.x = THREE.MathUtils.damp(coreGroup.scale.x, targetWaistScale, 6, delta);
      coreGroup.scale.z = THREE.MathUtils.damp(coreGroup.scale.z, targetWaistScale, 6, delta);
      leftThigh.scale.x = THREE.MathUtils.damp(leftThigh.scale.x, targetLowerScale, 6, delta);
      rightThigh.scale.x = leftThigh.scale.x;

      // Subtle living breathing motion
      chestGroup.position.y = 1.35 + Math.sin(elapsed * 2.1) * 0.007;
      coreBeacon.rotation.y += delta * 1.4;

      // Focus highlight emissive response
      const upperTargetEmissive = p.focus === 'upper' ? 0.42 : 0.04;
      const coreTargetEmissive = p.focus === 'core' ? 0.45 : 0.04;
      const lowerTargetEmissive = p.focus === 'lower' ? 0.42 : 0.04;
      highlightUpperMat.emissive.setHex(0xe11d74);
      highlightCoreMat.emissive.setHex(0xa855f7);
      highlightLowerMat.emissive.setHex(0x34d399);
      highlightUpperMat.emissiveIntensity = THREE.MathUtils.damp(highlightUpperMat.emissiveIntensity, upperTargetEmissive, 8, delta);
      highlightCoreMat.emissiveIntensity = THREE.MathUtils.damp(highlightCoreMat.emissiveIntensity, coreTargetEmissive, 8, delta);
      highlightLowerMat.emissiveIntensity = THREE.MathUtils.damp(highlightLowerMat.emissiveIntensity, lowerTargetEmissive, 8, delta);

      // Recovery aura plinth ring glow
      const rec = p.recoveryScore ?? 72;
      const ringColor = rec >= 75 ? 0x34d399 : rec >= 50 ? 0xf43f8e : 0xa855f7;
      haloRingMat.emissive.setHex(ringColor);
      haloRingMat.color.setHex(ringColor);

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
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

  return (
    <div className="relative h-[470px] w-full overflow-hidden rounded-3xl border border-white/[0.1] bg-[#09090B] sm:h-[520px]">
      {/* Dedicated WebGL Mount Container — unobstructed center */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Biometric Readout (solid rgba, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute left-4 top-4 rounded-xl border border-white/10 bg-[#0E0F13]/90 px-3.5 py-2.5">
        <p className="text-[11px] font-semibold text-[#F43F8E]">
          Interactive 3D Twin · {mode === 'current' ? 'Current State' : 'Goal Projection'}
        </p>
        <p className="font-mono-tabular mt-0.5 text-xs text-[#FAF8F5]">
          {heightCm} cm · {weightKg} kg {bodyFatPct ? `· ${bodyFatPct}% BF` : ''}
        </p>
        <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
          {focusMeta.title} — Drag to orbit · Scroll to zoom
        </p>
      </div>

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-3 left-1/2 z-10 flex w-[94%] max-w-2xl -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockCollapsed(v => !v)}
          className="mb-1.5 inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-white/15 bg-[#121318]/95 px-3.5 text-[11px] font-semibold text-[#D1D5DB] hover:text-white"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5 text-[#F43F8E]" />
              <span>Show Twin Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5 text-[#F43F8E]" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-full space-y-2 rounded-2xl border border-white/12 bg-[#0E0F13]/95 p-3 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-xl border border-white/10 bg-[#09090B] p-0.5">
                {(['current', 'projected'] as const).map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold capitalize whitespace-nowrap transition ${
                      mode === m ? 'bg-[#E11D74] text-white' : 'text-[#9CA3AF] hover:text-white'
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
                        ? 'border-[#A855F7] bg-[#A855F7]/20 text-white'
                        : 'border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white'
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
                  className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/10 bg-[#121318] text-[#9CA3AF] hover:text-white"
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
                        : 'bg-white/[0.04] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#9CA3AF]">{focusMeta.detail}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
