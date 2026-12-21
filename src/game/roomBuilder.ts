import * as THREE from 'three';
import { ROOM_CONFIG } from './config';
import { getRoomTheme } from './progression';
import type { ProceduralTextureSet } from './textures';
import type { RoomBuildResult, RoomId, StaticBoxSpec } from './types';

function addBoxMesh(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  options?: { castShadow?: boolean; receiveShadow?: boolean; name?: string },
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = options?.castShadow ?? false;
  mesh.receiveShadow = options?.receiveShadow ?? true;
  if (options?.name) mesh.name = options.name;
  parent.add(mesh);
  return mesh;
}

export function buildRageRoom(textures: ProceduralTextureSet): RoomBuildResult {
  const group = new THREE.Group();
  group.name = 'rage-room-bay-01';

  const colliders: StaticBoxSpec[] = [];
  const registerBoxCollider = (
    id: string,
    label: string,
    center: [number, number, number],
    size: [number, number, number],
    surface: 'hard' | 'soft' = 'hard',
  ) => {
    colliders.push({ id, label, center, size, surface });
  };

  const { width: W, depth: D, height: H, wallThickness: T } = ROOM_CONFIG;
  const halfW = W / 2;
  const halfD = D / 2;

  // Reusable PBR materials (varied roughness & metalness between adjacent parts)
  const mats = {
    floor: new THREE.MeshStandardMaterial({
      map: textures.concreteFloor,
      roughnessMap: textures.concreteRoughness,
      roughness: 0.9,
      metalness: 0.04,
    }),
    wallBlock: new THREE.MeshStandardMaterial({
      map: textures.cinderblockWall,
      bumpMap: textures.cinderblockBump,
      bumpScale: 0.035,
      roughness: 0.92,
      metalness: 0.02,
    }),
    plywood: new THREE.MeshStandardMaterial({
      map: textures.plywood,
      roughness: 0.84,
      metalness: 0.02,
    }),
    hazard: new THREE.MeshStandardMaterial({
      map: textures.hazardStripe,
      roughness: 0.52,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      map: textures.ceilingTile,
      roughness: 0.72,
      metalness: 0.35,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: '#2c3139',
      roughness: 0.42,
      metalness: 0.78,
    }),
    brushedSteel: new THREE.MeshStandardMaterial({
      color: '#88919e',
      roughness: 0.28,
      metalness: 0.88,
    }),
    doorSteel: new THREE.MeshStandardMaterial({
      color: '#3e4752',
      roughness: 0.46,
      metalness: 0.65,
    }),
    safetyRed: new THREE.MeshStandardMaterial({
      color: '#a8332a',
      roughness: 0.4,
      metalness: 0.28,
    }),
    safetyYellow: new THREE.MeshStandardMaterial({
      color: '#cf931e',
      roughness: 0.48,
      metalness: 0.12,
    }),
    rubberMat: new THREE.MeshStandardMaterial({
      map: textures.rubberMat,
      roughness: 0.88,
      metalness: 0.02,
    }),
    butcherBlock: new THREE.MeshStandardMaterial({
      map: textures.butcherBlock,
      roughness: 0.64,
      metalness: 0.02,
    }),
    crateWood: new THREE.MeshStandardMaterial({
      map: textures.crateWood,
      roughness: 0.86,
      metalness: 0.0,
    }),
    palletWood: new THREE.MeshStandardMaterial({
      color: '#7a6244',
      roughness: 0.9,
      metalness: 0.0,
    }),
    pegboard: new THREE.MeshStandardMaterial({
      map: textures.pegboard,
      roughness: 0.74,
      metalness: 0.15,
    }),
    emissiveTube: new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#fff4dc',
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
    emissiveWarm: new THREE.MeshStandardMaterial({
      color: '#fff4e0',
      emissive: '#ffcf86',
      emissiveIntensity: 1.8,
      roughness: 0.25,
    }),
    exitSign: new THREE.MeshStandardMaterial({
      map: textures.exitSign,
      emissiveMap: textures.exitSign,
      emissive: '#58e28c',
      emissiveIntensity: 1.15,
      roughness: 0.3,
    }),
    observationGlass: new THREE.MeshStandardMaterial({
      color: '#1b2833',
      roughness: 0.08,
      metalness: 0.72,
    }),
    stencilDecal: new THREE.MeshStandardMaterial({
      map: textures.stencilWall,
      transparent: true,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      depthWrite: false,
    }),
    zonePaint: new THREE.MeshStandardMaterial({
      color: '#d49a24',
      roughness: 0.75,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    graffitiGetOut: new THREE.MeshBasicMaterial({
      map: textures.graffitiGetOut,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    graffitiNoRules: new THREE.MeshBasicMaterial({
      map: textures.graffitiNoRules,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    graffitiXMarks: new THREE.MeshBasicMaterial({
      map: textures.graffitiXMarks,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    floorStain: new THREE.MeshBasicMaterial({
      map: textures.floorStain,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    targetFace: new THREE.MeshStandardMaterial({
      map: textures.targetBullseye,
      roughness: 0.88,
      metalness: 0.0,
    }),
  };

  // --- 1. Room Shell (Floor, Ceiling, 4 Walls) ---
  addBoxMesh(group, W + T * 2, T, D + T * 2, 0, -T / 2, 0, mats.floor, {
    receiveShadow: true,
    name: 'floor',
  });
  registerBoxCollider('floor', 'Floor', [0, -T / 2, 0], [W + T * 2, T, D + T * 2]);

  addBoxMesh(group, W + T * 2, T, D + T * 2, 0, H + T / 2, 0, mats.ceiling, {
    receiveShadow: false,
    name: 'ceiling',
  });
  registerBoxCollider('ceiling', 'Ceiling', [0, H + T / 2, 0], [W + T * 2, T, D + T * 2]);

  // North (back) wall (-Z)
  addBoxMesh(group, W + T * 2, H, T, 0, H / 2, -halfD - T / 2, mats.wallBlock, {
    name: 'wall-north',
  });
  registerBoxCollider('wall-north', 'Back Wall', [0, H / 2, -halfD - T / 2], [W + T * 2, H, T]);

  // South (front/behind spawn) wall (+Z)
  addBoxMesh(group, W + T * 2, H, T, 0, H / 2, halfD + T / 2, mats.wallBlock, {
    name: 'wall-south',
  });
  registerBoxCollider('wall-south', 'Front Wall', [0, H / 2, halfD + T / 2], [W + T * 2, H, T]);

  // West (left) wall (-X)
  addBoxMesh(group, T, H, D, -halfW - T / 2, H / 2, 0, mats.wallBlock, {
    name: 'wall-west',
  });
  registerBoxCollider('wall-west', 'Left Wall', [-halfW - T / 2, H / 2, 0], [T, H, D]);

  // East (right) wall (+X)
  addBoxMesh(group, T, H, D, halfW + T / 2, H / 2, 0, mats.wallBlock, {
    name: 'wall-east',
  });
  registerBoxCollider('wall-east', 'Right Wall', [halfW + T / 2, H / 2, 0], [T, H, D]);

  // --- 2. Floor Smash Zone Mat, Painted Lines & Drain Grate ---
  // Offset slightly above floor to prevent z-fighting
  addBoxMesh(group, 4.4, 0.025, 3.6, 0.4, 0.0125, -0.8, mats.rubberMat, {
    receiveShadow: true,
    name: 'rubber-smash-mat',
  });
  registerBoxCollider('rubber-smash-mat', 'Rubber Mat', [0.4, 0.0125, -0.8], [4.4, 0.025, 3.6]);

  // Painted yellow boundary lines framing the center smash area
  const lineH = 0.008;
  const lineW = 0.09;
  addBoxMesh(group, 4.8, lineH, lineW, 0.4, lineH / 2 + 0.004, -2.75, mats.zonePaint, {
    receiveShadow: true,
  });
  addBoxMesh(group, 4.8, lineH, lineW, 0.4, lineH / 2 + 0.004, 1.15, mats.zonePaint, {
    receiveShadow: true,
  });
  addBoxMesh(group, lineW, lineH, 3.98, -1.96, lineH / 2 + 0.004, -0.8, mats.zonePaint, {
    receiveShadow: true,
  });
  addBoxMesh(group, lineW, lineH, 3.98, 2.76, lineH / 2 + 0.004, -0.8, mats.zonePaint, {
    receiveShadow: true,
  });

  // Industrial floor drainage grate near front-right corner
  const grateGroup = new THREE.Group();
  grateGroup.position.set(3.4, 0.008, 2.6);
  addBoxMesh(grateGroup, 0.9, 0.014, 0.9, 0, 0, 0, mats.darkSteel);
  for (let i = -3; i <= 3; i++) {
    addBoxMesh(grateGroup, 0.78, 0.02, 0.045, 0, 0.005, i * 0.1, mats.brushedSteel);
  }
  group.add(grateGroup);

  // --- 3. Plywood Wainscot Kickboards & Hazard Stripe Skirting ---
  const wainscotH = 1.18;
  const trimD = 0.04;
  // Back & front walls
  addBoxMesh(group, W, wainscotH, trimD, 0, wainscotH / 2, -halfD + trimD / 2, mats.plywood);
  addBoxMesh(group, W, 0.12, trimD + 0.01, 0, 0.08, -halfD + trimD / 2 + 0.005, mats.hazard);
  addBoxMesh(group, W, 0.04, trimD + 0.03, 0, wainscotH + 0.02, -halfD + trimD / 2 + 0.01, mats.darkSteel);

  addBoxMesh(group, W, wainscotH, trimD, 0, wainscotH / 2, halfD - trimD / 2, mats.plywood);
  addBoxMesh(group, W, 0.12, trimD + 0.01, 0, 0.08, halfD - trimD / 2 - 0.005, mats.hazard);
  addBoxMesh(group, W, 0.04, trimD + 0.03, 0, wainscotH + 0.02, halfD - trimD / 2 - 0.01, mats.darkSteel);

  // Left & right walls
  addBoxMesh(group, trimD, wainscotH, D, -halfW + trimD / 2, wainscotH / 2, 0, mats.plywood);
  addBoxMesh(group, trimD + 0.01, 0.12, D, -halfW + trimD / 2 + 0.005, 0.08, 0, mats.hazard);
  addBoxMesh(group, trimD + 0.03, 0.04, D, -halfW + trimD / 2 + 0.01, wainscotH + 0.02, 0, mats.darkSteel);

  addBoxMesh(group, trimD, wainscotH, D, halfW - trimD / 2, wainscotH / 2, 0, mats.plywood);
  addBoxMesh(group, trimD + 0.01, 0.12, D, halfW - trimD / 2 - 0.005, 0.08, 0, mats.hazard);
  addBoxMesh(group, trimD + 0.03, 0.04, D, halfW - trimD / 2 - 0.01, wainscotH + 0.02, 0, mats.darkSteel);

  // Wall stencil signage on the back wall
  const stencilGeo = new THREE.PlaneGeometry(3.2, 1.2);
  const stencilMesh = new THREE.Mesh(stencilGeo, mats.stencilDecal);
  stencilMesh.position.set(1.6, 2.75, -halfD + 0.02);
  group.add(stencilMesh);

  // Gritty pre-painted graffiti tags around the room
  const grafGeo = new THREE.PlaneGeometry(2.6, 1.3);
  const g1 = new THREE.Mesh(grafGeo, mats.graffitiGetOut);
  g1.position.set(1.25, 2.08, -halfD + 0.022);
  group.add(g1);

  const g2 = new THREE.Mesh(grafGeo, mats.graffitiNoRules);
  g2.position.set(-halfW + 0.025, 2.15, 0.25);
  g2.rotation.y = Math.PI / 2;
  group.add(g2);

  const g3 = new THREE.Mesh(grafGeo, mats.graffitiXMarks);
  g3.position.set(halfW - 0.025, 2.0, -3.5);
  g3.rotation.y = -Math.PI / 2;
  group.add(g3);

  const g4 = new THREE.Mesh(grafGeo, mats.graffitiXMarks);
  g4.position.set(-1.6, 2.15, halfD - 0.025);
  g4.rotation.y = Math.PI;
  group.add(g4);

  // Dark drag / oil stains on floor & near exit door
  const stainGeo = new THREE.PlaneGeometry(2.1, 2.1);
  const s1 = new THREE.Mesh(stainGeo, mats.floorStain);
  s1.rotation.x = -Math.PI / 2;
  s1.position.set(1.3, 0.032, -0.5);
  group.add(s1);

  const s2 = new THREE.Mesh(stainGeo, mats.floorStain);
  s2.rotation.x = -Math.PI / 2;
  s2.rotation.z = 1.4;
  s2.scale.setScalar(1.25);
  s2.position.set(-3.1, 0.012, 1.7);
  group.add(s2);

  // Bullseye Knife Throwing Targets (soft wooden boards — knives stick cleanly!)
  const addTarget = (id: string, x: number, y: number, z: number, rotY: number, isWallZ: boolean) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(x, y, z);
    tGroup.rotation.y = rotY;
    const backing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.055, 24), mats.plywood);
    backing.rotation.x = Math.PI / 2;
    backing.castShadow = true;
    tGroup.add(backing);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.43, 24), mats.targetFace);
    face.position.z = 0.03;
    tGroup.add(face);
    group.add(tGroup);
    if (isWallZ) {
      registerBoxCollider(id, 'Target', [x, y, z], [0.92, 0.92, 0.1], 'soft');
    } else {
      registerBoxCollider(id, 'Target', [x, y, z], [0.1, 0.92, 0.92], 'soft');
    }
  };
  addTarget('target-back', 2.8, 1.55, -halfD + 0.06, 0, true);
  addTarget('target-east', halfW - 0.06, 1.55, 1.15, -Math.PI / 2, false);

  // Soft plywood wainscot colliders so throwing knives can also stick into low wall boards
  registerBoxCollider('wainscot-n', 'Wall Board', [0, wainscotH / 2, -halfD + 0.03], [W, wainscotH, 0.06], 'soft');
  registerBoxCollider('wainscot-s', 'Wall Board', [0, wainscotH / 2, halfD - 0.03], [W, wainscotH, 0.06], 'soft');
  registerBoxCollider('wainscot-w', 'Wall Board', [-halfW + 0.03, wainscotH / 2, 0], [0.06, wainscotH, D], 'soft');
  registerBoxCollider('wainscot-e', 'Wall Board', [halfW - 0.03, wainscotH / 2, 0], [0.06, wainscotH, D], 'soft');

  // --- 4. Structural Steel Pilasters & Ceiling Trusses ---
  const pilasterZs = [-3.6, 0, 3.6];
  for (const z of pilasterZs) {
    // Left pilaster
    addBoxMesh(group, 0.22, H, 0.24, -halfW + 0.11, H / 2, z, mats.darkSteel, {
      castShadow: true,
    });
    registerBoxCollider(`pilaster-w-${z}`, 'Steel Pillar', [-halfW + 0.11, H / 2, z], [0.22, H, 0.24]);
    // Right pilaster
    addBoxMesh(group, 0.22, H, 0.24, halfW - 0.11, H / 2, z, mats.darkSteel, {
      castShadow: true,
    });
    registerBoxCollider(`pilaster-e-${z}`, 'Steel Pillar', [halfW - 0.11, H / 2, z], [0.22, H, 0.24]);

    // Overhead steel I-beam truss spanning room width
    addBoxMesh(group, W, 0.24, 0.18, 0, H - 0.16, z, mats.darkSteel);
    addBoxMesh(group, W, 0.04, 0.26, 0, H - 0.28, z, mats.brushedSteel);
  }

  // Overhead ventilation duct running along east ceiling edge
  const ductGroup = new THREE.Group();
  addBoxMesh(ductGroup, 0.62, 0.42, D - 0.4, halfW - 0.75, H - 0.42, 0, mats.brushedSteel);
  for (let z = -4.2; z <= 4.2; z += 2.1) {
    addBoxMesh(ductGroup, 0.68, 0.48, 0.06, halfW - 0.75, H - 0.42, z, mats.darkSteel);
  }
  group.add(ductGroup);

  // Suspended industrial LED strip light fixtures (4 overhead units)
  const fixturePositions: [number, number][] = [
    [-2.1, -1.8],
    [1.8, -1.8],
    [-2.1, 1.9],
    [1.8, 1.9],
  ];
  for (const [fx, fz] of fixturePositions) {
    const fixture = new THREE.Group();
    fixture.position.set(fx, H - 0.52, fz);
    // Suspension rods
    addBoxMesh(fixture, 0.025, 0.48, 0.025, -0.75, 0.28, 0, mats.darkSteel);
    addBoxMesh(fixture, 0.025, 0.48, 0.025, 0.75, 0.28, 0, mats.darkSteel);
    // Reflector housing
    addBoxMesh(fixture, 2.0, 0.09, 0.34, 0, 0.02, 0, mats.darkSteel);
    // Glowing dual LED bars
    addBoxMesh(fixture, 1.88, 0.035, 0.09, 0, -0.035, -0.075, mats.emissiveTube, {
      receiveShadow: false,
    });
    addBoxMesh(fixture, 1.88, 0.035, 0.09, 0, -0.035, 0.075, mats.emissiveTube, {
      receiveShadow: false,
    });
    group.add(fixture);
  }

  // --- 5. Observation Window (West Wall) ---
  const winGroup = new THREE.Group();
  winGroup.position.set(-halfW + 0.05, 2.05, -1.8);
  addBoxMesh(winGroup, 0.14, 1.56, 2.52, 0, 0, 0, mats.darkSteel);
  addBoxMesh(winGroup, 0.06, 1.32, 2.28, 0.03, 0, 0, mats.observationGlass, {
    receiveShadow: false,
  });
  // Steel vertical security mullions
  addBoxMesh(winGroup, 0.08, 1.32, 0.05, 0.055, 0, -0.4, mats.brushedSteel);
  addBoxMesh(winGroup, 0.08, 1.32, 0.05, 0.055, 0, 0.4, mats.brushedSteel);
  group.add(winGroup);

  // --- 6. Reinforced Steel Exit Door (West Wall, near spawn) ---
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-halfW + 0.04, 0, 2.1);
  // Outer steel frame
  addBoxMesh(doorGroup, 0.14, 2.32, 1.24, 0, 1.16, 0, mats.darkSteel);
  // Door leaf
  addBoxMesh(doorGroup, 0.08, 2.2, 1.06, 0.03, 1.1, 0, mats.doorSteel, { castShadow: false });
  // Small reinforced safety porthole window
  addBoxMesh(doorGroup, 0.09, 0.44, 0.34, 0.035, 1.62, 0, mats.darkSteel);
  addBoxMesh(doorGroup, 0.05, 0.36, 0.26, 0.06, 1.62, 0, mats.observationGlass, {
    receiveShadow: false,
  });
  // Red panic crash bar
  addBoxMesh(doorGroup, 0.08, 0.07, 0.78, 0.09, 1.02, 0, mats.safetyRed);
  addBoxMesh(doorGroup, 0.06, 0.14, 0.08, 0.07, 1.02, -0.34, mats.darkSteel);
  addBoxMesh(doorGroup, 0.06, 0.14, 0.08, 0.07, 1.02, 0.34, mats.darkSteel);
  // Illuminated EXIT sign mounted above door
  addBoxMesh(doorGroup, 0.08, 0.24, 0.56, 0.05, 2.52, 0, mats.darkSteel);
  addBoxMesh(doorGroup, 0.02, 0.19, 0.5, 0.095, 2.52, 0, mats.exitSign, {
    receiveShadow: false,
  });
  group.add(doorGroup);

  // --- 7. Back-Wall Heavy Butcher-Block Workbench (Composite 10-part prop) ---
  const wbX = -1.3;
  const wbZ = -halfD + 0.52;
  const wbW = 3.2;
  const wbH = 0.92;
  const wbD = 0.92;
  const wbGroup = new THREE.Group();
  wbGroup.position.set(wbX, 0, wbZ);

  // Legs
  const legOffsets: [number, number][] = [
    [-wbW / 2 + 0.1, -wbD / 2 + 0.1],
    [wbW / 2 - 0.1, -wbD / 2 + 0.1],
    [-wbW / 2 + 0.1, wbD / 2 - 0.1],
    [wbW / 2 - 0.1, wbD / 2 - 0.1],
  ];
  for (const [lx, lz] of legOffsets) {
    addBoxMesh(wbGroup, 0.09, wbH - 0.08, 0.09, lx, (wbH - 0.08) / 2, lz, mats.darkSteel, {
      castShadow: true,
    });
  }
  // Lower steel shelf
  addBoxMesh(wbGroup, wbW - 0.16, 0.05, wbD - 0.18, 0, 0.26, 0, mats.darkSteel, {
    castShadow: true,
  });
  // Butcher-block countertop
  addBoxMesh(wbGroup, wbW, 0.08, wbD, 0, wbH - 0.04, 0, mats.butcherBlock, {
    castShadow: true,
  });
  // Side vise fixture (accent detail)
  addBoxMesh(wbGroup, 0.26, 0.16, 0.28, -wbW / 2 + 0.34, wbH + 0.08, wbD / 2 - 0.12, mats.safetyRed, {
    castShadow: true,
  });
  addBoxMesh(wbGroup, 0.32, 0.04, 0.04, -wbW / 2 + 0.34, wbH + 0.06, wbD / 2 + 0.05, mats.brushedSteel);
  // Pegboard backing + frame
  addBoxMesh(wbGroup, wbW - 0.04, 1.15, 0.04, 0, wbH + 0.62, -wbD / 2 + 0.04, mats.pegboard);
  addBoxMesh(wbGroup, wbW, 0.06, 0.07, 0, wbH + 1.22, -wbD / 2 + 0.04, mats.darkSteel);
  // Task light hood over workbench
  addBoxMesh(wbGroup, 2.2, 0.08, 0.24, 0, wbH + 1.72, -0.05, mats.safetyYellow);
  addBoxMesh(wbGroup, 2.04, 0.03, 0.1, 0, wbH + 1.67, -0.05, mats.emissiveWarm, {
    receiveShadow: false,
  });
  group.add(wbGroup);

  // Exact per-part colliders so props rest cleanly on countertop or under-shelf
  registerBoxCollider('workbench-top', 'Workbench Top', [wbX, wbH - 0.04, wbZ], [wbW, 0.08, wbD], 'soft');
  registerBoxCollider('workbench-shelf', 'Workbench Shelf', [wbX, 0.26, wbZ], [wbW - 0.16, 0.05, wbD - 0.18]);
  registerBoxCollider('workbench-pegboard', 'Workbench Pegboard', [wbX, wbH + 0.62, wbZ - wbD / 2 + 0.04], [wbW - 0.04, 1.15, 0.06]);
  for (let i = 0; i < legOffsets.length; i++) {
    const [lx, lz] = legOffsets[i];
    registerBoxCollider(
      `workbench-leg-${i}`,
      'Workbench Leg',
      [wbX + lx, (wbH - 0.08) / 2, wbZ + lz],
      [0.09, wbH - 0.08, 0.09],
    );
  }
  // Vise collider
  registerBoxCollider(
    'workbench-vise',
    'Bench Vise',
    [wbX - wbW / 2 + 0.34, wbH + 0.08, wbZ + wbD / 2 - 0.12],
    [0.26, 0.16, 0.28],
  );

  // --- 8. East-Wall Industrial Storage Rack (Stage 5 props will sit here!) ---
  const rackX = halfW - 0.46;
  const rackZ = -1.0;
  const rackW = 0.78;
  const rackD = 2.6;
  const rackH = 2.25;
  const rackGroup = new THREE.Group();
  rackGroup.position.set(rackX, 0, rackZ);

  const postOffsets: [number, number][] = [
    [-rackW / 2 + 0.04, -rackD / 2 + 0.04],
    [rackW / 2 - 0.04, -rackD / 2 + 0.04],
    [-rackW / 2 + 0.04, rackD / 2 - 0.04],
    [rackW / 2 - 0.04, rackD / 2 - 0.04],
  ];
  for (const [px, pz] of postOffsets) {
    addBoxMesh(rackGroup, 0.07, rackH, 0.07, px, rackH / 2, pz, mats.safetyYellow, {
      castShadow: true,
    });
  }
  const shelfHeights = [0.22, 0.96, 1.68, 2.18];
  for (const sy of shelfHeights) {
    addBoxMesh(rackGroup, rackW, 0.055, rackD, 0, sy, 0, mats.darkSteel, { castShadow: true });
    addBoxMesh(rackGroup, rackW - 0.1, 0.035, rackD - 0.1, 0, sy + 0.03, 0, mats.plywood);
  }
  group.add(rackGroup);

  // Hollow shelf colliders so props sit ON each shelf without spawning inside a solid box
  for (let i = 0; i < postOffsets.length; i++) {
    const [px, pz] = postOffsets[i];
    registerBoxCollider(
      `storage-rack-post-${i}`,
      'Rack Post',
      [rackX + px, rackH / 2, rackZ + pz],
      [0.07, rackH, 0.07],
    );
  }
  for (let i = 0; i < shelfHeights.length; i++) {
    const sy = shelfHeights[i];
    // Matches top surface sy + 0.0475 with generous thickness so fast throws never tunnel
    registerBoxCollider(
      `storage-rack-shelf-${i}`,
      'Rack Shelf',
      [rackX, sy + 0.0025, rackZ],
      [rackW, 0.09, rackD],
    );
  }

  // --- 9. Back-Right Wooden Pallet & Crate Stack (Stepped collision obstacle) ---
  const palletX = 2.9;
  const palletZ = -3.85;
  const palletGroup = new THREE.Group();
  palletGroup.position.set(palletX, 0, palletZ);

  // Pallet skids & top deck (low 0.16m step so player can autostep or jump onto it)
  addBoxMesh(palletGroup, 1.5, 0.09, 0.12, 0, 0.045, -0.52, mats.palletWood, { castShadow: true });
  addBoxMesh(palletGroup, 1.5, 0.09, 0.12, 0, 0.045, 0, mats.palletWood, { castShadow: true });
  addBoxMesh(palletGroup, 1.5, 0.09, 0.12, 0, 0.045, 0.52, mats.palletWood, { castShadow: true });
  for (let i = -3; i <= 3; i++) {
    addBoxMesh(palletGroup, 1.52, 0.04, 0.15, 0, 0.11, i * 0.18, mats.palletWood, {
      castShadow: true,
    });
  }
  group.add(palletGroup);
  registerBoxCollider('pallet', 'Wooden Pallet', [palletX, 0.065, palletZ], [1.52, 0.13, 1.24]);

  // Large crate on pallet
  const c1X = palletX + 0.12;
  const c1Z = palletZ - 0.12;
  addBoxMesh(group, 0.88, 0.82, 0.88, c1X, 0.13 + 0.41, c1Z, mats.crateWood, {
    castShadow: true,
    name: 'crate-large',
  });
  registerBoxCollider('crate-large', 'Large Crate', [c1X, 0.13 + 0.41, c1Z], [0.88, 0.82, 0.88], 'soft');

  // Secondary medium crate stacked beside/slightly offset for corner-slide testing
  const c2X = palletX - 0.68;
  const c2Z = palletZ + 0.28;
  addBoxMesh(group, 0.58, 0.58, 0.58, c2X, 0.29, c2Z, mats.crateWood, {
    castShadow: true,
    name: 'crate-small',
  });
  registerBoxCollider('crate-small', 'Small Crate', [c2X, 0.29, c2Z], [0.58, 0.58, 0.58], 'soft');

  // --- 10. Steel Smash Pedestal Island (Mid-left obstacle to test strafing & wall slide) ---
  const pedX = -2.65;
  const pedZ = 0.25;
  const pedW = 1.25;
  const pedD = 0.86;
  const pedH = 0.82;
  const pedGroup = new THREE.Group();
  pedGroup.position.set(pedX, 0, pedZ);
  addBoxMesh(pedGroup, pedW - 0.12, pedH - 0.08, pedD - 0.12, 0, (pedH - 0.08) / 2, 0, mats.darkSteel, {
    castShadow: true,
  });
  addBoxMesh(pedGroup, pedW, 0.08, pedD, 0, pedH - 0.04, 0, mats.butcherBlock, {
    castShadow: true,
  });
  // Rubber corner bumpers
  addBoxMesh(pedGroup, pedW + 0.03, 0.07, 0.08, 0, 0.12, pedD / 2, mats.hazard);
  addBoxMesh(pedGroup, pedW + 0.03, 0.07, 0.08, 0, 0.12, -pedD / 2, mats.hazard);
  group.add(pedGroup);
  registerBoxCollider('smash-table', 'Smash Table', [pedX, pedH / 2, pedZ], [pedW, pedH, pedD]);

  // --- 11. Steel Weapon Stand Silhouette (East-front wall, ready for Stage 4) ---
  const standX = halfW - 0.35;
  const standZ = 2.65;
  const standGroup = new THREE.Group();
  standGroup.position.set(standX, 0, standZ);
  addBoxMesh(standGroup, 0.48, 0.06, 1.35, 0, 0.03, 0, mats.darkSteel, { castShadow: true });
  addBoxMesh(standGroup, 0.08, 1.65, 1.22, 0.18, 0.86, 0, mats.pegboard);
  addBoxMesh(standGroup, 0.12, 1.72, 0.08, 0.18, 0.86, -0.62, mats.darkSteel);
  addBoxMesh(standGroup, 0.12, 1.72, 0.08, 0.18, 0.86, 0.62, mats.darkSteel);
  addBoxMesh(standGroup, 0.24, 0.05, 1.18, 0.08, 0.72, 0, mats.brushedSteel);
  addBoxMesh(standGroup, 0.24, 0.05, 1.18, 0.08, 1.24, 0, mats.brushedSteel);
  group.add(standGroup);
  registerBoxCollider('weapon-rack', 'Weapon Stand', [standX, 0.86, standZ], [0.48, 1.72, 1.35]);

  const applyQuality = (quality: 'high' | 'low') => {
    const high = quality === 'high';
    mats.wallBlock.bumpMap = high ? textures.cinderblockBump : null;
    mats.wallBlock.needsUpdate = true;
    mats.floor.roughnessMap = high ? textures.concreteRoughness : null;
    mats.floor.needsUpdate = true;
  };

  const applyRoomTheme = (roomId: RoomId) => {
    const theme = getRoomTheme(roomId);
    mats.wallBlock.color.set(theme.wallTintHex);
    mats.floor.color.set(theme.floorTintHex);
    mats.plywood.color.set(theme.plywoodTintHex);
    mats.emissiveTube.emissive.set(theme.tubeEmissiveHex);
    mats.emissiveWarm.emissive.set(theme.warmEmissiveHex);
    mats.exitSign.emissive.set(theme.exitEmissiveHex);
  };

  // Dispose helper cleans up every geometry and material created here
  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    for (const mat of Object.values(mats)) {
      mat.dispose();
    }
  };

  return { group, colliders, applyQuality, applyRoomTheme, dispose };
}
