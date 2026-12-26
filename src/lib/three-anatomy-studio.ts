import * as THREE from 'three';

export interface RenderProfile {
  tier: 'high' | 'mobile' | 'software';
  texSize: number;
  radialSegs: number;
  latheSegs: number;
  shadowSize: number;
  maxDpr: number;
  enableSoftbox: boolean;
}

export function detectRenderProfile(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): RenderProfile {
  if (isSoftwareGl) {
    return {
      tier: 'software',
      texSize: 256,
      radialSegs: 14,
      latheSegs: 16,
      shadowSize: 512,
      maxDpr: 1,
      enableSoftbox: false,
    };
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const lowCores =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4;
  const maxTexSize = renderer.capabilities.maxTextureSize || 4096;

  if (isMobileUa || lowCores || maxTexSize < 4096) {
    return {
      tier: 'mobile',
      texSize: 256,
      radialSegs: 18,
      latheSegs: 20,
      shadowSize: 512,
      maxDpr: 1.5,
      enableSoftbox: true,
    };
  }

  return {
    tier: 'high',
    texSize: 512,
    radialSegs: 24,
    latheSegs: 28,
    shadowSize: 1024,
    maxDpr: 2,
    enableSoftbox: true,
  };
}

export interface ProceduralStudioTextures {
  skinColorMap: THREE.CanvasTexture;
  skinRoughnessMap: THREE.CanvasTexture;
  skinBumpMap: THREE.CanvasTexture;
  fabricAlbedoMap: THREE.CanvasTexture;
  fabricBumpMap: THREE.CanvasTexture;
  floorAlbedoMap: THREE.CanvasTexture;
  floorRoughnessMap: THREE.CanvasTexture;
  leatherGrainMap: THREE.CanvasTexture;
  steelKnurlMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for procedural texture generation');
  }
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createProceduralStudioTextures(
  renderer: THREE.WebGLRenderer,
  texSize = 512,
): ProceduralStudioTextures {
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy() || 1);

  // 1. Photorealistic Human Skin Albedo + Roughness + Dermal Pore Bump
  const [skinC, skinCtx] = makeCanvas(texSize);
  const skinGrad = skinCtx.createLinearGradient(0, 0, 0, texSize);
  skinGrad.addColorStop(0, '#c89270');
  skinGrad.addColorStop(0.5, '#bf8663');
  skinGrad.addColorStop(1, '#b57b58');
  skinCtx.fillStyle = skinGrad;
  skinCtx.fillRect(0, 0, texSize, texSize);

  const randSkin = seededRand(1337);
  const patchCount = Math.floor((texSize * texSize) / 140);
  for (let i = 0; i < patchCount; i++) {
    const x = randSkin() * texSize;
    const y = randSkin() * texSize;
    const r = 1.2 + randSkin() * 4.5;
    skinCtx.fillStyle =
      randSkin() > 0.5 ? 'rgba(216, 152, 118, 0.08)' : 'rgba(148, 92, 66, 0.07)';
    skinCtx.beginPath();
    skinCtx.arc(x, y, r, 0, Math.PI * 2);
    skinCtx.fill();
  }
  const skinColorMap = new THREE.CanvasTexture(skinC);
  skinColorMap.colorSpace = THREE.SRGBColorSpace;
  skinColorMap.wrapS = THREE.RepeatWrapping;
  skinColorMap.wrapT = THREE.RepeatWrapping;
  skinColorMap.anisotropy = aniso;

  const [skinRC, skinRCtx] = makeCanvas(texSize);
  skinRCtx.fillStyle = 'rgb(138, 138, 138)'; // ~0.54 natural skin roughness
  skinRCtx.fillRect(0, 0, texSize, texSize);
  const [skinBC, skinBCtx] = makeCanvas(texSize);
  skinBCtx.fillStyle = 'rgb(128, 128, 128)';
  skinBCtx.fillRect(0, 0, texSize, texSize);
  const poreCount = Math.floor((texSize * texSize) / 48);
  for (let i = 0; i < poreCount; i++) {
    const x = randSkin() * texSize;
    const y = randSkin() * texSize;
    const shade = 115 + Math.floor(randSkin() * 38);
    skinRCtx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    skinRCtx.fillRect(x, y, 1.5, 1.5);
    const b = 112 + Math.floor(randSkin() * 32);
    skinBCtx.fillStyle = `rgb(${b}, ${b}, ${b})`;
    skinBCtx.fillRect(x, y, 1.3, 1.3);
  }
  const skinRoughnessMap = new THREE.CanvasTexture(skinRC);
  skinRoughnessMap.wrapS = THREE.RepeatWrapping;
  skinRoughnessMap.wrapT = THREE.RepeatWrapping;

  const skinBumpMap = new THREE.CanvasTexture(skinBC);
  skinBumpMap.wrapS = THREE.RepeatWrapping;
  skinBumpMap.wrapT = THREE.RepeatWrapping;

  // 2. Luxury Compression Knit Athletic Fabric (Carbon Obsidian Weave)
  const [fabC, fabCtx] = makeCanvas(texSize);
  const [fabBC, fabBCtx] = makeCanvas(texSize);
  fabCtx.fillStyle = '#151922';
  fabCtx.fillRect(0, 0, texSize, texSize);
  fabBCtx.fillStyle = 'rgb(128, 128, 128)';
  fabBCtx.fillRect(0, 0, texSize, texSize);

  const step = Math.max(4, Math.floor(texSize / 64));
  for (let y = 0; y < texSize; y += step) {
    for (let x = 0; x < texSize; x += step) {
      const odd = ((x + y) / step) % 2 === 0;
      fabCtx.fillStyle = odd ? 'rgba(42, 50, 66, 0.28)' : 'rgba(10, 12, 17, 0.35)';
      fabCtx.fillRect(x, y, step - 1, step - 1);
      fabBCtx.fillStyle = odd ? 'rgb(154, 154, 154)' : 'rgb(104, 104, 104)';
      fabBCtx.fillRect(x, y, step - 1, step - 1);
    }
  }
  const fabricAlbedoMap = new THREE.CanvasTexture(fabC);
  fabricAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  fabricAlbedoMap.wrapS = THREE.RepeatWrapping;
  fabricAlbedoMap.wrapT = THREE.RepeatWrapping;
  fabricAlbedoMap.repeat.set(3, 3);
  fabricAlbedoMap.anisotropy = aniso;

  const fabricBumpMap = new THREE.CanvasTexture(fabBC);
  fabricBumpMap.wrapS = THREE.RepeatWrapping;
  fabricBumpMap.wrapT = THREE.RepeatWrapping;
  fabricBumpMap.repeat.set(3, 3);

  // 3. Architectural Matte Gym Rubber Studio Floor
  const [flC, flCtx] = makeCanvas(texSize);
  const [flRC, flRCtx] = makeCanvas(texSize);
  flCtx.fillStyle = '#0d1016';
  flCtx.fillRect(0, 0, texSize, texSize);
  flRCtx.fillStyle = 'rgb(188, 188, 188)';
  flRCtx.fillRect(0, 0, texSize, texSize);

  const randFloor = seededRand(4242);
  const flecks = Math.floor((texSize * texSize) / 28);
  for (let i = 0; i < flecks; i++) {
    const x = randFloor() * texSize;
    const y = randFloor() * texSize;
    const isEmerald = randFloor() > 0.965;
    flCtx.fillStyle = isEmerald
      ? 'rgba(16, 185, 129, 0.22)'
      : randFloor() > 0.5
      ? 'rgba(38, 45, 58, 0.38)'
      : 'rgba(6, 7, 10, 0.42)';
    flCtx.fillRect(x, y, 2, 2);
    const rv = 155 + Math.floor(randFloor() * 65);
    flRCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
    flRCtx.fillRect(x, y, 2, 2);
  }
  const floorAlbedoMap = new THREE.CanvasTexture(flC);
  floorAlbedoMap.colorSpace = THREE.SRGBColorSpace;
  floorAlbedoMap.wrapS = THREE.RepeatWrapping;
  floorAlbedoMap.wrapT = THREE.RepeatWrapping;
  floorAlbedoMap.repeat.set(4, 4);
  floorAlbedoMap.anisotropy = aniso;

  const floorRoughnessMap = new THREE.CanvasTexture(flRC);
  floorRoughnessMap.wrapS = THREE.RepeatWrapping;
  floorRoughnessMap.wrapT = THREE.RepeatWrapping;
  floorRoughnessMap.repeat.set(4, 4);

  // 4. Pebbled Matte Leather for Bench & Floor Mat
  const [ltC, ltCtx] = makeCanvas(texSize);
  ltCtx.fillStyle = '#141820';
  ltCtx.fillRect(0, 0, texSize, texSize);
  const randLeather = seededRand(777);
  const cells = Math.floor((texSize * texSize) / 55);
  for (let i = 0; i < cells; i++) {
    const x = randLeather() * texSize;
    const y = randLeather() * texSize;
    ltCtx.fillStyle =
      randLeather() > 0.5 ? 'rgba(34, 40, 52, 0.4)' : 'rgba(8, 10, 14, 0.45)';
    ltCtx.beginPath();
    ltCtx.arc(x, y, 1.5 + randLeather() * 2, 0, Math.PI * 2);
    ltCtx.fill();
  }
  const leatherGrainMap = new THREE.CanvasTexture(ltC);
  leatherGrainMap.colorSpace = THREE.SRGBColorSpace;
  leatherGrainMap.wrapS = THREE.RepeatWrapping;
  leatherGrainMap.wrapT = THREE.RepeatWrapping;
  leatherGrainMap.repeat.set(2, 4);

  // 5. Diamond-Knurled Brushed Steel for Olympic Bar & Dumbbell Handles
  const [stC, stCtx] = makeCanvas(texSize);
  stCtx.fillStyle = '#cfd7e4';
  stCtx.fillRect(0, 0, texSize, texSize);
  const kStep = Math.max(4, Math.floor(texSize / 48));
  stCtx.strokeStyle = 'rgba(70, 82, 102, 0.36)';
  stCtx.lineWidth = 1;
  for (let i = -texSize; i < texSize * 2; i += kStep) {
    stCtx.beginPath();
    stCtx.moveTo(i, 0);
    stCtx.lineTo(i + texSize, texSize);
    stCtx.stroke();
    stCtx.beginPath();
    stCtx.moveTo(i, texSize);
    stCtx.lineTo(i + texSize, 0);
    stCtx.stroke();
  }
  const steelKnurlMap = new THREE.CanvasTexture(stC);
  steelKnurlMap.colorSpace = THREE.SRGBColorSpace;
  steelKnurlMap.wrapS = THREE.RepeatWrapping;
  steelKnurlMap.wrapT = THREE.RepeatWrapping;
  steelKnurlMap.repeat.set(4, 1);

  return {
    skinColorMap,
    skinRoughnessMap,
    skinBumpMap,
    fabricAlbedoMap,
    fabricBumpMap,
    floorAlbedoMap,
    floorRoughnessMap,
    leatherGrainMap,
    steelKnurlMap,
    dispose: () => {
      skinColorMap.dispose();
      skinRoughnessMap.dispose();
      skinBumpMap.dispose();
      fabricAlbedoMap.dispose();
      fabricBumpMap.dispose();
      floorAlbedoMap.dispose();
      floorRoughnessMap.dispose();
      leatherGrainMap.dispose();
      steelKnurlMap.dispose();
    },
  };
}

/**
 * Generates an organic tapered LatheGeometry along Y axis from [radius, y] profile tuples.
 */
export function buildTaperedLathe(
  profile: Array<[number, number]>,
  segments: number,
  scaleX = 1,
  scaleZ = 1,
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds machined Olympic weight plates using LatheGeometry with outer bumper lip & recessed hub.
 */
export function createOlympicPlateGeometry(segments: number): THREE.LatheGeometry {
  return buildTaperedLathe(
    [
      [0.025, -0.022],
      [0.068, -0.022],
      [0.075, -0.014],
      [0.145, -0.014],
      [0.155, -0.023],
      [0.188, -0.023],
      [0.194, -0.015],
      [0.194, 0.015],
      [0.188, 0.023],
      [0.155, 0.023],
      [0.145, 0.014],
      [0.075, 0.014],
      [0.068, 0.022],
      [0.025, 0.022],
    ],
    segments,
  );
}

/**
 * Builds sculpted cast-iron kettlebell body with flat anti-roll base & curved shoulder taper.
 */
export function createKettlebellBodyGeometry(segments: number): THREE.LatheGeometry {
  return buildTaperedLathe(
    [
      [0.001, -0.095],
      [0.068, -0.095],
      [0.092, -0.065],
      [0.108, -0.015],
      [0.104, 0.038],
      [0.082, 0.076],
      [0.048, 0.092],
      [0.001, 0.092],
    ],
    segments,
  );
}
