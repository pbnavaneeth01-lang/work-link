/**
 * @file materials.ts
 * @description Procedural CanvasTexture generators and calibrated PBR materials
 * for WorkLink's 3D Worksite & Skill Hub (zero external asset/HDR dependencies).
 */

import * as THREE from 'three';

export interface ProceduralTextureSet {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  corrugatedMap: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  hazardMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

export interface WorkSiteMaterials {
  concreteMat: THREE.MeshStandardMaterial;
  asphaltMat: THREE.MeshStandardMaterial;
  curbHazardMat: THREE.MeshStandardMaterial;
  steelYellowMat: THREE.MeshStandardMaterial;
  steelSlateMat: THREE.MeshStandardMaterial;
  warehouseWallMat: THREE.MeshStandardMaterial;
  roofCladdingMat: THREE.MeshStandardMaterial;
  solarGlassMat: THREE.MeshPhysicalMaterial;
  cabGlassMat: THREE.MeshPhysicalMaterial;
  rubberTireMat: THREE.MeshStandardMaterial;
  alloyRimMat: THREE.MeshStandardMaterial;
  emeraldAccentMat: THREE.MeshStandardMaterial;
  timberCrateMat: THREE.MeshStandardMaterial;
  safetyConeMat: THREE.MeshStandardMaterial;
  foliageMat: THREE.MeshStandardMaterial;
  trunkMat: THREE.MeshStandardMaterial;
  lampGlowMat: THREE.MeshStandardMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  textures: ProceduralTextureSet;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createConcreteTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    const shade = 140 + ((i * 29) % 32);
    ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Expansion slab joints
  ctx.strokeStyle = 'rgba(55, 65, 81, 0.45)';
  ctx.lineWidth = 3;
  for (let g = 0; g <= 512; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(512, g);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 8);
  map.anisotropy = maxAniso;

  const [bCanvas, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 3;
  for (let g = 0; g <= 256; g += 64) {
    bCtx.strokeRect(g, 0, 64, 256);
    bCtx.strokeRect(0, g, 256, 64);
  }
  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(8, 8);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createAsphaltTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#2b323c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 512;
    const v = 35 + ((i * 17) % 24);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Center dashed road markings
  ctx.fillStyle = '#eab308';
  for (let x = 24; x < 512; x += 96) {
    ctx.fillRect(x, 250, 48, 12);
  }
  // Edge lines
  ctx.fillStyle = 'rgba(241,245,249,0.75)';
  ctx.fillRect(0, 26, 512, 6);
  ctx.fillRect(0, 480, 512, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createCorrugatedTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(256, 256);
  const [bCanvas, bCtx] = makeCanvas(256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x, 0, 8, 256);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + 8, 0, 8, 256);

    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(x, 0, 8, 256);
    bCtx.fillStyle = '#525252';
    bCtx.fillRect(x + 8, 0, 8, 256);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2);
  map.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 2);
  bump.anisotropy = maxAniso;

  return { map, bump };
}

function createHazardStripeTexture(maxAniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1e293b';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 56, 64);
    ctx.lineTo(x + 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.22)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorkSiteMaterials(maxAnisotropy: number): WorkSiteMaterials {
  const concrete = createConcreteTextures(maxAnisotropy);
  const asphaltMap = createAsphaltTexture(maxAnisotropy);
  const corrugated = createCorrugatedTextures(maxAnisotropy);
  const hazardMap = createHazardStripeTexture(maxAnisotropy);
  const contactShadowMap = createContactShadowTexture();

  const textures: ProceduralTextureSet = {
    concreteMap: concrete.map,
    concreteBump: concrete.bump,
    asphaltMap,
    corrugatedMap: corrugated.map,
    corrugatedBump: corrugated.bump,
    hazardMap,
    contactShadowMap,
  };

  // Roughness & metalness calibrated with clear contrast across materials (>= 0.25 spread)
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concrete.map,
    bumpMap: concrete.bump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.04,
  });

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltMap,
    roughness: 0.92,
    metalness: 0.02,
  });

  const curbHazardMat = new THREE.MeshStandardMaterial({
    map: hazardMap,
    roughness: 0.72,
    metalness: 0.08,
  });

  const steelYellowMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    roughness: 0.36,
    metalness: 0.65,
  });

  const steelSlateMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.42,
    metalness: 0.72,
  });

  const warehouseWallMat = new THREE.MeshStandardMaterial({
    map: corrugated.map,
    bumpMap: corrugated.bump,
    bumpScale: 0.06,
    color: '#e2e8f0',
    roughness: 0.52,
    metalness: 0.35,
  });

  const roofCladdingMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.48,
    metalness: 0.55,
  });

  const solarGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#0f172a',
    emissive: '#0c4a6e',
    emissiveIntensity: 0.15,
    roughness: 0.1,
    metalness: 0.85,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  const cabGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#38bdf8',
    roughness: 0.08,
    metalness: 0.15,
    transmission: 0.55,
    transparent: true,
    opacity: 0.82,
    ior: 1.5,
  });

  const rubberTireMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    roughness: 0.92,
    metalness: 0.05,
  });

  const alloyRimMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.24,
    metalness: 0.88,
  });

  const emeraldAccentMat = new THREE.MeshStandardMaterial({
    color: '#10b981',
    roughness: 0.34,
    metalness: 0.28,
  });

  const timberCrateMat = new THREE.MeshStandardMaterial({
    color: '#b45309',
    roughness: 0.84,
    metalness: 0.03,
  });

  const safetyConeMat = new THREE.MeshStandardMaterial({
    color: '#f97316',
    roughness: 0.65,
    metalness: 0.04,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    color: '#15803d',
    roughness: 0.82,
    metalness: 0.02,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#78350f',
    roughness: 0.9,
    metalness: 0.02,
  });

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#fef3c7',
    emissive: '#fbbf24',
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  const allMaterials = [
    concreteMat,
    asphaltMat,
    curbHazardMat,
    steelYellowMat,
    steelSlateMat,
    warehouseWallMat,
    roofCladdingMat,
    solarGlassMat,
    cabGlassMat,
    rubberTireMat,
    alloyRimMat,
    emeraldAccentMat,
    timberCrateMat,
    safetyConeMat,
    foliageMat,
    trunkMat,
    lampGlowMat,
    contactShadowMat,
  ];

  const allTextures = Object.values(textures);

  return {
    concreteMat,
    asphaltMat,
    curbHazardMat,
    steelYellowMat,
    steelSlateMat,
    warehouseWallMat,
    roofCladdingMat,
    solarGlassMat,
    cabGlassMat,
    rubberTireMat,
    alloyRimMat,
    emeraldAccentMat,
    timberCrateMat,
    safetyConeMat,
    foliageMat,
    trunkMat,
    lampGlowMat,
    contactShadowMat,
    textures,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
