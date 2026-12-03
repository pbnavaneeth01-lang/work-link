/**
 * @file proceduralModels.ts
 * @description Composite 3–12 part procedural Three.js models (all bottom-center
 * pivoted flush at y = 0) + InstancedMesh batching for repeated props + layer-1
 * interactive hitboxes for Construction, Warehouse, Delivery Fleet, and Safety Kiosk hubs.
 */

import * as THREE from 'three';
import type { WorkSiteMaterials } from './materials';

export type WorkSectorId = 'Construction' | 'Warehouse' | 'Delivery' | 'Safety';

export interface AnimatedSiteHandles {
  craneSlewingGroup: THREE.Group;
  craneTrolley: THREE.Group;
  truckGroup: THREE.Group;
  truckWheels: THREE.Group[];
  lampLights: THREE.PointLight[];
  interactiveMeshes: THREE.Object3D[];
  dispose: () => void;
}

function createRoundedBoxShape(width: number, depth: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw * 0.4, hd * 0.4);
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return s;
}

function createBeveledBlock(
  width: number,
  height: number,
  depth: number,
  radius = 0.25,
  bevelSize = 0.08
): THREE.ExtrudeGeometry {
  const shape = createRoundedBoxShape(width, depth, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, height - bevelSize * 2),
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevelSize, 0);
  geo.computeVertexNormals();
  return geo;
}

function tagInteractive(
  mesh: THREE.Object3D,
  sectorId: WorkSectorId,
  label: string
): void {
  mesh.layers.enable(1);
  mesh.userData = { sectorId, label };
}

function addContactShadow(
  parent: THREE.Group,
  mats: WorkSiteMaterials,
  geometries: THREE.BufferGeometry[],
  w: number,
  d: number,
  x = 0,
  z = 0
): void {
  const geo = new THREE.PlaneGeometry(w, d);
  geometries.push(geo);
  const shadowPlane = new THREE.Mesh(geo, mats.contactShadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(x, 0.025, z);
  parent.add(shadowPlane);
}

/**
 * Builds the entire WorkLink Worksites courtyard, crane, warehouse, delivery truck,
 * worker safety kiosk, and InstancedMesh details cleanly at y = 0.
 */
export function buildWorkSiteWorld(
  scene: THREE.Scene,
  mats: WorkSiteMaterials
): AnimatedSiteHandles {
  const geometries: THREE.BufferGeometry[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];
  const lampLights: THREE.PointLight[] = [];

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // 1. Courtyard concrete apron & asphalt access road
  const groundGeo = track(new THREE.BoxGeometry(58, 0.4, 50));
  const ground = new THREE.Mesh(groundGeo, mats.concreteMat);
  ground.position.set(0, -0.2, 0);
  ground.receiveShadow = true;
  scene.add(ground);

  const roadGeo = track(new THREE.BoxGeometry(58, 0.04, 8.2));
  const road = new THREE.Mesh(roadGeo, mats.asphaltMat);
  road.position.set(0, 0.015, 11.5);
  road.receiveShadow = true;
  scene.add(road);

  const curbGeo = track(new THREE.BoxGeometry(58, 0.16, 0.35));
  const curbNorth = new THREE.Mesh(curbGeo, mats.curbHazardMat);
  curbNorth.position.set(0, 0.08, 7.25);
  curbNorth.castShadow = true;
  curbNorth.receiveShadow = true;
  scene.add(curbNorth);

  // 2. Hero Model 1: Construction Tower Crane & Scaffold Zone (-10, 0, -4)
  const constructionGroup = new THREE.Group();
  constructionGroup.position.set(-10, 0, -4);
  addContactShadow(constructionGroup, mats, geometries, 8.5, 8.5, 0, 0);

  // Reinforced base plinth (beveled)
  const plinth = new THREE.Mesh(track(createBeveledBlock(4.4, 0.7, 4.4, 0.3, 0.08)), mats.steelSlateMat);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  tagInteractive(plinth, 'Construction', 'Tower Crane & Construction Rig');
  interactiveMeshes.push(plinth);
  constructionGroup.add(plinth);

  // 4 corner lattice mast columns
  const mastHeight = 13.5;
  const colGeo = track(new THREE.BoxGeometry(0.22, mastHeight, 0.22));
  const offsets: Array<[number, number]> = [
    [-0.7, -0.7],
    [0.7, -0.7],
    [-0.7, 0.7],
    [0.7, 0.7],
  ];
  for (const [cx, cz] of offsets) {
    const col = new THREE.Mesh(colGeo, mats.steelYellowMat);
    col.position.set(cx, 0.7 + mastHeight / 2, cz);
    col.castShadow = true;
    tagInteractive(col, 'Construction', 'Tower Crane & Construction Rig');
    interactiveMeshes.push(col);
    constructionGroup.add(col);
  }

  // Horizontal mast collar ties
  const tieGeo = track(new THREE.BoxGeometry(1.6, 0.12, 1.6));
  for (let y = 2.0; y <= 13.2; y += 2.2) {
    const tie = new THREE.Mesh(tieGeo, mats.steelSlateMat);
    tie.position.set(0, y, 0);
    tie.castShadow = true;
    constructionGroup.add(tie);
  }

  // Slewing upper crane boom & operator cab
  const craneSlewingGroup = new THREE.Group();
  craneSlewingGroup.position.set(0, 14.2, 0);

  const turntable = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.05, 1.15, 0.55, 20)),
    mats.steelSlateMat
  );
  turntable.position.y = 0.27;
  turntable.castShadow = true;
  craneSlewingGroup.add(turntable);

  const mainBoom = new THREE.Mesh(
    track(createBeveledBlock(15.5, 0.7, 0.85, 0.15, 0.05)),
    mats.steelYellowMat
  );
  mainBoom.position.set(4.1, 0.55, 0);
  mainBoom.castShadow = true;
  tagInteractive(mainBoom, 'Construction', 'Tower Crane & Construction Rig');
  interactiveMeshes.push(mainBoom);
  craneSlewingGroup.add(mainBoom);

  const peakMast = new THREE.Mesh(track(new THREE.ConeGeometry(0.65, 2.5, 4)), mats.steelYellowMat);
  peakMast.position.set(0, 2.0, 0);
  peakMast.rotation.y = Math.PI / 4;
  peakMast.castShadow = true;
  craneSlewingGroup.add(peakMast);

  const counterweight = new THREE.Mesh(
    track(createBeveledBlock(2.2, 1.1, 1.35, 0.15, 0.05)),
    mats.steelSlateMat
  );
  counterweight.position.set(-2.9, 0.45, 0);
  counterweight.castShadow = true;
  craneSlewingGroup.add(counterweight);

  const cabBody = new THREE.Mesh(
    track(createBeveledBlock(1.4, 1.5, 1.25, 0.18, 0.05)),
    mats.cabGlassMat
  );
  cabBody.position.set(1.2, 0.1, 1.15);
  cabBody.castShadow = true;
  craneSlewingGroup.add(cabBody);

  // Trolley + hoist cable + hook
  const craneTrolley = new THREE.Group();
  craneTrolley.position.set(6.5, 0.35, 0);
  const trolleyCar = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.35, 1.05)), mats.steelSlateMat);
  craneTrolley.add(trolleyCar);

  const cable = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, 5.2, 8)), mats.steelSlateMat);
  cable.position.set(0, -2.6, 0);
  craneTrolley.add(cable);

  const hookBlock = new THREE.Mesh(track(createBeveledBlock(0.75, 0.5, 0.55, 0.1, 0.04)), mats.steelYellowMat);
  hookBlock.position.set(0, -5.35, 0);
  hookBlock.castShadow = true;
  craneTrolley.add(hookBlock);

  craneSlewingGroup.add(craneTrolley);
  constructionGroup.add(craneSlewingGroup);
  scene.add(constructionGroup);

  // 3. Hero Model 2: Warehouse Logistics Hub (7.5, 0, -5.5)
  const warehouseGroup = new THREE.Group();
  warehouseGroup.position.set(7.5, 0, -5.5);
  addContactShadow(warehouseGroup, mats, geometries, 16.5, 12.5, 0, 0);

  const whPlinth = new THREE.Mesh(
    track(createBeveledBlock(14.6, 0.45, 10.6, 0.3, 0.06)),
    mats.steelSlateMat
  );
  whPlinth.receiveShadow = true;
  whPlinth.castShadow = true;
  warehouseGroup.add(whPlinth);

  const whBody = new THREE.Mesh(
    track(createBeveledBlock(13.8, 5.6, 9.6, 0.35, 0.12)),
    mats.warehouseWallMat
  );
  whBody.position.y = 0.45;
  whBody.castShadow = true;
  whBody.receiveShadow = true;
  tagInteractive(whBody, 'Warehouse', 'Warehouse & Fulfillment Hub');
  interactiveMeshes.push(whBody);
  warehouseGroup.add(whBody);

  // Trim fascia band
  const fascia = new THREE.Mesh(
    track(createBeveledBlock(14.1, 0.45, 9.9, 0.3, 0.05)),
    mats.emeraldAccentMat
  );
  fascia.position.y = 5.65;
  fascia.castShadow = true;
  warehouseGroup.add(fascia);

  // 3 Loading dock shutter bays on south face (+z)
  const bayFrameGeo = track(new THREE.BoxGeometry(2.6, 3.2, 0.25));
  for (let i = -1; i <= 1; i++) {
    const bay = new THREE.Mesh(bayFrameGeo, mats.steelSlateMat);
    bay.position.set(i * 3.8, 2.05, 4.82);
    bay.castShadow = true;
    tagInteractive(bay, 'Warehouse', 'Warehouse & Fulfillment Hub');
    interactiveMeshes.push(bay);
    warehouseGroup.add(bay);
  }

  // Tilted rooftop solar panel arrays (4 panels)
  const solarGeo = track(new THREE.BoxGeometry(2.6, 0.1, 3.8));
  for (let i = 0; i < 4; i++) {
    const panel = new THREE.Mesh(solarGeo, mats.solarGlassMat);
    panel.position.set(-4.5 + i * 3.0, 6.4, -0.4);
    panel.rotation.x = 0.22;
    panel.castShadow = true;
    warehouseGroup.add(panel);
  }

  scene.add(warehouseGroup);

  // 4. Hero Model 3: WorkLink Delivery & Fleet Truck (-3, 0, 11.5)
  const truckGroup = new THREE.Group();
  truckGroup.position.set(-3, 0, 11.5);
  addContactShadow(truckGroup, mats, geometries, 7.6, 3.3, 0, 0);

  const chassis = new THREE.Mesh(
    track(createBeveledBlock(6.4, 0.35, 2.1, 0.15, 0.04)),
    mats.steelSlateMat
  );
  chassis.position.y = 0.6;
  chassis.castShadow = true;
  truckGroup.add(chassis);

  const cargoBox = new THREE.Mesh(
    track(createBeveledBlock(4.3, 2.35, 2.25, 0.22, 0.08)),
    mats.emeraldAccentMat
  );
  cargoBox.position.set(-0.95, 0.95, 0);
  cargoBox.castShadow = true;
  cargoBox.receiveShadow = true;
  tagInteractive(cargoBox, 'Delivery', 'Delivery & Logistics Fleet');
  interactiveMeshes.push(cargoBox);
  truckGroup.add(cargoBox);

  const truckCab = new THREE.Mesh(
    track(createBeveledBlock(1.75, 1.9, 2.15, 0.25, 0.08)),
    mats.warehouseWallMat
  );
  truckCab.position.set(2.25, 0.92, 0);
  truckCab.castShadow = true;
  tagInteractive(truckCab, 'Delivery', 'Delivery & Logistics Fleet');
  interactiveMeshes.push(truckCab);
  truckGroup.add(truckCab);

  const windshield = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.85, 1.85)),
    mats.cabGlassMat
  );
  windshield.position.set(3.1, 2.05, 0);
  truckGroup.add(windshield);

  // 4 lathe-profiled wheels with alloy rims
  const truckWheels: THREE.Group[] = [];
  const wheelTireGeo = track(new THREE.CylinderGeometry(0.52, 0.52, 0.36, 22));
  wheelTireGeo.rotateX(Math.PI / 2);
  const wheelRimGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 14));
  wheelRimGeo.rotateX(Math.PI / 2);

  const wheelCoords: Array<[number, number]> = [
    [-2.1, -1.08],
    [-2.1, 1.08],
    [2.1, -1.08],
    [2.1, 1.08],
  ];
  for (const [wx, wz] of wheelCoords) {
    const wheelHolder = new THREE.Group();
    wheelHolder.position.set(wx, 0.52, wz);
    const tire = new THREE.Mesh(wheelTireGeo, mats.rubberTireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(wheelRimGeo, mats.alloyRimMat);
    wheelHolder.add(tire, rim);
    truckWheels.push(wheelHolder);
    truckGroup.add(wheelHolder);
  }

  scene.add(truckGroup);

  // 5. Hero Model 4: Worker Safety & eKYC Kiosk (-1.5, 0, -5)
  const kioskGroup = new THREE.Group();
  kioskGroup.position.set(-1.5, 0, -5);
  addContactShadow(kioskGroup, mats, geometries, 5.2, 4.4, 0, 0);

  const kioskPad = new THREE.Mesh(
    track(createBeveledBlock(4.2, 0.28, 3.4, 0.25, 0.05)),
    mats.steelSlateMat
  );
  kioskPad.receiveShadow = true;
  tagInteractive(kioskPad, 'Safety', 'Worker Check-In & Safety Kiosk');
  interactiveMeshes.push(kioskPad);
  kioskGroup.add(kioskPad);

  const pillarGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 3.1, 12));
  for (const px of [-1.5, 1.5]) {
    const pillar = new THREE.Mesh(pillarGeo, mats.steelSlateMat);
    pillar.position.set(px, 1.8, -0.9);
    pillar.castShadow = true;
    kioskGroup.add(pillar);
  }

  const canopy = new THREE.Mesh(
    track(createBeveledBlock(4.4, 0.2, 3.2, 0.25, 0.05)),
    mats.solarGlassMat
  );
  canopy.position.set(0, 3.3, 0);
  canopy.rotation.x = -0.14;
  canopy.castShadow = true;
  tagInteractive(canopy, 'Safety', 'Worker Check-In & Safety Kiosk');
  interactiveMeshes.push(canopy);
  kioskGroup.add(canopy);

  // Digital UPI/Shift Check-in Totem
  const totem = new THREE.Mesh(
    track(createBeveledBlock(0.85, 2.0, 0.45, 0.12, 0.04)),
    mats.steelSlateMat
  );
  totem.position.set(-0.7, 0.28, 0.2);
  totem.castShadow = true;
  kioskGroup.add(totem);

  const screen = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.9, 0.06)), mats.emeraldAccentMat);
  screen.position.set(-0.7, 1.55, 0.45);
  kioskGroup.add(screen);

  // Safety Helmet Rack with 3 domed hard hats (LatheGeometry)
  const domePts = [
    new THREE.Vector2(0.0, 0.22),
    new THREE.Vector2(0.14, 0.20),
    new THREE.Vector2(0.22, 0.10),
    new THREE.Vector2(0.25, 0.0),
    new THREE.Vector2(0.29, -0.02),
  ];
  const helmetGeo = track(new THREE.LatheGeometry(domePts, 18));
  for (let h = 0; h < 3; h++) {
    const hat = new THREE.Mesh(helmetGeo, mats.steelYellowMat);
    hat.position.set(0.45 + h * 0.52, 1.18, 0.15);
    hat.castShadow = true;
    kioskGroup.add(hat);
  }

  const bench = new THREE.Mesh(
    track(createBeveledBlock(1.8, 0.55, 0.65, 0.1, 0.03)),
    mats.timberCrateMat
  );
  bench.position.set(0.95, 0.28, 0.15);
  bench.castShadow = true;
  kioskGroup.add(bench);

  scene.add(kioskGroup);

  // 6. Street Lamps (2 poles casting warm local light)
  const poleGeo = track(new THREE.CylinderGeometry(0.08, 0.12, 5.2, 10));
  const armGeo = track(new THREE.BoxGeometry(1.1, 0.12, 0.18));
  const bulbGeo = track(new THREE.BoxGeometry(0.55, 0.12, 0.28));
  const lampPositions: Array<[number, number]> = [
    [-14, 6.2],
    [13, 6.2],
  ];
  for (const [lx, lz] of lampPositions) {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(poleGeo, mats.steelSlateMat);
    pole.position.y = 2.6;
    pole.castShadow = true;
    const arm = new THREE.Mesh(armGeo, mats.steelSlateMat);
    arm.position.set(0, 5.15, 0.45);
    const bulb = new THREE.Mesh(bulbGeo, mats.lampGlowMat);
    bulb.position.set(0, 5.05, 0.85);
    const pt = new THREE.PointLight('#fbbf24', 3.5, 16, 1.6);
    pt.position.set(0, 4.8, 0.85);
    lampLights.push(pt);
    poleGroup.add(pole, arm, bulb, pt);
    scene.add(poleGroup);
  }

  // 7. InstancedMesh Collections (>20 repeated objects batched efficiently!)
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  // Safety Cones (24 cones along road & construction perimeter)
  const coneGeo = track(new THREE.ConeGeometry(0.24, 0.68, 12));
  coneGeo.translate(0, 0.34, 0);
  const coneCount = 24;
  const coneInst = new THREE.InstancedMesh(coneGeo, mats.safetyConeMat, coneCount);
  coneInst.castShadow = true;
  for (let i = 0; i < coneCount; i++) {
    const cx = i < 12 ? -18 + i * 3.1 : -16 + (i - 12) * 1.4;
    const cz = i < 12 ? 6.8 : -0.5 + ((i % 4) * 1.3);
    dummy.position.set(cx, 0, cz);
    dummy.rotation.set(0, (i * 0.7) % Math.PI, 0);
    const sc = 0.92 + ((i * 19) % 16) / 100;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    coneInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHSL(0.06, 0.9, 0.52 + (i % 3) * 0.04);
    coneInst.setColorAt(i, tintColor);
  }
  coneInst.instanceMatrix.needsUpdate = true;
  if (coneInst.instanceColor) coneInst.instanceColor.needsUpdate = true;
  coneInst.computeBoundingSphere();
  scene.add(coneInst);

  // Stacked Timber Cargo Crates near Warehouse Dock (22 crates)
  const crateGeo = track(new THREE.BoxGeometry(0.95, 0.82, 0.95));
  crateGeo.translate(0, 0.41, 0);
  const crateCount = 22;
  const crateInst = new THREE.InstancedMesh(crateGeo, mats.timberCrateMat, crateCount);
  crateInst.castShadow = true;
  crateInst.receiveShadow = true;
  for (let i = 0; i < crateCount; i++) {
    const col = i % 6;
    const row = Math.floor(i / 6) % 2;
    const stackLevel = i >= 12 ? 1 : 0;
    dummy.position.set(15.6 + col * 1.15, stackLevel * 0.82, -2.5 + row * 1.25);
    dummy.rotation.set(0, ((i * 13) % 10) * 0.03 - 0.15, 0);
    dummy.scale.set(1, 0.94 + (i % 3) * 0.06, 1);
    dummy.updateMatrix();
    crateInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHSL(0.08, 0.72, 0.34 + (i % 4) * 0.04);
    crateInst.setColorAt(i, tintColor);
  }
  crateInst.instanceMatrix.needsUpdate = true;
  if (crateInst.instanceColor) crateInst.instanceColor.needsUpdate = true;
  crateInst.computeBoundingSphere();
  scene.add(crateInst);

  // Perimeter Trees (16 stylized trees using trunk + canopy InstancedMesh)
  const treeCount = 16;
  const trunkGeo = track(new THREE.CylinderGeometry(0.18, 0.25, 2.2, 8));
  trunkGeo.translate(0, 1.1, 0);
  const canopyGeo = track(new THREE.DodecahedronGeometry(1.35, 1));
  canopyGeo.translate(0, 3.1, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.trunkMat, treeCount);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, mats.foliageMat, treeCount);
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;

  for (let i = 0; i < treeCount; i++) {
    const tx = -24 + (i % 8) * 6.8;
    const tz = i < 8 ? -20 : 20;
    const sc = 0.85 + ((i * 23) % 30) / 100;
    dummy.position.set(tx, 0, tz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    canopyInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHSL(0.36 + (i % 3) * 0.02, 0.65, 0.28 + (i % 4) * 0.04);
    canopyInst.setColorAt(i, tintColor);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  scene.add(trunkInst, canopyInst);

  return {
    craneSlewingGroup,
    craneTrolley,
    truckGroup,
    truckWheels,
    lampLights,
    interactiveMeshes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
    },
  };
}
