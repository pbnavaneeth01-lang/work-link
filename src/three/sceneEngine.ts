/**
 * @file sceneEngine.ts
 * @description Self-contained Three.js scene lifecycle manager following WebGL studio craft:
 *  - RoomEnvironment + PMREMGenerator + ACESFilmicToneMapping
 *  - Warm Directional key light (tight shadow frustum) + cool HemisphereLight + matched FogExp2
 *  - isSoftwareGl probe adjusting pixelRatio/shadowMap size automatically
 *  - Coalesced requestRender() + damped camera presets cancelled on user orbit input
 *  - Pre-allocated scratch vectors/raycaster outside frame loop + full dispose()
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createWorkSiteMaterials } from './materials';
import { buildWorkSiteWorld, type WorkSectorId } from './proceduralModels';

export type CameraPresetKey = 'overview' | 'Construction' | 'Warehouse' | 'Delivery' | 'Safety';

interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  overview: { pos: [20, 15, 25], target: [0, 2.2, 0] },
  Construction: { pos: [-2, 11, 10], target: [-10, 4.5, -4] },
  Warehouse: { pos: [17, 9.5, 11], target: [7.5, 2.8, -4.5] },
  Delivery: { pos: [8, 5.5, 19], target: [-2, 1.5, 11.5] },
  Safety: { pos: [5, 5.2, 4.5], target: [-1.5, 1.5, -5] },
};

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const name = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Microsoft Basic Render/i.test(name);
  } catch {
    return false;
  }
}

export interface WorkSiteSceneController {
  setPreset: (preset: CameraPresetKey) => void;
  setLightingMode: (mode: 'daylight' | 'dusk') => void;
  setMotionEnabled: (enabled: boolean) => void;
  resize: () => void;
  dispose: () => void;
}

export function mountWorkSiteScene(
  canvas: HTMLCanvasElement,
  onSelectSector: (sector: WorkSectorId, label: string) => void
): WorkSiteSceneController {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });

  const isSoftwareGl = detectSoftwareGl(renderer);
  const maxDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(maxDpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const daylightBg = new THREE.Color('#dbeafe');
  const duskBg = new THREE.Color('#0f172a');
  scene.background = duskBg.clone();
  scene.fog = new THREE.FogExp2('#0f172a', 0.0115);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRt = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRt.texture;

  const camera = new THREE.PerspectiveCamera(45, 1, 0.25, 220);
  camera.position.set(...CAMERA_PRESETS.overview.pos);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minDistance = 6;
  controls.maxDistance = 58;
  controls.target.set(...CAMERA_PRESETS.overview.target);

  // Calibrated Lighting: Warm key + Cool hemisphere + Rim fill
  const hemiLight = new THREE.HemisphereLight('#bae6fd', '#334155', 0.85);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight('#fff3d6', 2.4);
  dirLight.position.set(18, 28, 16);
  dirLight.castShadow = true;
  const shadowSize = isSoftwareGl ? 1024 : 2048;
  dirLight.shadow.mapSize.set(shadowSize, shadowSize);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 85;
  dirLight.shadow.camera.left = -26;
  dirLight.shadow.camera.right = 26;
  dirLight.shadow.camera.top = 24;
  dirLight.shadow.camera.bottom = -24;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const mats = createWorkSiteMaterials(maxAniso);
  const world = buildWorkSiteWorld(scene, mats);

  // Pre-allocated scratch objects outside frame loop
  const _desiredPos = new THREE.Vector3(...CAMERA_PRESETS.overview.pos);
  const _desiredTarget = new THREE.Vector3(...CAMERA_PRESETS.overview.target);
  const _raycaster = new THREE.Raycaster();
  _raycaster.layers.set(1);
  const _pointer = new THREE.Vector2();

  let isTransitioning = false;
  let motionEnabled = !isSoftwareGl;
  let rafId = 0;
  let needsRender = true;
  let simTime = 0;
  let lastNow = performance.now();
  let pointerDownX = 0;
  let pointerDownY = 0;

  const requestRender = () => {
    needsRender = true;
  };

  controls.addEventListener('change', requestRender);
  controls.addEventListener('start', () => {
    isTransitioning = false;
  });

  const handlePointerDown = (ev: PointerEvent) => {
    pointerDownX = ev.clientX;
    pointerDownY = ev.clientY;
  };

  const handlePointerUp = (ev: PointerEvent) => {
    const moved = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
    if (moved > 6) return;

    const rect = canvas.getBoundingClientRect();
    _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, camera);

    const hits = _raycaster.intersectObjects(world.interactiveMeshes, false);
    if (hits.length > 0) {
      const data = hits[0].object.userData as { sectorId?: WorkSectorId; label?: string };
      if (data.sectorId) {
        onSelectSector(data.sectorId, data.label || data.sectorId);
        setPreset(data.sectorId);
      }
    }
  };

  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', handlePointerUp);

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const width = Math.max(1, parent.clientWidth);
    const height = Math.max(1, parent.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    requestRender();
  };

  const setPreset = (preset: CameraPresetKey) => {
    const target = CAMERA_PRESETS[preset];
    _desiredPos.set(...target.pos);
    _desiredTarget.set(...target.target);
    isTransitioning = true;
    requestRender();
  };

  const setLightingMode = (mode: 'daylight' | 'dusk') => {
    if (mode === 'daylight') {
      scene.background = daylightBg.clone();
      (scene.fog as THREE.FogExp2).color.copy(daylightBg);
      (scene.fog as THREE.FogExp2).density = 0.0085;
      dirLight.intensity = 2.9;
      dirLight.color.set('#fffbeb');
      hemiLight.intensity = 1.05;
      world.lampLights.forEach((l) => {
        l.intensity = 0.4;
      });
      mats.lampGlowMat.emissiveIntensity = 0.25;
    } else {
      scene.background = duskBg.clone();
      (scene.fog as THREE.FogExp2).color.copy(duskBg);
      (scene.fog as THREE.FogExp2).density = 0.0115;
      dirLight.intensity = 2.2;
      dirLight.color.set('#fde68a');
      hemiLight.intensity = 0.78;
      world.lampLights.forEach((l) => {
        l.intensity = 4.2;
      });
      mats.lampGlowMat.emissiveIntensity = 1.6;
    }
    requestRender();
  };

  const setMotionEnabled = (enabled: boolean) => {
    motionEnabled = enabled;
    requestRender();
  };

  resize();

  const tick = (now: number) => {
    rafId = window.requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;

    if (motionEnabled) {
      simTime += dt;
      world.craneSlewingGroup.rotation.y = Math.sin(simTime * 0.28) * 0.65;
      world.craneTrolley.position.x = 6.2 + Math.cos(simTime * 0.45) * 2.4;
      world.truckGroup.position.x = Math.sin(simTime * 0.35) * 10.5;
      const wheelRot = Math.cos(simTime * 0.35) * 0.35 * 10.5 * dt * 2;
      for (const w of world.truckWheels) {
        w.rotation.z -= wheelRot;
      }
      needsRender = true;
    }

    if (isTransitioning) {
      const alpha = 1 - Math.exp(-5.5 * dt);
      camera.position.lerp(_desiredPos, alpha);
      controls.target.lerp(_desiredTarget, alpha);
      needsRender = true;
      if (
        camera.position.distanceTo(_desiredPos) < 0.06 &&
        controls.target.distanceTo(_desiredTarget) < 0.06
      ) {
        isTransitioning = false;
      }
    }

    const dampingChanged = controls.update();
    if (dampingChanged || needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  };

  rafId = window.requestAnimationFrame(tick);

  return {
    setPreset,
    setLightingMode,
    setMotionEnabled,
    resize,
    dispose: () => {
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      world.dispose();
      mats.dispose();
      envRt.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
