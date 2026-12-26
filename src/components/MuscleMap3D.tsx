import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { AnatomicalMuscleId } from '@/types/physique';
import { ANATOMICAL_MUSCLE_LABELS } from '@/lib/physique-architect';
import { useMotionPreferences } from '@/lib/motion';

interface MuscleMap3DProps {
  primaryMuscles: AnatomicalMuscleId[];
  secondaryMuscles: AnatomicalMuscleId[];
  focusAreas?: AnatomicalMuscleId[];
  selectedMuscle: AnatomicalMuscleId | null;
  selectedExerciseName: string;
  gender?: 'male' | 'female';
  onSelectMuscle?: (muscle: AnatomicalMuscleId) => void;
  heightClass?: string;
}

type ViewPresetKey = 'anterior' | 'posterior' | 'profile_left' | 'studio';

const CAMERA_PRESETS: Record<
  ViewPresetKey,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  studio: { pos: [1.35, 1.48, 2.35], target: [0, 1.0, 0], label: '3/4 Studio' },
  anterior: { pos: [0, 1.32, 2.55], target: [0, 1.0, 0], label: 'Front' },
  posterior: { pos: [0, 1.32, -2.55], target: [0, 1.0, 0], label: 'Back' },
  profile_left: { pos: [-2.45, 1.28, 0.35], target: [0, 1.0, 0], label: 'Side' },
};

const ALL_MUSCLE_IDS: AnatomicalMuscleId[] = [
  'chest',
  'shoulders',
  'back',
  'arms',
  'core',
  'glutes',
  'legs',
];

const COLOR_NEUTRAL = new THREE.Color('#222733');
const COLOR_NEUTRAL_EMISSIVE = new THREE.Color('#080A0F');
const COLOR_PRIMARY = new THREE.Color('#10B981');
const COLOR_PRIMARY_EMISSIVE = new THREE.Color('#059669');
const COLOR_SECONDARY = new THREE.Color('#D6B98C');
const COLOR_SECONDARY_EMISSIVE = new THREE.Color('#8C6D46');
const COLOR_FOCUS = new THREE.Color('#CBD5E1');
const COLOR_FOCUS_EMISSIVE = new THREE.Color('#475569');
const COLOR_HOVER_TINT = new THREE.Color('#FFFFFF');

export const MuscleMap3D: React.FC<MuscleMap3DProps> = ({
  primaryMuscles,
  secondaryMuscles,
  focusAreas = [],
  selectedMuscle,
  selectedExerciseName,
  gender = 'male',
  onSelectMuscle,
  heightClass = 'h-[400px] sm:h-[440px]',
}) => {
  const { prefersReducedMotion, canAnimate } = useMotionPreferences();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewPreset, setViewPreset] = useState<ViewPresetKey>('studio');
  const [hoveredMuscle, setHoveredMuscle] = useState<AnatomicalMuscleId | null>(null);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const propsRef = useRef({
    primaryMuscles,
    secondaryMuscles,
    focusAreas,
    selectedMuscle,
    selectedExerciseName,
    hoveredMuscle,
    viewPreset,
    gender,
    onSelectMuscle,
    prefersReducedMotion,
    canAnimate,
  });

  propsRef.current = {
    primaryMuscles,
    secondaryMuscles,
    focusAreas,
    selectedMuscle,
    selectedExerciseName,
    hoveredMuscle,
    viewPreset,
    gender,
    onSelectMuscle,
    prefersReducedMotion,
    canAnimate,
  };

  const presetTriggerRef = useRef<{ preset: ViewPresetKey; triggerId: number }>({
    preset: 'studio',
    triggerId: 0,
  });

  const handleSelectPreset = (nextPreset: ViewPresetKey) => {
    setViewPreset(nextPreset);
    presetTriggerRef.current = {
      preset: nextPreset,
      triggerId: presetTriggerRef.current.triggerId + 1,
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07080B');
    scene.fog = new THREE.FogExp2('#07080B', 0.085);

    const width = container.clientWidth || 420;
    const height = container.clientHeight || 420;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(...CAMERA_PRESETS.studio.pos);

    let renderer: THREE.WebGLRenderer;
    let isSoftwareGl = false;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });

      const glCtx = renderer.getContext();
      if (!glCtx) {
        renderer.dispose();
        throw new Error('WebGL context unavailable');
      }
      const glRenderer = String(glCtx.getParameter(glCtx.RENDERER) || '');
      isSoftwareGl = /swiftshader|llvmpipe|software|microsoft basic render/i.test(glRenderer);

      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      setWebglUnavailable(false);
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 1.65;
    controls.maxDistance = 3.9;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.target.set(...CAMERA_PRESETS.studio.target);
    controls.update();

    // Luxury architectural lighting: cool silver ambient, warm champagne key, emerald rim
    const hemiLight = new THREE.HemisphereLight('#F1F5F9', '#0B0D12', 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF8EE', 1.45);
    keyLight.position.set(2.8, 4.2, 3.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#94A3B8', 0.6);
    fillLight.position.set(-3.2, 2.2, 1.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#10B981', 0.85);
    rimLight.position.set(0.2, 2.8, -3.5);
    scene.add(rimLight);

    // Honed obsidian pedestal & champagne calibration ring
    const stageGroup = new THREE.Group();
    const grid = new THREE.GridHelper(6, 16, '#232836', '#12151E');
    grid.position.y = 0;
    stageGroup.add(grid);

    const pedestalGeo = new THREE.CylinderGeometry(0.68, 0.75, 0.06, 48);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#11131A',
      roughness: 0.42,
      metalness: 0.75,
    });
    const pedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestalMesh.position.y = 0.03;
    stageGroup.add(pedestalMesh);

    const ringGeo = new THREE.TorusGeometry(0.69, 0.011, 14, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#D6B98C',
      emissive: '#8C6D46',
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.85,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.062;
    stageGroup.add(ringMesh);
    scene.add(stageGroup);

    // Sculpted anatomical rig root
    const figureGroup = new THREE.Group();
    figureGroup.position.y = 0.06;
    scene.add(figureGroup);

    const geometriesToDispose: THREE.BufferGeometry[] = [pedestalGeo, ringGeo];
    const materialsToDispose: THREE.Material[] = [pedestalMat, ringMat];
    const clickableMeshes: THREE.Mesh[] = [];

    const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometriesToDispose.push(g);
      return g;
    };

    const shellMat = new THREE.MeshStandardMaterial({
      color: '#171A23',
      roughness: 0.52,
      metalness: 0.18,
    });
    const jointMat = new THREE.MeshStandardMaterial({
      color: '#212533',
      roughness: 0.4,
      metalness: 0.35,
    });
    materialsToDispose.push(shellMat, jointMat);

    // Create dedicated interactive PBR materials per muscle group
    const muscleMaterials = {} as Record<AnatomicalMuscleId, THREE.MeshPhysicalMaterial>;
    const muscleGroups = {} as Record<AnatomicalMuscleId, THREE.Group>;
    for (const id of ALL_MUSCLE_IDS) {
      const mat = new THREE.MeshPhysicalMaterial({
        color: COLOR_NEUTRAL.clone(),
        emissive: COLOR_NEUTRAL_EMISSIVE.clone(),
        emissiveIntensity: 0.15,
        roughness: 0.38,
        metalness: 0.12,
        clearcoat: 0.25,
        clearcoatRoughness: 0.35,
      });
      muscleMaterials[id] = mat;
      materialsToDispose.push(mat);

      const grp = new THREE.Group();
      grp.name = `muscle_group_${id}`;
      figureGroup.add(grp);
      muscleGroups[id] = grp;
    }

    const shoulderScale = gender === 'female' ? 0.9 : 1.04;
    const hipWidthScale = gender === 'female' ? 1.08 : 0.96;

    const addMusclePart = (
      muscleId: AnatomicalMuscleId,
      geo: THREE.BufferGeometry,
      pos: [number, number, number],
      rot: [number, number, number] = [0, 0, 0],
      scale: [number, number, number] = [1, 1, 1],
    ) => {
      registerGeo(geo);
      const mesh = new THREE.Mesh(geo, muscleMaterials[muscleId]);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      mesh.scale.set(...scale);
      mesh.userData = { muscleId };
      muscleGroups[muscleId].add(mesh);
      clickableMeshes.push(mesh);
      return mesh;
    };

    const addShellPart = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      pos: [number, number, number],
      rot: [number, number, number] = [0, 0, 0],
      scale: [number, number, number] = [1, 1, 1],
    ) => {
      registerGeo(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      mesh.scale.set(...scale);
      figureGroup.add(mesh);
      return mesh;
    };

    // --- Neutral Anatomical Skeleton/Mannequin Shell ---
    // Head + Neck + Jawline
    addShellPart(new THREE.SphereGeometry(0.112, 24, 24), shellMat, [0, 1.7, 0], [0, 0, 0], [0.92, 1.12, 0.98]);
    addShellPart(new THREE.CylinderGeometry(0.052, 0.062, 0.12, 16), shellMat, [0, 1.54, -0.005]);
    // Core Torso Ribcage + Pelvis core chassis
    addShellPart(
      new THREE.CylinderGeometry(0.17 * shoulderScale, 0.132, 0.42, 24),
      shellMat,
      [0, 1.26, 0],
      [0, 0, 0],
      [1, 1, 0.68],
    );
    addShellPart(
      new THREE.CylinderGeometry(0.136 * hipWidthScale, 0.145 * hipWidthScale, 0.18, 22),
      shellMat,
      [0, 0.96, 0],
      [0, 0, 0],
      [1, 1, 0.72],
    );
    // Knees, Ankles, Feet & Hands
    [-1, 1].forEach(side => {
      const s = side;
      addShellPart(new THREE.SphereGeometry(0.052, 16, 16), jointMat, [s * 0.1 * hipWidthScale, 0.5, 0.01]);
      addShellPart(new THREE.SphereGeometry(0.036, 14, 14), jointMat, [s * 0.1 * hipWidthScale, 0.09, -0.01]);
      addShellPart(new THREE.BoxGeometry(0.075, 0.05, 0.16), jointMat, [s * 0.1 * hipWidthScale, 0.025, 0.035]);
      addShellPart(new THREE.SphereGeometry(0.036, 14, 14), jointMat, [s * (0.285 * shoulderScale), 0.89, 0.02]);
    });

    // --- 1. CHEST (Pectoralis Major Upper & Lower Plates) ---
    [-1, 1].forEach(side => {
      addMusclePart(
        'chest',
        new THREE.SphereGeometry(0.088, 22, 18),
        [side * 0.078 * shoulderScale, 1.33, 0.082],
        [0.12, side * 0.24, side * -0.14],
        [1.08 * shoulderScale, 0.82, 0.56],
      );
      addMusclePart(
        'chest',
        new THREE.SphereGeometry(0.058, 18, 14),
        [side * 0.068 * shoulderScale, 1.39, 0.072],
        [-0.15, side * 0.18, side * 0.22],
        [1.15 * shoulderScale, 0.55, 0.48],
      );
    });

    // --- 2. SHOULDERS (Anterior, Lateral & Posterior Deltoid Caps) ---
    [-1, 1].forEach(side => {
      const sx = side * 0.215 * shoulderScale;
      // Lateral delt dome
      addMusclePart(
        'shoulders',
        new THREE.SphereGeometry(0.068, 20, 18),
        [sx, 1.405, 0.0],
        [0, 0, side * -0.25],
        [0.95, 1.18, 0.95],
      );
      // Anterior delt
      addMusclePart(
        'shoulders',
        new THREE.CapsuleGeometry(0.038, 0.055, 8, 14),
        [sx - side * 0.018, 1.385, 0.042],
        [0.35, 0, side * -0.2],
        [1, 1, 0.88],
      );
      // Posterior delt
      addMusclePart(
        'shoulders',
        new THREE.CapsuleGeometry(0.038, 0.055, 8, 14),
        [sx - side * 0.015, 1.39, -0.045],
        [-0.35, 0, side * -0.18],
        [1, 1, 0.88],
      );
    });

    // --- 3. BACK (Trapezius, Lats, Rhomboids, Spinal Erectors) ---
    // Upper/Mid Trapezius hood
    addMusclePart(
      'back',
      new THREE.ConeGeometry(0.15 * shoulderScale, 0.22, 6),
      [0, 1.44, -0.07],
      [-Math.PI + 0.18, Math.PI / 6, 0],
      [1.05, 1, 0.45],
    );
    [-1, 1].forEach(side => {
      // Latissimus Dorsi V-wing
      addMusclePart(
        'back',
        new THREE.SphereGeometry(0.095, 20, 18),
        [side * 0.105 * shoulderScale, 1.24, -0.072],
        [0.12, side * -0.28, side * 0.22],
        [1.02 * shoulderScale, 1.45, 0.5],
      );
      // Rhomboids & Mid Traps
      addMusclePart(
        'back',
        new THREE.CapsuleGeometry(0.044, 0.1, 8, 14),
        [side * 0.055, 1.34, -0.088],
        [0, 0, side * 0.18],
        [1, 1, 0.56],
      );
      // Lower Erector Spinae columns
      addMusclePart(
        'back',
        new THREE.CapsuleGeometry(0.036, 0.14, 8, 12),
        [side * 0.036, 1.07, -0.078],
        [0.06, 0, 0],
        [0.95, 1, 0.68],
      );
    });

    // --- 4. ARMS (Biceps, Triceps, Forearms) ---
    [-1, 1].forEach(side => {
      const upperArmX = side * 0.242 * shoulderScale;
      const lowerArmX = side * 0.275 * shoulderScale;
      // Biceps Brachii (anterior upper arm)
      addMusclePart(
        'arms',
        new THREE.CapsuleGeometry(0.043, 0.13, 10, 16),
        [upperArmX, 1.22, 0.022],
        [0.05, 0, side * -0.14],
        [0.95, 1, 1.08],
      );
      // Triceps Brachii (posterior upper arm)
      addMusclePart(
        'arms',
        new THREE.CapsuleGeometry(0.045, 0.135, 10, 16),
        [upperArmX, 1.23, -0.026],
        [-0.04, 0, side * -0.14],
        [1.02, 1, 1.08],
      );
      // Forearm Flexor / Brachioradialis
      addMusclePart(
        'arms',
        new THREE.CapsuleGeometry(0.036, 0.14, 10, 14),
        [lowerArmX, 1.01, 0.015],
        [-0.12, 0, side * -0.1],
        [0.95, 1, 0.95],
      );
    });

    // --- 5. CORE (Rectus Abdominis 6-pack + External Obliques) ---
    [-1, 1].forEach(side => {
      [1.19, 1.11, 1.03].forEach((yPos, idx) => {
        addMusclePart(
          'core',
          new THREE.SphereGeometry(0.04, 16, 12),
          [side * 0.036, yPos, 0.095 - idx * 0.004],
          [0, side * 0.12, 0],
          [1.0, 0.88, 0.56],
        );
      });
      // External Obliques
      addMusclePart(
        'core',
        new THREE.CapsuleGeometry(0.042, 0.15, 8, 14),
        [side * 0.115, 1.1, 0.028],
        [0.14, 0, side * -0.12],
        [0.75, 1.05, 0.9],
      );
    });

    // --- 6. GLUTES (Gluteus Maximus & Medius) ---
    [-1, 1].forEach(side => {
      addMusclePart(
        'glutes',
        new THREE.SphereGeometry(0.088 * hipWidthScale, 22, 18),
        [side * 0.072 * hipWidthScale, 0.91, -0.068],
        [-0.12, side * -0.18, 0],
        [1.02, 1.08, 0.85],
      );
      addMusclePart(
        'glutes',
        new THREE.SphereGeometry(0.06 * hipWidthScale, 18, 14),
        [side * 0.118 * hipWidthScale, 0.96, -0.028],
        [0, 0, side * 0.18],
        [0.72, 1.0, 0.85],
      );
    });

    // --- 7. LEGS (Quads, Hamstrings, Calves) ---
    [-1, 1].forEach(side => {
      const legX = side * 0.098 * hipWidthScale;
      // Quadriceps sweep & vastus medialis
      addMusclePart(
        'legs',
        new THREE.CapsuleGeometry(0.068, 0.24, 12, 18),
        [legX, 0.7, 0.026],
        [0.04, 0, side * 0.03],
        [1.04, 1, 1.06],
      );
      // Hamstrings posterior belly
      addMusclePart(
        'legs',
        new THREE.CapsuleGeometry(0.064, 0.23, 12, 18),
        [legX, 0.71, -0.032],
        [-0.03, 0, side * 0.02],
        [1.0, 1, 1.02],
      );
      // Gastrocnemius / Calf diamond
      addMusclePart(
        'legs',
        new THREE.CapsuleGeometry(0.049, 0.2, 12, 16),
        [legX, 0.29, -0.016],
        [-0.05, 0, 0],
        [0.98, 1, 1.08],
      );
      // Shin / Tibialis anterior support
      addMusclePart(
        'legs',
        new THREE.CapsuleGeometry(0.036, 0.22, 10, 14),
        [legX, 0.29, 0.012],
        [0.03, 0, 0],
        [0.92, 1, 0.92],
      );
    });

    // Raycasting setup
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(99, 99);
    let lastRaycastMs = 0;

    const handlePointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastMs < 55) return;
      lastRaycastMs = now;

      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitMuscle = hits[0].object.userData.muscleId as AnatomicalMuscleId | undefined;
        if (hitMuscle) {
          renderer.domElement.style.cursor = 'pointer';
          setHoveredMuscle(prev => (prev === hitMuscle ? prev : hitMuscle));
          return;
        }
      }
      renderer.domElement.style.cursor = 'grab';
      setHoveredMuscle(prev => (prev === null ? prev : null));
    };

    const handlePointerLeave = () => {
      setHoveredMuscle(null);
      renderer.domElement.style.cursor = 'grab';
    };

    const handleClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitMuscle = hits[0].object.userData.muscleId as AnatomicalMuscleId | undefined;
        if (hitMuscle && propsRef.current.onSelectMuscle) {
          propsRef.current.onSelectMuscle(hitMuscle);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('click', handleClick);

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const nextW = Math.max(240, Math.floor(entry.contentRect.width));
        const nextH = Math.max(260, Math.floor(entry.contentRect.height));
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(nextW, nextH);
      }
    });
    resizeObserver.observe(container);

    // Pre-allocated animation state (zero per-frame allocations)
    const targetColor = new THREE.Color();
    const targetEmissive = new THREE.Color();
    const desiredCamPos = new THREE.Vector3(...CAMERA_PRESETS.studio.pos);
    const desiredTarget = new THREE.Vector3(...CAMERA_PRESETS.studio.target);
    let lastHandledTrigger = presetTriggerRef.current.triggerId;
    let lastExerciseName = propsRef.current.selectedExerciseName;
    let exerciseSurgeUntil = 0;
    let transitioningCamera = false;
    let rafId = 0;
    let timerId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const scheduleNext = () => {
      if (disposed || document.hidden) return;
      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          rafId = window.requestAnimationFrame(animate);
        }, 70);
      } else {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    const animate = (now: number) => {
      if (disposed || document.hidden) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (presetTriggerRef.current.triggerId !== lastHandledTrigger) {
        lastHandledTrigger = presetTriggerRef.current.triggerId;
        const p = CAMERA_PRESETS[presetTriggerRef.current.preset];
        desiredCamPos.set(...p.pos);
        desiredTarget.set(...p.target);
        transitioningCamera = true;
      }

      if (propsRef.current.selectedExerciseName !== lastExerciseName) {
        lastExerciseName = propsRef.current.selectedExerciseName;
        exerciseSurgeUntil = now + 950;
      }

      const {
        primaryMuscles: prim,
        secondaryMuscles: sec,
        focusAreas: foc,
        selectedMuscle: sel,
        hoveredMuscle: hov,
        prefersReducedMotion: reduced,
        canAnimate: animAllowed,
      } = propsRef.current;

      if (transitioningCamera) {
        if (reduced) {
          camera.position.copy(desiredCamPos);
          controls.target.copy(desiredTarget);
          transitioningCamera = false;
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 7, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 7, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 7, dt);
          if (camera.position.distanceTo(desiredCamPos) < 0.02) {
            transitioningCamera = false;
          }
        }
      }

      // Physiological emerald contraction wave on active target muscles
      const elapsedSec = now * 0.001;
      const surgeActive = !reduced && animAllowed && now < exerciseSurgeUntil;
      const contractionWave = !reduced && animAllowed ? 0.16 * (0.5 + 0.5 * Math.sin(elapsedSec * 3.1)) : 0;
      const surgeBonus = surgeActive ? 0.24 : 0;

      for (const mId of ALL_MUSCLE_IDS) {
        const mat = muscleMaterials[mId];
        const isPrimary = prim.includes(mId);
        const isSecondary = !isPrimary && sec.includes(mId);
        const isFocus = !isPrimary && !isSecondary && foc.includes(mId);
        const isHovered = hov === mId || sel === mId;

        let targetIntensity = 0.14;
        if (isPrimary) {
          targetColor.copy(COLOR_PRIMARY);
          targetEmissive.copy(COLOR_PRIMARY_EMISSIVE);
          targetIntensity = (isHovered ? 0.94 : 0.64) + contractionWave + surgeBonus;
        } else if (isSecondary) {
          targetColor.copy(COLOR_SECONDARY);
          targetEmissive.copy(COLOR_SECONDARY_EMISSIVE);
          targetIntensity = (isHovered ? 0.68 : 0.42) + contractionWave * 0.35;
        } else if (isFocus) {
          targetColor.copy(COLOR_FOCUS);
          targetEmissive.copy(COLOR_FOCUS_EMISSIVE);
          targetIntensity = isHovered ? 0.54 : 0.28;
        } else {
          targetColor.copy(COLOR_NEUTRAL);
          targetEmissive.copy(COLOR_NEUTRAL_EMISSIVE);
          targetIntensity = isHovered ? 0.36 : 0.12;
        }

        if (isHovered) {
          targetColor.lerp(COLOR_HOVER_TINT, 0.18);
        }

        const lerpAlpha = reduced ? 1 : Math.min(1, dt * 9);
        mat.color.lerp(targetColor, lerpAlpha);
        mat.emissive.lerp(targetEmissive, lerpAlpha);
        mat.emissiveIntensity = reduced
          ? targetIntensity
          : THREE.MathUtils.damp(mat.emissiveIntensity, targetIntensity, 8, dt);
      }

      controls.update();
      renderer.render(scene, camera);
      scheduleNext();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && !disposed) {
        lastTime = performance.now();
        scheduleNext();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('click', handleClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      geometriesToDispose.forEach(g => g.dispose());
      materialsToDispose.forEach(m => m.dispose());
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [gender]);

  const activeInspectMuscle = hoveredMuscle ?? selectedMuscle;
  const activeRole = activeInspectMuscle
    ? primaryMuscles.includes(activeInspectMuscle)
      ? 'Primary Mover'
      : secondaryMuscles.includes(activeInspectMuscle)
      ? 'Secondary Synergist'
      : focusAreas.includes(activeInspectMuscle)
      ? 'Physique Focus Zone'
      : 'Anatomical Region'
    : null;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#07080B]">
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className={`w-full ${heightClass}`} />

      {webglUnavailable && (
        <div className="absolute inset-x-0 top-0 flex h-[calc(100%-64px)] flex-col items-center justify-center bg-[#07080B] p-6 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#D6B98C]">
            Interactive Muscle Activation Map
          </p>
          <p className="mt-1 max-w-sm text-xs text-[#9CA3AF]">
            3D WebGL preview is unavailable on this browser context. Select any muscle group below to filter exercises.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {ALL_MUSCLE_IDS.map(mId => {
              const isPrim = primaryMuscles.includes(mId);
              const isSec = secondaryMuscles.includes(mId);
              const isSelected = selectedMuscle === mId;
              return (
                <button
                  key={mId}
                  type="button"
                  onClick={() => onSelectMuscle?.(mId)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    isSelected
                      ? 'border-[#10B981] bg-[#10B981]/20 text-white'
                      : isPrim
                      ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#6EE7B7]'
                      : isSec
                      ? 'border-[#D6B98C]/50 bg-[#D6B98C]/10 text-[#EAD7B7]'
                      : 'border-white/10 bg-[#11131A] text-[#D1D5DB]'
                  }`}
                >
                  {ANATOMICAL_MUSCLE_LABELS[mId] ?? mId}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Solid high-contrast top HUD (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
        <div className="rounded-xl border border-white/12 bg-[#0D0F14] px-3 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#D6B98C]">
            3D Interactive Muscle Map
          </div>
          <div className="mt-0.5 text-xs font-semibold text-[#FAF8F5]">
            {activeInspectMuscle ? ANATOMICAL_MUSCLE_LABELS[activeInspectMuscle] : selectedExerciseName}
          </div>
          <div className="text-[11px] text-[#9CA3AF]">
            {activeRole ? `${activeRole} · Click muscle to filter exercises` : 'Drag to orbit · Click any muscle region'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleSelectPreset('studio')}
          aria-label="Reset camera view"
          className="pointer-events-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/12 bg-[#0D0F14] px-3 text-[11px] font-semibold text-[#D1D5DB] hover:border-[#D6B98C]/40 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {/* Collapsible Solid Control Dock */}
      <div className="border-t border-white/[0.08] bg-[#0D0F14] px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#D1D5DB]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" />
              <span>Primary</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#D6B98C]" />
              <span>Secondary</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#CBD5E1]" />
              <span>Goal Focus</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setDockExpanded(v => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9CA3AF] hover:text-white"
          >
            <span>{dockExpanded ? 'Hide Angles' : 'Camera Angles'}</span>
            {dockExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>

        {dockExpanded && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['studio', 'anterior', 'posterior', 'profile_left'] as ViewPresetKey[]).map(key => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectPreset(key)}
                  className={`min-h-[32px] rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap transition ${
                    viewPreset === key
                      ? 'border-[#10B981]/60 bg-[#10B981]/20 text-white'
                      : 'border-white/10 bg-[#13161E] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {CAMERA_PRESETS[key].label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {ALL_MUSCLE_IDS.map(mId => {
                const isSelected = selectedMuscle === mId;
                const isPrim = primaryMuscles.includes(mId);
                return (
                  <button
                    key={mId}
                    type="button"
                    onClick={() => onSelectMuscle?.(mId)}
                    className={`min-h-[30px] rounded-lg border px-2 text-[10px] font-semibold capitalize whitespace-nowrap transition ${
                      isSelected
                        ? 'border-[#10B981] bg-[#10B981]/20 text-white'
                        : isPrim
                        ? 'border-[#10B981]/35 bg-[#10B981]/10 text-[#6EE7B7]'
                        : 'border-white/10 bg-[#13161E] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {mId}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
