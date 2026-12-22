import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { COLLISION_GROUPS, DEBRIS_CONFIG, MATERIAL_DAMAGE, MELEE_CONFIG } from './config';
import type { DestructionManager } from './destruction';
import type { GraffitiManager } from './graffiti';
import type { PhysicsWorld } from './physics';
import type { RagdollManager } from './ragdoll';
import type { ProceduralTextureSet } from './textures';
import type { GraphicsQuality, MeleeWeaponKind, PropKind, PropMaterial } from './types';

export type PropEvent =
  | { type: 'break'; kind: PropKind; material: PropMaterial; isSprayCan: boolean }
  | { type: 'partSnap'; material: PropMaterial }
  | { type: 'dent' }
  | { type: 'knifeStick' }
  | { type: 'impact'; material: PropMaterial; speed: number };

const _syncWorldPos = new THREE.Vector3();
const _syncWorldQuat = new THREE.Quaternion();
const _partWorldPos = new THREE.Vector3();
const _partWorldQuat = new THREE.Quaternion();
const _partWorldScale = new THREE.Vector3();

interface PartBaseTransform {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  rot: THREE.Euler;
  scale: THREE.Vector3;
  detachable: boolean;
  detached: boolean;
}

export interface DynamicProp {
  id: string;
  baseName: string;
  name: string;
  kind: PropKind;
  material: PropMaterial;
  mass: number;
  hp: number;
  maxHp: number;
  dentStage: number;
  cracked: boolean;
  broken: boolean;
  locked: boolean;
  stuck: boolean;
  stuckTo: {
    mesh: THREE.Object3D;
    localPos: THREE.Vector3;
    localQuat: THREE.Quaternion;
    parentPropId?: string;
  } | null;
  thrownAsKnife: boolean;
  sprayColor?: string;
  colorHex: string;
  screenMat?: THREE.MeshStandardMaterial;
  mesh: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  halfExtent: number;
  spawnPos: [number, number, number];
  spawnRot: [number, number, number];
  highlightMats: THREE.MeshStandardMaterial[];
  baseEmissive: number[];
  baseColors: number[];
  baseRoughness: number[];
  parts: PartBaseTransform[];
  prevVelX: number;
  prevVelY: number;
  prevVelZ: number;
  graceTimer: number;
}

interface PropSpawnSpec {
  id: string;
  kind: PropKind;
  pos: [number, number, number];
  rotY?: number;
  variant?: number;
  sprayColor?: string;
}

const PROP_SPAWNS: PropSpawnSpec[] = [
  // Back workbench top (Y = 0.92)
  { id: 'toolbox-wb', kind: 'toolbox', pos: [-2.18, 1.066, -4.92], rotY: 0.14 },
  { id: 'monitor-wb', kind: 'monitor', pos: [-1.36, 1.12, -5.02], rotY: 0.08 },
  { id: 'keyboard-wb', kind: 'keyboard', pos: [-1.36, 0.938, -4.64], rotY: 0.04 },
  { id: 'pc-wb', kind: 'pc', pos: [-0.76, 1.15, -4.96], rotY: -0.1 },
  { id: 'plate-wb-1', kind: 'plate', pos: [-0.46, 0.942, -4.68], variant: 0 },
  { id: 'spray-red', kind: 'spraycan', pos: [-0.26, 1.03, -4.78], sprayColor: '#ef4444' },
  { id: 'spray-yellow', kind: 'spraycan', pos: [-0.08, 1.03, -4.84], sprayColor: '#facc15' },
  { id: 'bottle-wb', kind: 'bottle', pos: [0.14, 1.07, -4.96], variant: 0 },
  { id: 'knife-wb', kind: 'knife', pos: [-1.72, 0.952, -4.72], rotY: 0.5 },

  // Back workbench lower shelf (Y = 0.285)
  { id: 'bottle-wb-low-1', kind: 'bottle', pos: [-2.08, 0.435, -4.86], variant: 1 },
  { id: 'bottle-wb-low-2', kind: 'bottle', pos: [-1.88, 0.435, -4.92], variant: 2 },
  { id: 'vase-wb-low', kind: 'vase', pos: [-1.2, 0.455, -4.9], variant: 0 },
  { id: 'tv-wb-low', kind: 'tv', pos: [-0.42, 0.515, -4.9], rotY: 0.1 },

  // Smash pedestal island (top Y = 0.82)
  { id: 'bottle-ped', kind: 'bottle', pos: [-2.94, 0.97, 0.14], variant: 2 },
  { id: 'bottle-ped-2', kind: 'bottle', pos: [-3.06, 0.97, 0.46], variant: 0 },
  { id: 'plate-ped-1', kind: 'plate', pos: [-2.26, 0.842, -0.01], variant: 1 },
  { id: 'vase-ped', kind: 'vase', pos: [-2.42, 0.99, 0.34], variant: 1 },
  { id: 'spray-cyan', kind: 'spraycan', pos: [-2.72, 0.93, 0.44], sprayColor: '#22d3ee' },

  // East storage rack shelf 0 (top Y = 0.268)
  { id: 'pc-rack-low', kind: 'pc', pos: [4.52, 0.498, -1.78], rotY: -Math.PI / 2 },
  { id: 'monitor-rack-low', kind: 'monitor', pos: [4.66, 0.468, -0.96], rotY: -Math.PI / 2 },
  { id: 'keyboard-rack-low', kind: 'keyboard', pos: [4.38, 0.286, -0.96], rotY: -Math.PI / 2 },
  { id: 'bottle-rack-low-1', kind: 'bottle', pos: [4.46, 0.418, -0.28], variant: 2 },
  { id: 'bottle-rack-low-2', kind: 'bottle', pos: [4.62, 0.418, -0.06], variant: 0 },

  // East storage rack shelf 1 (top Y = 1.008)
  { id: 'crate-rack', kind: 'crate', pos: [4.48, 1.188, -1.72], rotY: 0.08 },
  { id: 'toolbox-rack', kind: 'toolbox', pos: [4.48, 1.154, -0.92], rotY: Math.PI / 2 - 0.1 },
  { id: 'bottle-rack', kind: 'bottle', pos: [4.48, 1.158, -0.18], variant: 1 },
  { id: 'plate-rack-1', kind: 'plate', pos: [4.46, 1.03, 0.08], variant: 2 },

  // East storage rack shelf 2 (top Y = 1.728)
  { id: 'bottle-rack-top-1', kind: 'bottle', pos: [4.46, 1.878, -1.92], variant: 0 },
  { id: 'bottle-rack-top-2', kind: 'bottle', pos: [4.58, 1.878, -1.68], variant: 2 },
  { id: 'vase-rack', kind: 'vase', pos: [4.48, 1.898, -1.25], variant: 2 },
  { id: 'knife-rack', kind: 'knife', pos: [4.46, 1.76, -0.42], rotY: Math.PI / 2 + 0.25 },
  { id: 'plate-rack-2', kind: 'plate', pos: [4.48, 1.75, -0.04], variant: 0 },

  // East storage rack top shelf 3 (top Y = 2.228)
  { id: 'bottle-rack-roof-1', kind: 'bottle', pos: [4.48, 2.378, -1.78], variant: 1 },
  { id: 'bottle-rack-roof-2', kind: 'bottle', pos: [4.48, 2.378, -1.48], variant: 0 },
  { id: 'vase-rack-roof', kind: 'vase', pos: [4.48, 2.398, -0.78], variant: 0 },
  { id: 'plate-rack-roof', kind: 'plate', pos: [4.48, 2.25, -0.15], variant: 1 },

  // Back-right large crate (top Y = 0.95) & small crate (top Y = 0.58)
  { id: 'tv-crate', kind: 'tv', pos: [3.02, 1.18, -3.97], rotY: -0.52 },
  { id: 'plate-small-crate', kind: 'plate', pos: [2.16, 0.602, -3.57], variant: 2 },

  // Center rubber smash mat (top Y = 0.025) — smashable table with a retro CRT TV sitting on top!
  { id: 'table-center', kind: 'table', pos: [0.45, 0.385, -1.05], rotY: 0.06 },
  { id: 'tv-center', kind: 'tv', pos: [0.45, 0.976, -1.05], rotY: -0.12 },
  { id: 'knife-table', kind: 'knife', pos: [0.06, 0.778, -0.84], rotY: 1.1 },
  { id: 'bottle-table-1', kind: 'bottle', pos: [0.84, 0.895, -0.84], variant: 1 },
  { id: 'plate-table-1', kind: 'plate', pos: [0.82, 0.767, -1.24], variant: 0 },
  { id: 'crate-mat', kind: 'crate', pos: [-0.62, 0.205, -1.25], rotY: -0.22 },
  { id: 'block-mat', kind: 'cinderblock', pos: [1.55, 0.125, -0.68], rotY: 0.42 },
  { id: 'ball-mat', kind: 'ball', pos: [-0.36, 0.195, -0.18] },

  // Stage 4 melee weapons right at the front edge of the smash mat
  { id: 'bat-mat', kind: 'bat', pos: [-1.08, 0.082, 0.56], rotY: 0.48 },
  { id: 'hammer-mat', kind: 'hammer', pos: [1.08, 0.095, 0.56], rotY: -0.45 },
  // Stage 7 unlockable weapons (hidden until unlocked in Shop)
  { id: 'crowbar-mat', kind: 'crowbar', pos: [-0.52, 0.075, 0.78], rotY: 0.25 },
  { id: 'pipe-mat', kind: 'pipe', pos: [0.04, 0.08, 0.82], rotY: -0.18 },
  { id: 'katana-mat', kind: 'katana', pos: [0.6, 0.072, 0.76], rotY: 0.36 },

  // Stage 5 wooden workshop chairs
  { id: 'chair-center', kind: 'chair', pos: [1.38, 0.44, -1.78], rotY: -2.25 },
  { id: 'chair-wb', kind: 'chair', pos: [-1.32, 0.44, -3.72], rotY: 0.22 },
  { id: 'chair-west', kind: 'chair', pos: [-1.62, 0.44, 0.98], rotY: 1.9 },
];

const BOTTLE_COLORS = ['#2e8555', '#9e5a24', '#3b7ea1'];
const VASE_COLORS = ['#d8cfc0', '#3d5a73', '#a84f3c'];
const PLATE_COLORS = ['#e5dfd3', '#b8c7d1', '#d4b8a1'];

function addPart(
  parent: THREE.Group,
  parts: PartBaseTransform[],
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  parts.push({
    mesh,
    pos: mesh.position.clone(),
    rot: mesh.rotation.clone(),
    scale: mesh.scale.clone(),
    detachable: false,
    detached: false,
  });
  return mesh;
}

function markDetachableParts(kind: PropKind, parts: PartBaseTransform[]): void {
  let indices: number[] = [];
  switch (kind) {
    case 'chair':
      indices = [1, 2, 3, 4, 5, 6, 7, 8]; // 4 legs, 2 back posts, 2 back slats
      break;
    case 'table':
      indices = [1, 2, 3, 4, 5, 6]; // 4 legs, 2 braces
      break;
    case 'crate':
      indices = [1, 2]; // top & bottom steel bands
      break;
    case 'tv':
      indices = [1, 3, 4]; // rear shell + 2 knobs
      break;
    case 'monitor':
      indices = [2, 3]; // neck + stand base
      break;
    case 'pc':
      indices = [1, 2]; // front vent + power LED
      break;
    case 'keyboard':
      indices = [1]; // keycap bank
      break;
    case 'toolbox':
      indices = [2, 3, 6]; // 2 chrome latches + handle
      break;
    case 'bottle':
      indices = [1, 2]; // bottle cap + label
      break;
    case 'spraycan':
      indices = [2]; // spray nozzle
      break;
    default:
      break;
  }
  for (const idx of indices) {
    if (parts[idx]) {
      parts[idx].detachable = true;
    }
  }
}

function trackHighlightMat(
  mat: THREE.MeshStandardMaterial,
  highlightMats: THREE.MeshStandardMaterial[],
  baseEmissive: number[],
  baseColors: number[],
  baseRoughness: number[],
): THREE.MeshStandardMaterial {
  highlightMats.push(mat);
  baseEmissive.push(mat.emissive.getHex());
  baseColors.push(mat.color.getHex());
  baseRoughness.push(mat.roughness);
  return mat;
}

function cloneForHighlight(
  mat: THREE.MeshStandardMaterial,
  highlightMats: THREE.MeshStandardMaterial[],
  baseEmissive: number[],
  baseColors: number[],
  baseRoughness: number[],
): THREE.MeshStandardMaterial {
  return trackHighlightMat(mat.clone(), highlightMats, baseEmissive, baseColors, baseRoughness);
}

export class PropManager {
  public readonly group = new THREE.Group();
  public readonly props: DynamicProp[] = [];
  public onEvent?: (evt: PropEvent) => void;
  private readonly byColliderHandle = new Map<number, DynamicProp>();
  private readonly sharedGeometries: THREE.BufferGeometry[] = [];
  private readonly sharedMaterials: THREE.Material[] = [];
  private readonly crtCrackedTex: THREE.CanvasTexture;
  private readonly crtStaticTex: THREE.CanvasTexture;
  private unlockedWeapons = new Set<MeleeWeaponKind>(['bat', 'hammer']);

  constructor(physics: PhysicsWorld, textures: ProceduralTextureSet) {
    this.group.name = 'dynamic-props';
    this.crtStaticTex = textures.crtStatic;
    this.crtCrackedTex = textures.crtCracked;

    const baseCrateMat = new THREE.MeshStandardMaterial({
      map: textures.crateWood,
      roughness: 0.85,
      metalness: 0.02,
    });
    const baseTableWood = new THREE.MeshStandardMaterial({
      map: textures.butcherBlock,
      roughness: 0.72,
      metalness: 0.02,
    });
    const baseRedSteel = new THREE.MeshStandardMaterial({
      color: '#b03428',
      roughness: 0.36,
      metalness: 0.58,
    });
    const baseDarkMetal = new THREE.MeshStandardMaterial({
      color: '#252930',
      roughness: 0.42,
      metalness: 0.82,
    });
    const basePlastic = new THREE.MeshStandardMaterial({
      color: '#20242b',
      roughness: 0.58,
      metalness: 0.14,
    });
    const baseBeigePlastic = new THREE.MeshStandardMaterial({
      color: '#4a4d52',
      roughness: 0.65,
      metalness: 0.08,
    });
    const baseChrome = new THREE.MeshStandardMaterial({
      color: '#b6beca',
      roughness: 0.2,
      metalness: 0.94,
    });
    const baseBrass = new THREE.MeshStandardMaterial({
      color: '#c2923a',
      roughness: 0.32,
      metalness: 0.86,
    });
    const baseConcrete = new THREE.MeshStandardMaterial({
      color: '#767b82',
      roughness: 0.95,
      metalness: 0.02,
    });
    const baseRubber = new THREE.MeshStandardMaterial({
      color: '#26292e',
      roughness: 0.86,
      metalness: 0.04,
    });
    const baseAccentOrange = new THREE.MeshStandardMaterial({
      color: '#d97724',
      roughness: 0.72,
      metalness: 0.04,
    });
    const baseLabelMat = new THREE.MeshStandardMaterial({
      color: '#e8dec6',
      roughness: 0.88,
      metalness: 0.0,
    });
    const baseLedRed = new THREE.MeshStandardMaterial({
      color: '#ff4b3a',
      emissive: '#ef4444',
      emissiveIntensity: 1.6,
      roughness: 0.3,
    });

    this.sharedMaterials.push(
      baseCrateMat,
      baseTableWood,
      baseRedSteel,
      baseDarkMetal,
      basePlastic,
      baseBeigePlastic,
      baseChrome,
      baseBrass,
      baseConcrete,
      baseRubber,
      baseAccentOrange,
      baseLabelMat,
      baseLedRed,
    );

    // Reusable procedural geometries
    const vaseProfile = [
      new THREE.Vector2(0.0, -0.17),
      new THREE.Vector2(0.075, -0.17),
      new THREE.Vector2(0.115, -0.07),
      new THREE.Vector2(0.125, 0.02),
      new THREE.Vector2(0.072, 0.1),
      new THREE.Vector2(0.056, 0.145),
      new THREE.Vector2(0.072, 0.17),
    ];
    const vaseGeo = new THREE.LatheGeometry(vaseProfile, 18);
    vaseGeo.computeVertexNormals();

    const bottleProfile = [
      new THREE.Vector2(0.0, -0.15),
      new THREE.Vector2(0.046, -0.15),
      new THREE.Vector2(0.048, -0.13),
      new THREE.Vector2(0.048, 0.02),
      new THREE.Vector2(0.02, 0.095),
      new THREE.Vector2(0.019, 0.135),
      new THREE.Vector2(0.022, 0.14),
      new THREE.Vector2(0.018, 0.145),
    ];
    const bottleGeo = new THREE.LatheGeometry(bottleProfile, 16);
    bottleGeo.computeVertexNormals();

    const boxGeoSmall = new THREE.BoxGeometry(0.36, 0.36, 0.36);
    const boxTrimGeo = new THREE.BoxGeometry(0.375, 0.04, 0.375);
    const toolboxBaseGeo = new THREE.BoxGeometry(0.46, 0.18, 0.24);
    const toolboxLidGeo = new THREE.BoxGeometry(0.47, 0.06, 0.25);
    const toolboxLatchGeo = new THREE.BoxGeometry(0.05, 0.07, 0.02);
    const toolboxHandleGeo = new THREE.BoxGeometry(0.18, 0.03, 0.03);
    const toolboxPostGeo = new THREE.BoxGeometry(0.03, 0.05, 0.03);
    const bottleCapGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.024, 12);
    const bottleLabelGeo = new THREE.CylinderGeometry(0.049, 0.049, 0.075, 16, 1, true);
    const cinderGeo = new THREE.BoxGeometry(0.38, 0.2, 0.19);
    const cinderHoleGeo = new THREE.BoxGeometry(0.11, 0.206, 0.105);
    const ballGeo = new THREE.SphereGeometry(0.17, 20, 16);
    const ballBandGeo = new THREE.TorusGeometry(0.168, 0.012, 8, 28);

    // CRT TV
    const tvBodyGeo = new THREE.BoxGeometry(0.56, 0.44, 0.36);
    const tvBackGeo = new THREE.BoxGeometry(0.4, 0.34, 0.16);
    const tvScreenGeo = new THREE.PlaneGeometry(0.42, 0.32);
    const tvKnobGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.02, 10);
    // Flat Monitor
    const monPanelGeo = new THREE.BoxGeometry(0.56, 0.34, 0.045);
    const monScreenGeo = new THREE.PlaneGeometry(0.51, 0.29);
    const monNeckGeo = new THREE.BoxGeometry(0.08, 0.1, 0.04);
    const monBaseGeo = new THREE.BoxGeometry(0.24, 0.025, 0.18);
    // PC Tower
    const pcBodyGeo = new THREE.BoxGeometry(0.22, 0.46, 0.44);
    const pcVentGeo = new THREE.BoxGeometry(0.16, 0.22, 0.02);
    const pcLedGeo = new THREE.BoxGeometry(0.03, 0.018, 0.015);
    // Smashable Table
    const tblTopGeo = new THREE.BoxGeometry(1.12, 0.06, 0.68);
    const tblLegGeo = new THREE.BoxGeometry(0.065, 0.66, 0.065);
    const tblBraceGeo = new THREE.BoxGeometry(0.98, 0.05, 0.04);
    // Spray Can
    const canBodyGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.16, 14);
    const canDomeGeo = new THREE.CylinderGeometry(0.02, 0.036, 0.026, 14);
    const canNozzleGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.024, 10);
    // Throwing Knife
    const knifeBladeGeo = new THREE.BoxGeometry(0.028, 0.008, 0.24);
    const knifeGuardGeo = new THREE.BoxGeometry(0.072, 0.016, 0.018);
    const knifeGripGeo = new THREE.BoxGeometry(0.026, 0.022, 0.12);
    // Baseball Bat (oriented along Z: barrel toward -Z, grip toward +Z)
    const batBarrelGeo = new THREE.CylinderGeometry(0.02, 0.036, 0.56, 14);
    batBarrelGeo.rotateX(Math.PI / 2);
    const batGripGeo = new THREE.CylinderGeometry(0.018, 0.019, 0.26, 12);
    batGripGeo.rotateX(Math.PI / 2);
    const batKnobGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.026, 12);
    batKnobGeo.rotateX(Math.PI / 2);
    // Sledgehammer (oriented along Z: steel head at -Z, grip toward +Z)
    const hammerShaftGeo = new THREE.BoxGeometry(0.038, 0.038, 0.72);
    const hammerGripGeo = new THREE.BoxGeometry(0.044, 0.044, 0.24);
    const hammerHeadGeo = new THREE.BoxGeometry(0.2, 0.1, 0.11);
    const hammerCapGeo = new THREE.BoxGeometry(0.026, 0.112, 0.122);
    // Ceramic Dinner Plate
    const plateProfile = [
      new THREE.Vector2(0.0, -0.02),
      new THREE.Vector2(0.075, -0.02),
      new THREE.Vector2(0.095, -0.008),
      new THREE.Vector2(0.135, 0.016),
      new THREE.Vector2(0.135, 0.022),
      new THREE.Vector2(0.088, 0.0),
      new THREE.Vector2(0.0, -0.005),
    ];
    const plateGeo = new THREE.LatheGeometry(plateProfile, 20);
    plateGeo.computeVertexNormals();
    // Wooden Workshop Chair
    const chairSeatGeo = new THREE.BoxGeometry(0.42, 0.045, 0.42);
    const chairLegGeo = new THREE.BoxGeometry(0.045, 0.44, 0.045);
    const chairPostGeo = new THREE.BoxGeometry(0.045, 0.44, 0.045);
    const chairSlatGeo = new THREE.BoxGeometry(0.36, 0.08, 0.03);
    // Desktop Keyboard
    const kbBaseGeo = new THREE.BoxGeometry(0.44, 0.026, 0.155);
    const kbKeysGeo = new THREE.BoxGeometry(0.39, 0.014, 0.115);
    // Steel Crowbar (oriented along Z: hooked claw at -Z, grip at +Z)
    const crowShaftGeo = new THREE.BoxGeometry(0.03, 0.028, 0.74);
    const crowHookGeo = new THREE.BoxGeometry(0.034, 0.085, 0.06);
    const crowTipGeo = new THREE.BoxGeometry(0.04, 0.026, 0.11);
    // Iron Pipe (oriented along Z: flanged collar at -Z)
    const pipeShaftGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.82, 12);
    pipeShaftGeo.rotateX(Math.PI / 2);
    const pipeFlangeGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.06, 12);
    pipeFlangeGeo.rotateX(Math.PI / 2);
    const pipeGripGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.22, 12);
    pipeGripGeo.rotateX(Math.PI / 2);
    // Golden Katana (oriented along Z: blade toward -Z)
    const katanaBladeGeo = new THREE.BoxGeometry(0.012, 0.034, 0.76);
    const katanaGuardGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.016, 12);
    katanaGuardGeo.rotateX(Math.PI / 2);
    const katanaHandleGeo = new THREE.BoxGeometry(0.026, 0.034, 0.26);

    this.sharedGeometries.push(
      vaseGeo,
      bottleGeo,
      boxGeoSmall,
      boxTrimGeo,
      toolboxBaseGeo,
      toolboxLidGeo,
      toolboxLatchGeo,
      toolboxHandleGeo,
      toolboxPostGeo,
      bottleCapGeo,
      bottleLabelGeo,
      cinderGeo,
      cinderHoleGeo,
      ballGeo,
      ballBandGeo,
      tvBodyGeo,
      tvBackGeo,
      tvScreenGeo,
      tvKnobGeo,
      monPanelGeo,
      monScreenGeo,
      monNeckGeo,
      monBaseGeo,
      pcBodyGeo,
      pcVentGeo,
      pcLedGeo,
      tblTopGeo,
      tblLegGeo,
      tblBraceGeo,
      canBodyGeo,
      canDomeGeo,
      canNozzleGeo,
      knifeBladeGeo,
      knifeGuardGeo,
      knifeGripGeo,
      batBarrelGeo,
      batGripGeo,
      batKnobGeo,
      hammerShaftGeo,
      hammerGripGeo,
      hammerHeadGeo,
      hammerCapGeo,
      plateGeo,
      chairSeatGeo,
      chairLegGeo,
      chairPostGeo,
      chairSlatGeo,
      kbBaseGeo,
      kbKeysGeo,
      crowShaftGeo,
      crowHookGeo,
      crowTipGeo,
      pipeShaftGeo,
      pipeFlangeGeo,
      pipeGripGeo,
      katanaBladeGeo,
      katanaGuardGeo,
      katanaHandleGeo,
    );

    const quatHelper = new THREE.Quaternion();
    const eulerHelper = new THREE.Euler();

    for (const spec of PROP_SPAWNS) {
      const mesh = new THREE.Group();
      mesh.name = spec.id;
      const highlightMats: THREE.MeshStandardMaterial[] = [];
      const baseEmissive: number[] = [];
      const baseColors: number[] = [];
      const baseRoughness: number[] = [];
      const parts: PartBaseTransform[] = [];

      let baseName = 'Object';
      let material: PropMaterial = 'wood';
      let colorHex = '#8c7252';
      let mass = 2.0;
      let maxHp = 100;
      let halfExtent = 0.2;
      let colliderDesc: RAPIER.ColliderDesc;
      let linearDamping = 0.25;
      let angularDamping = 0.35;
      let screenMat: THREE.MeshStandardMaterial | undefined;

      switch (spec.kind) {
        case 'crate': {
          baseName = 'Wood Crate';
          material = 'wood';
          colorHex = '#9a7a52';
          mass = 2.2;
          maxHp = MATERIAL_DAMAGE.wood.maxHp;
          halfExtent = 0.25;
          const mWood = cloneForHighlight(baseCrateMat, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mBand = cloneForHighlight(baseDarkMetal, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, boxGeoSmall, mWood, 0, 0, 0);
          addPart(mesh, parts, boxTrimGeo, mBand, 0, 0.145, 0);
          addPart(mesh, parts, boxTrimGeo, mBand, 0, -0.145, 0);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.18, 0.18, 0.18)
            .setDensity(mass / (0.36 * 0.36 * 0.36))
            .setFriction(0.68)
            .setRestitution(0.1);
          break;
        }
        case 'toolbox': {
          baseName = 'Metal Toolbox';
          material = 'metal';
          colorHex = '#b03428';
          mass = 4.6;
          maxHp = 9999;
          halfExtent = 0.26;
          const mRed = cloneForHighlight(baseRedSteel, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mChrome = cloneForHighlight(baseChrome, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mDark = cloneForHighlight(baseDarkMetal, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, toolboxBaseGeo, mRed, 0, -0.045, 0);
          addPart(mesh, parts, toolboxLidGeo, mRed, 0, 0.068, 0);
          addPart(mesh, parts, toolboxLatchGeo, mChrome, -0.14, 0.038, 0.125);
          addPart(mesh, parts, toolboxLatchGeo, mChrome, 0.14, 0.038, 0.125);
          addPart(mesh, parts, toolboxPostGeo, mDark, -0.075, 0.108, 0);
          addPart(mesh, parts, toolboxPostGeo, mDark, 0.075, 0.108, 0);
          addPart(mesh, parts, toolboxHandleGeo, mChrome, 0, 0.132, 0);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.235, 0.145, 0.13)
            .setDensity(mass / (0.47 * 0.29 * 0.26))
            .setFriction(0.65)
            .setRestitution(0.1);
          break;
        }
        case 'bottle': {
          baseName = 'Glass Bottle';
          material = 'glass';
          colorHex = BOTTLE_COLORS[(spec.variant ?? 0) % BOTTLE_COLORS.length];
          mass = 0.65;
          maxHp = MATERIAL_DAMAGE.glass.maxHp;
          halfExtent = 0.16;
          const mGlass = trackHighlightMat(
            new THREE.MeshStandardMaterial({
              color: colorHex,
              roughness: 0.1,
              metalness: 0.1,
              transparent: true,
              opacity: 0.78,
            }),
            highlightMats,
            baseEmissive,
            baseColors,
            baseRoughness,
          );
          const mCap = cloneForHighlight(baseChrome, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mLabel = cloneForHighlight(baseLabelMat, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, bottleGeo, mGlass, 0, 0, 0);
          addPart(mesh, parts, bottleCapGeo, mCap, 0, 0.142, 0);
          addPart(mesh, parts, bottleLabelGeo, mLabel, 0, -0.045, 0, false);
          colliderDesc = RAPIER.ColliderDesc.cylinder(0.15, 0.048)
            .setDensity(mass / (Math.PI * 0.048 * 0.048 * 0.3))
            .setFriction(0.45)
            .setRestitution(0.24);
          break;
        }
        case 'vase': {
          baseName = 'Ceramic Vase';
          material = 'ceramic';
          colorHex = VASE_COLORS[(spec.variant ?? 0) % VASE_COLORS.length];
          mass = 1.45;
          maxHp = MATERIAL_DAMAGE.ceramic.maxHp;
          halfExtent = 0.19;
          const mCeramic = trackHighlightMat(
            new THREE.MeshStandardMaterial({
              color: colorHex,
              roughness: 0.22,
              metalness: 0.06,
            }),
            highlightMats,
            baseEmissive,
            baseColors,
            baseRoughness,
          );
          addPart(mesh, parts, vaseGeo, mCeramic, 0, 0, 0);
          colliderDesc = RAPIER.ColliderDesc.cylinder(0.17, 0.1)
            .setDensity(mass / (Math.PI * 0.1 * 0.1 * 0.34))
            .setFriction(0.55)
            .setRestitution(0.14);
          break;
        }
        case 'cinderblock': {
          baseName = 'Cinderblock';
          material = 'concrete';
          colorHex = '#767b82';
          mass = 8.4;
          maxHp = MATERIAL_DAMAGE.concrete.maxHp;
          halfExtent = 0.22;
          const mBlock = cloneForHighlight(baseConcrete, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mHole = cloneForHighlight(baseDarkMetal, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, cinderGeo, mBlock, 0, 0, 0);
          addPart(mesh, parts, cinderHoleGeo, mHole, -0.085, 0, 0, false);
          addPart(mesh, parts, cinderHoleGeo, mHole, 0.085, 0, 0, false);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.19, 0.1, 0.095)
            .setDensity(mass / (0.38 * 0.2 * 0.19))
            .setFriction(0.85)
            .setRestitution(0.05);
          break;
        }
        case 'ball': {
          baseName = 'Medicine Ball';
          material = 'rubber';
          colorHex = '#26292e';
          mass = 3.1;
          maxHp = 9999;
          halfExtent = 0.18;
          const mRubber = cloneForHighlight(baseRubber, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mBand = cloneForHighlight(baseAccentOrange, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, ballGeo, mRubber, 0, 0, 0);
          const band = addPart(mesh, parts, ballBandGeo, mBand, 0, 0, 0, false);
          band.rotation.x = Math.PI / 2;
          parts[parts.length - 1].rot.copy(band.rotation);
          colliderDesc = RAPIER.ColliderDesc.ball(0.17)
            .setDensity(mass / ((4 / 3) * Math.PI * 0.17 * 0.17 * 0.17))
            .setFriction(0.75)
            .setRestitution(0.62);
          linearDamping = 0.12;
          angularDamping = 0.18;
          break;
        }
        case 'tv': {
          baseName = 'CRT TV';
          material = 'electronics';
          colorHex = '#2b3038';
          mass = 6.2;
          maxHp = MATERIAL_DAMAGE.electronics.maxHp;
          halfExtent = 0.3;
          const mBody = cloneForHighlight(basePlastic, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mBack = cloneForHighlight(baseBeigePlastic, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mScreen = trackHighlightMat(
            new THREE.MeshStandardMaterial({
              map: this.crtStaticTex,
              emissiveMap: this.crtStaticTex,
              emissive: '#8fb5c9',
              emissiveIntensity: 0.72,
              roughness: 0.14,
              metalness: 0.18,
            }),
            highlightMats,
            baseEmissive,
            baseColors,
            baseRoughness,
          );
          screenMat = mScreen;
          addPart(mesh, parts, tvBodyGeo, mBody, 0, 0, 0.04);
          addPart(mesh, parts, tvBackGeo, mBack, 0, 0, -0.16);
          addPart(mesh, parts, tvScreenGeo, mScreen, -0.025, 0.01, 0.222, false);
          const k1 = addPart(mesh, parts, tvKnobGeo, mBack, 0.22, 0.08, 0.222, false);
          k1.rotation.x = Math.PI / 2;
          parts[parts.length - 1].rot.copy(k1.rotation);
          const k2 = addPart(mesh, parts, tvKnobGeo, mBack, 0.22, -0.01, 0.222, false);
          k2.rotation.x = Math.PI / 2;
          parts[parts.length - 1].rot.copy(k2.rotation);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.28, 0.23, 0.22)
            .setDensity(mass / (0.56 * 0.46 * 0.44))
            .setFriction(0.72)
            .setRestitution(0.08);
          break;
        }
        case 'monitor': {
          baseName = 'Monitor';
          material = 'electronics';
          colorHex = '#20242b';
          mass = 3.2;
          maxHp = MATERIAL_DAMAGE.electronics.maxHp * 0.85;
          halfExtent = 0.28;
          const mBody = cloneForHighlight(basePlastic, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mScreen = trackHighlightMat(
            new THREE.MeshStandardMaterial({
              map: this.crtStaticTex,
              emissiveMap: this.crtStaticTex,
              emissive: '#7ca2ba',
              emissiveIntensity: 0.6,
              roughness: 0.16,
              metalness: 0.16,
            }),
            highlightMats,
            baseEmissive,
            baseColors,
            baseRoughness,
          );
          screenMat = mScreen;
          addPart(mesh, parts, monPanelGeo, mBody, 0, 0.03, 0);
          addPart(mesh, parts, monScreenGeo, mScreen, 0, 0.03, 0.024, false);
          addPart(mesh, parts, monNeckGeo, mBody, 0, -0.14, -0.02);
          addPart(mesh, parts, monBaseGeo, mBody, 0, -0.188, 0.01);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.28, 0.2, 0.1)
            .setDensity(mass / (0.56 * 0.4 * 0.2))
            .setFriction(0.66)
            .setRestitution(0.1);
          break;
        }
        case 'pc': {
          baseName = 'PC Tower';
          material = 'electronics';
          colorHex = '#242930';
          mass = 5.4;
          maxHp = MATERIAL_DAMAGE.electronics.maxHp * 1.25;
          halfExtent = 0.28;
          const mCase = cloneForHighlight(baseDarkMetal, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mVent = cloneForHighlight(basePlastic, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mLed = cloneForHighlight(baseLedRed, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, pcBodyGeo, mCase, 0, 0, 0);
          addPart(mesh, parts, pcVentGeo, mVent, 0, -0.06, 0.222, false);
          addPart(mesh, parts, pcLedGeo, mLed, 0.06, 0.16, 0.222, false);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.11, 0.23, 0.22)
            .setDensity(mass / (0.22 * 0.46 * 0.44))
            .setFriction(0.68)
            .setRestitution(0.08);
          break;
        }
        case 'table': {
          baseName = 'Wood Table';
          material = 'wood';
          colorHex = '#8d653e';
          mass = 7.2;
          maxHp = MATERIAL_DAMAGE.table.maxHp;
          halfExtent = 0.56;
          const mTop = cloneForHighlight(baseTableWood, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mLeg = cloneForHighlight(baseCrateMat, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, tblTopGeo, mTop, 0, 0.33, 0);
          addPart(mesh, parts, tblLegGeo, mLeg, -0.49, -0.03, -0.27);
          addPart(mesh, parts, tblLegGeo, mLeg, 0.49, -0.03, -0.27);
          addPart(mesh, parts, tblLegGeo, mLeg, -0.49, -0.03, 0.27);
          addPart(mesh, parts, tblLegGeo, mLeg, 0.49, -0.03, 0.27);
          addPart(mesh, parts, tblBraceGeo, mLeg, 0, -0.1, -0.27);
          addPart(mesh, parts, tblBraceGeo, mLeg, 0, -0.1, 0.27);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.56, 0.36, 0.34)
            .setDensity(mass / (1.12 * 0.72 * 0.68))
            .setFriction(0.75)
            .setRestitution(0.06);
          break;
        }
        case 'spraycan': {
          const sprayColor = spec.sprayColor ?? '#ef4444';
          baseName = 'Spray Can';
          material = 'plastic';
          colorHex = sprayColor;
          mass = 0.45;
          maxHp = MATERIAL_DAMAGE.spraycan.maxHp;
          halfExtent = 0.11;
          const mCan = trackHighlightMat(
            new THREE.MeshStandardMaterial({
              color: sprayColor,
              roughness: 0.3,
              metalness: 0.42,
            }),
            highlightMats,
            baseEmissive,
            baseColors,
            baseRoughness,
          );
          const mTop = cloneForHighlight(baseChrome, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, canBodyGeo, mCan, 0, -0.015, 0);
          addPart(mesh, parts, canDomeGeo, mTop, 0, 0.078, 0);
          addPart(mesh, parts, canNozzleGeo, mTop, 0, 0.098, 0, false);
          colliderDesc = RAPIER.ColliderDesc.cylinder(0.105, 0.038)
            .setDensity(mass / (Math.PI * 0.038 * 0.038 * 0.21))
            .setFriction(0.52)
            .setRestitution(0.24);
          break;
        }
        case 'knife': {
          baseName = 'Throwing Knife';
          material = 'metal';
          colorHex = '#b6beca';
          mass = 0.38;
          maxHp = 9999;
          halfExtent = 0.16;
          const mBlade = cloneForHighlight(baseChrome, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mGuard = cloneForHighlight(baseBrass, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mGrip = cloneForHighlight(basePlastic, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, knifeBladeGeo, mBlade, 0, 0, -0.08);
          addPart(mesh, parts, knifeGuardGeo, mGuard, 0, 0, 0.045);
          addPart(mesh, parts, knifeGripGeo, mGrip, 0, 0, 0.11);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.038, 0.016, 0.18)
            .setDensity(mass / (0.076 * 0.032 * 0.36))
            .setFriction(0.55)
            .setRestitution(0.18);
          break;
        }
        case 'bat': {
          baseName = 'Baseball Bat';
          material = 'wood';
          colorHex = '#c7a472';
          mass = 1.35;
          maxHp = 9999;
          halfExtent = 0.34;
          const mWood = cloneForHighlight(baseTableWood, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mTape = cloneForHighlight(baseRubber, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, batBarrelGeo, mWood, 0, 0, -0.14);
          addPart(mesh, parts, batGripGeo, mTape, 0, 0, 0.25);
          addPart(mesh, parts, batKnobGeo, mTape, 0, 0, 0.39);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.042, 0.042, 0.42)
            .setDensity(mass / (0.084 * 0.084 * 0.84))
            .setFriction(0.6)
            .setRestitution(0.16);
          break;
        }
        case 'hammer': {
          baseName = 'Sledgehammer';
          material = 'metal';
          colorHex = '#3a414a';
          mass = 3.8;
          maxHp = 9999;
          halfExtent = 0.36;
          const mWood = cloneForHighlight(baseTableWood, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mGrip = cloneForHighlight(baseRubber, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mHead = cloneForHighlight(baseDarkMetal, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mCap = cloneForHighlight(baseChrome, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, hammerShaftGeo, mWood, 0, 0, 0.02);
          addPart(mesh, parts, hammerGripGeo, mGrip, 0, 0, 0.28);
          addPart(mesh, parts, hammerHeadGeo, mHead, 0, 0, -0.34);
          addPart(mesh, parts, hammerCapGeo, mCap, -0.108, 0, -0.34);
          addPart(mesh, parts, hammerCapGeo, mCap, 0.108, 0, -0.34);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.12, 0.06, 0.41)
            .setDensity(mass / (0.24 * 0.12 * 0.82))
            .setFriction(0.68)
            .setRestitution(0.08);
          break;
        }
        case 'crowbar': {
          baseName = 'Steel Crowbar';
          material = 'metal';
          colorHex = '#b03428';
          mass = 1.9;
          maxHp = 9999;
          halfExtent = 0.34;
          const mRed = cloneForHighlight(baseRedSteel, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mTip = cloneForHighlight(baseChrome, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, crowShaftGeo, mRed, 0, 0, 0.02);
          addPart(mesh, parts, crowHookGeo, mTip, 0, 0.03, -0.36);
          addPart(mesh, parts, crowTipGeo, mTip, 0, 0.065, -0.32);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.04, 0.06, 0.4)
            .setDensity(mass / (0.08 * 0.12 * 0.8))
            .setFriction(0.62)
            .setRestitution(0.12);
          break;
        }
        case 'pipe': {
          baseName = 'Iron Pipe';
          material = 'metal';
          colorHex = '#525b66';
          mass = 3.2;
          maxHp = 9999;
          halfExtent = 0.36;
          const mPipe = cloneForHighlight(baseDarkMetal, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mFlange = cloneForHighlight(baseChrome, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mTape = cloneForHighlight(baseRubber, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, pipeShaftGeo, mPipe, 0, 0, 0);
          addPart(mesh, parts, pipeFlangeGeo, mFlange, 0, 0, -0.36);
          addPart(mesh, parts, pipeGripGeo, mTape, 0, 0, 0.28);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.052, 0.052, 0.42)
            .setDensity(mass / (0.104 * 0.104 * 0.84))
            .setFriction(0.64)
            .setRestitution(0.1);
          break;
        }
        case 'katana': {
          baseName = 'Golden Katana';
          material = 'metal';
          colorHex = '#eab308';
          mass = 1.15;
          maxHp = 9999;
          halfExtent = 0.42;
          const mBlade = cloneForHighlight(baseChrome, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mGold = cloneForHighlight(baseBrass, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mGrip = cloneForHighlight(baseRubber, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, katanaBladeGeo, mBlade, 0, 0, -0.14);
          addPart(mesh, parts, katanaGuardGeo, mGold, 0, 0, 0.24);
          addPart(mesh, parts, katanaHandleGeo, mGrip, 0, 0, 0.37);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.05, 0.045, 0.52)
            .setDensity(mass / (0.1 * 0.09 * 1.04))
            .setFriction(0.55)
            .setRestitution(0.14);
          break;
        }
        case 'plate': {
          baseName = 'Ceramic Plate';
          material = 'ceramic';
          colorHex = PLATE_COLORS[(spec.variant ?? 0) % PLATE_COLORS.length];
          mass = 0.42;
          maxHp = MATERIAL_DAMAGE.plate.maxHp;
          halfExtent = 0.14;
          const mPlate = trackHighlightMat(
            new THREE.MeshStandardMaterial({
              color: colorHex,
              roughness: 0.18,
              metalness: 0.04,
            }),
            highlightMats,
            baseEmissive,
            baseColors,
            baseRoughness,
          );
          addPart(mesh, parts, plateGeo, mPlate, 0, 0, 0);
          colliderDesc = RAPIER.ColliderDesc.cylinder(0.022, 0.135)
            .setDensity(mass / (Math.PI * 0.135 * 0.135 * 0.044))
            .setFriction(0.55)
            .setRestitution(0.16);
          break;
        }
        case 'chair': {
          baseName = 'Wood Chair';
          material = 'wood';
          colorHex = '#8d6a45';
          mass = 3.4;
          maxHp = MATERIAL_DAMAGE.chair.maxHp;
          halfExtent = 0.36;
          const mSeat = cloneForHighlight(baseTableWood, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mLeg = cloneForHighlight(baseCrateMat, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, chairSeatGeo, mSeat, 0, 0.01, 0);
          addPart(mesh, parts, chairLegGeo, mLeg, -0.17, -0.22, -0.17);
          addPart(mesh, parts, chairLegGeo, mLeg, 0.17, -0.22, -0.17);
          addPart(mesh, parts, chairLegGeo, mLeg, -0.17, -0.22, 0.17);
          addPart(mesh, parts, chairLegGeo, mLeg, 0.17, -0.22, 0.17);
          addPart(mesh, parts, chairPostGeo, mLeg, -0.17, 0.22, -0.18);
          addPart(mesh, parts, chairPostGeo, mLeg, 0.17, 0.22, -0.18);
          addPart(mesh, parts, chairSlatGeo, mSeat, 0, 0.36, -0.18);
          addPart(mesh, parts, chairSlatGeo, mSeat, 0, 0.2, -0.18);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.21, 0.44, 0.21)
            .setDensity(mass / (0.42 * 0.88 * 0.42))
            .setFriction(0.72)
            .setRestitution(0.08);
          break;
        }
        case 'keyboard': {
          baseName = 'Keyboard';
          material = 'electronics';
          colorHex = '#2a2e36';
          mass = 0.85;
          maxHp = MATERIAL_DAMAGE.keyboard.maxHp;
          halfExtent = 0.2;
          const mBase = cloneForHighlight(basePlastic, highlightMats, baseEmissive, baseColors, baseRoughness);
          const mKeys = cloneForHighlight(baseBeigePlastic, highlightMats, baseEmissive, baseColors, baseRoughness);
          addPart(mesh, parts, kbBaseGeo, mBase, 0, -0.004, 0);
          addPart(mesh, parts, kbKeysGeo, mKeys, 0, 0.011, 0.005, false);
          colliderDesc = RAPIER.ColliderDesc.cuboid(0.22, 0.018, 0.08)
            .setDensity(mass / (0.44 * 0.036 * 0.16))
            .setFriction(0.62)
            .setRestitution(0.14);
          break;
        }
      }

      const rotY = spec.rotY ?? 0;
      eulerHelper.set(0, rotY, 0);
      quatHelper.setFromEuler(eulerHelper);

      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(spec.pos[0], spec.pos[1], spec.pos[2])
        .setRotation({ x: quatHelper.x, y: quatHelper.y, z: quatHelper.z, w: quatHelper.w })
        .setLinearDamping(linearDamping)
        .setAngularDamping(angularDamping)
        .setCcdEnabled(true);

      const body = physics.world.createRigidBody(bodyDesc);
      colliderDesc
        .setCollisionGroups(COLLISION_GROUPS.prop)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
      const collider = physics.world.createCollider(colliderDesc, body);

      mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      mesh.quaternion.copy(quatHelper);
      this.group.add(mesh);

      const isUnlockable =
        spec.kind === 'crowbar' || spec.kind === 'pipe' || spec.kind === 'katana';
      const locked = isUnlockable && !this.unlockedWeapons.has(spec.kind as MeleeWeaponKind);
      if (locked) {
        mesh.visible = false;
        body.setEnabled(false);
      }
      markDetachableParts(spec.kind, parts);

      const prop: DynamicProp = {
        id: spec.id,
        baseName,
        name: baseName,
        kind: spec.kind,
        material,
        mass,
        hp: maxHp,
        maxHp,
        dentStage: 0,
        cracked: false,
        broken: false,
        locked,
        stuck: false,
        stuckTo: null,
        thrownAsKnife: false,
        sprayColor: spec.sprayColor,
        colorHex,
        screenMat,
        mesh,
        body,
        collider,
        halfExtent,
        spawnPos: spec.pos,
        spawnRot: [0, rotY, 0],
        highlightMats,
        baseEmissive,
        baseColors,
        baseRoughness,
        parts,
        prevVelX: 0,
        prevVelY: 0,
        prevVelZ: 0,
        graceTimer: DEBRIS_CONFIG.spawnGraceSeconds,
      };
      this.props.push(prop);
      this.byColliderHandle.set(collider.handle, prop);
    }
  }

  public setUnlockedWeapons(unlocked: MeleeWeaponKind[]): void {
    this.unlockedWeapons = new Set(unlocked);
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const p of this.props) {
      const isUnlockable = p.kind === 'crowbar' || p.kind === 'pipe' || p.kind === 'katana';
      if (!isUnlockable) continue;
      const shouldLock = !this.unlockedWeapons.has(p.kind as MeleeWeaponKind);
      if (p.locked && !shouldLock) {
        // Newly unlocked! Pop right into the room at its mat spawn point
        p.locked = false;
        p.broken = false;
        p.mesh.visible = true;
        e.set(p.spawnRot[0], p.spawnRot[1], p.spawnRot[2]);
        q.setFromEuler(e);
        p.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
        p.body.setEnabled(true);
        p.body.setGravityScale(1, true);
        p.body.setTranslation({ x: p.spawnPos[0], y: p.spawnPos[1], z: p.spawnPos[2] }, true);
        p.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
        p.body.setLinvel({ x: 0, y: 0.4, z: 0 }, true);
        p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        p.collider.setSensor(false);
        p.collider.setCollisionGroups(COLLISION_GROUPS.prop);
      } else if (!p.locked && shouldLock) {
        p.locked = true;
        p.mesh.visible = false;
        p.body.setEnabled(false);
      }
    }
    this.syncMeshes();
  }

  public getPropByColliderHandle(handle: number): DynamicProp | undefined {
    const prop = this.byColliderHandle.get(handle);
    return prop && !prop.broken && !prop.locked ? prop : undefined;
  }

  public unstickKnife(prop: DynamicProp): void {
    if (!prop.stuck) return;
    prop.stuck = false;
    prop.stuckTo = null;
    prop.thrownAsKnife = false;
    prop.name = prop.baseName;
    prop.collider.setSensor(false);
    prop.collider.setCollisionGroups(COLLISION_GROUPS.prop);
    prop.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    prop.body.wakeUp();
  }

  public capturePreStepVelocities(dt: number): void {
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.broken || p.stuck) continue;
      if (p.graceTimer > 0) {
        p.graceTimer = Math.max(0, p.graceTimer - dt);
      }
      const v = p.body.linvel();
      p.prevVelX = v.x;
      p.prevVelY = v.y;
      p.prevVelZ = v.z;
    }
  }

  public handleCollisionStart(
    handleA: number,
    handleB: number,
    heldPropId: string | null,
    destruction: DestructionManager,
    quality: GraphicsQuality,
    physics: PhysicsWorld,
    graffiti: GraffitiManager,
    ragdollManager: RagdollManager,
    playerCollider?: RAPIER.Collider,
    onPropBroken?: (propId: string) => void,
  ): void {
    const propA = this.getPropByColliderHandle(handleA);
    const propB = this.getPropByColliderHandle(handleB);
    if (!propA && !propB) return;

    // Throwing knife sticking check against soft targets, plywood, wood, workbench, or ragdolls!
    if (propA && propA.kind === 'knife' && propA.thrownAsKnife && !propA.stuck) {
      const speed = Math.hypot(propA.prevVelX, propA.prevVelY, propA.prevVelZ);
      const ragPart = ragdollManager.getPartByColliderHandle(handleB);
      const hitSoft =
        physics.isStaticSoftSurface(handleB) ||
        Boolean(ragPart) ||
        propB?.material === 'wood';
      if (hitSoft && speed >= 3.8) {
        if (ragPart) {
          this.stickKnife(propA, ragPart.mesh);
        } else if (propB?.material === 'wood') {
          this.stickKnife(propA, propB.mesh, propB.id);
        } else {
          this.stickKnife(propA);
        }
        return;
      }
      if (speed >= 2.5) {
        propA.thrownAsKnife = false;
      }
    }
    if (propB && propB.kind === 'knife' && propB.thrownAsKnife && !propB.stuck) {
      const speed = Math.hypot(propB.prevVelX, propB.prevVelY, propB.prevVelZ);
      const ragPart = ragdollManager.getPartByColliderHandle(handleA);
      const hitSoft =
        physics.isStaticSoftSurface(handleA) ||
        Boolean(ragPart) ||
        propA?.material === 'wood';
      if (hitSoft && speed >= 3.8) {
        if (ragPart) {
          this.stickKnife(propB, ragPart.mesh);
        } else if (propA?.material === 'wood') {
          this.stickKnife(propB, propA.mesh, propA.id);
        } else {
          this.stickKnife(propB);
        }
        return;
      }
      if (speed >= 2.5) {
        propB.thrownAsKnife = false;
      }
    }

    const vAx = propA ? propA.prevVelX : 0;
    const vAy = propA ? propA.prevVelY : 0;
    const vAz = propA ? propA.prevVelZ : 0;
    const vBx = propB ? propB.prevVelX : 0;
    const vBy = propB ? propB.prevVelY : 0;
    const vBz = propB ? propB.prevVelZ : 0;

    const relSpeed = Math.hypot(vAx - vBx, vAy - vBy, vAz - vBz);
    if (relSpeed < 2.0) return;

    if (propA && propA.graceTimer <= 0 && !propA.stuck) {
      const otherMass = propB ? propB.mass : 30;
      const isHeld = propA.id === heldPropId;
      this.applyImpactDamage(
        propA,
        relSpeed,
        otherMass,
        destruction,
        quality,
        physics,
        graffiti,
        ragdollManager,
        isHeld,
        playerCollider,
        onPropBroken,
      );
    }
    if (propB && propB.graceTimer <= 0 && !propB.stuck) {
      const otherMass = propA ? propA.mass : 30;
      const isHeld = propB.id === heldPropId;
      this.applyImpactDamage(
        propB,
        relSpeed,
        otherMass,
        destruction,
        quality,
        physics,
        graffiti,
        ragdollManager,
        isHeld,
        playerCollider,
        onPropBroken,
      );
    }
  }

  private stickKnife(
    knife: DynamicProp,
    targetMesh?: THREE.Object3D,
    parentPropId?: string,
  ): void {
    knife.stuck = true;
    knife.thrownAsKnife = false;
    knife.name = 'Throwing Knife (Stuck)';
    knife.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    knife.body.setAngvel({ x: 0, y: 0, z: 0 }, true);

    const t = knife.body.translation();
    const worldPos = new THREE.Vector3(t.x, t.y, t.z);
    const vLen = Math.hypot(knife.prevVelX, knife.prevVelY, knife.prevVelZ);
    const worldQuat = new THREE.Quaternion();
    if (vLen > 0.1) {
      const dir = new THREE.Vector3(
        knife.prevVelX / vLen,
        knife.prevVelY / vLen,
        knife.prevVelZ / vLen,
      );
      worldQuat.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
      knife.body.setRotation(
        { x: worldQuat.x, y: worldQuat.y, z: worldQuat.z, w: worldQuat.w },
        true,
      );
    } else {
      const r = knife.body.rotation();
      worldQuat.set(r.x, r.y, r.z, r.w);
    }

    if (targetMesh) {
      // Ride cleanly along with moving ragdoll limbs & wooden props using a kinematic sensor
      targetMesh.updateMatrixWorld(true);
      const localPos = targetMesh.worldToLocal(worldPos.clone());
      const invParentQuat = targetMesh.getWorldQuaternion(new THREE.Quaternion()).invert();
      const localQuat = invParentQuat.multiply(worldQuat);

      knife.stuckTo = { mesh: targetMesh, localPos, localQuat, parentPropId };
      knife.collider.setSensor(true);
      knife.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    } else {
      knife.stuckTo = null;
      knife.body.setBodyType(RAPIER.RigidBodyType.Fixed, true);
    }
    this.onEvent?.({ type: 'knifeStick' });
  }

  public applyMeleeStrike(
    target: DynamicProp,
    hitDir: { x: number; y: number; z: number },
    weaponKind: MeleeWeaponKind,
    destruction: DestructionManager,
    quality: GraphicsQuality,
    physics: PhysicsWorld,
    graffiti: GraffitiManager,
    ragdollManager: RagdollManager,
    playerCollider?: RAPIER.Collider,
    onPropBroken?: (propId: string) => void,
    hitPoint?: { x: number; y: number; z: number },
  ): void {
    if (target.broken) return;
    if (target.stuck) {
      this.unstickKnife(target);
    }

    const cfg = MELEE_CONFIG[weaponKind];
    target.graceTimer = 0;
    target.prevVelX = hitDir.x * cfg.damageSpeed;
    target.prevVelY = hitDir.y * cfg.damageSpeed;
    target.prevVelZ = hitDir.z * cfg.damageSpeed;

    target.body.wakeUp();
    target.body.applyImpulse(
      {
        x: hitDir.x * cfg.knockImpulse,
        y: Math.max(0.8, hitDir.y * cfg.knockImpulse + 1.8),
        z: hitDir.z * cfg.knockImpulse,
      },
      true,
    );

    this.applyImpactDamage(
      target,
      cfg.damageSpeed,
      cfg.massEstimate * 4.5,
      destruction,
      quality,
      physics,
      graffiti,
      ragdollManager,
      false,
      playerCollider,
      onPropBroken,
      hitPoint,
    );
  }

  private countRemainingDetachable(prop: DynamicProp): number {
    let count = 0;
    for (let i = 0; i < prop.parts.length; i++) {
      if (prop.parts[i].detachable && !prop.parts[i].detached) count++;
    }
    return count;
  }

  private detachPart(
    prop: DynamicProp,
    part: PartBaseTransform,
    destruction: DestructionManager,
    launchScale = 1.0,
  ): void {
    if (part.detached) return;
    part.detached = true;

    prop.mesh.updateMatrixWorld(true);
    part.mesh.getWorldPosition(_partWorldPos);
    part.mesh.getWorldQuaternion(_partWorldQuat);
    part.mesh.getWorldScale(_partWorldScale);
    part.mesh.visible = false;

    const pt = prop.body.translation();
    let dx = _partWorldPos.x - pt.x;
    let dy = _partWorldPos.y - pt.y + 0.14;
    let dz = _partWorldPos.z - pt.z;
    const dLen = Math.hypot(dx, dy, dz) || 1;
    dx /= dLen;
    dy /= dLen;
    dz /= dLen;

    const vel = {
      x: (prop.prevVelX * 0.42 + dx * 2.8 + (Math.random() - 0.5) * 1.4) * launchScale,
      y: Math.max(1.8, Math.abs(prop.prevVelY) * 0.3 + 2.4 + Math.random() * 1.6) * launchScale,
      z: (prop.prevVelZ * 0.42 + dz * 2.8 + (Math.random() - 0.5) * 1.4) * launchScale,
    };

    destruction.spawnDetachedPart(
      part.mesh.geometry,
      part.mesh.material as THREE.Material,
      _partWorldPos,
      _partWorldQuat,
      _partWorldScale,
      vel,
      prop.colorHex,
    );
  }

  private detachNearestPart(
    prop: DynamicProp,
    destruction: DestructionManager,
    hitPoint?: { x: number; y: number; z: number },
  ): boolean {
    prop.mesh.updateMatrixWorld(true);
    let chosen: PartBaseTransform | null = null;

    if (hitPoint) {
      let bestDistSq = Infinity;
      for (let i = 0; i < prop.parts.length; i++) {
        const part = prop.parts[i];
        if (!part.detachable || part.detached) continue;
        part.mesh.getWorldPosition(_partWorldPos);
        const dx = _partWorldPos.x - hitPoint.x;
        const dy = _partWorldPos.y - hitPoint.y;
        const dz = _partWorldPos.z - hitPoint.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          chosen = part;
        }
      }
    } else {
      // Estimate struck side from impact travel direction (e.g. chair hitting floor leg-first)
      const vx = prop.prevVelX;
      const vy = prop.prevVelY;
      const vz = prop.prevVelZ;
      const vLen = Math.hypot(vx, vy, vz);
      let bestDot = -Infinity;
      const candidates: PartBaseTransform[] = [];
      for (let i = 0; i < prop.parts.length; i++) {
        const part = prop.parts[i];
        if (!part.detachable || part.detached) continue;
        candidates.push(part);
        if (vLen > 0.25) {
          part.mesh.getWorldPosition(_partWorldPos);
          const pt = prop.body.translation();
          const dot =
            ((_partWorldPos.x - pt.x) * vx +
              (_partWorldPos.y - pt.y) * vy +
              (_partWorldPos.z - pt.z) * vz) /
            vLen;
          if (dot > bestDot) {
            bestDot = dot;
            chosen = part;
          }
        }
      }
      if (!chosen && candidates.length > 0) {
        chosen = candidates[Math.floor(Math.random() * candidates.length)];
      }
    }

    if (!chosen) return false;

    this.detachPart(prop, chosen, destruction, 1.0);

    // Subtle wobble/tilt on the core so missing a leg/part immediately reads as battered
    const core = prop.parts[0];
    if (core && !core.detached) {
      core.mesh.rotation.x += (Math.random() - 0.5) * 0.08;
      core.mesh.rotation.z += (Math.random() - 0.5) * 0.08;
    }

    this.onEvent?.({ type: 'partSnap', material: prop.material });
    return true;
  }

  private chipBrittleCore(prop: DynamicProp): void {
    const core = prop.parts[0];
    if (!core || core.detached) return;
    const hpRatio = Math.max(0.25, prop.hp / Math.max(1, prop.maxHp));
    const wear = 1 - hpRatio;
    core.mesh.scale.set(
      core.scale.x * (1 - wear * 0.14),
      core.scale.y * (1 - wear * 0.08),
      core.scale.z * (1 - wear * 0.1),
    );
    core.mesh.rotation.z = core.rot.z + (Math.random() - 0.5) * 0.16;
  }

  private applyImpactDamage(
    prop: DynamicProp,
    relSpeed: number,
    otherMass: number,
    destruction: DestructionManager,
    quality: GraphicsQuality,
    physics: PhysicsWorld,
    graffiti: GraffitiManager,
    ragdollManager: RagdollManager,
    isHeld: boolean,
    playerCollider?: RAPIER.Collider,
    onPropBroken?: (propId: string) => void,
    hitPoint?: { x: number; y: number; z: number },
  ): void {
    if (prop.broken) return;

    const heldMargin = isHeld ? 0.85 : 0;
    const effectiveSpeed = relSpeed - heldMargin;
    const weightBoost = THREE.MathUtils.clamp(
      Math.sqrt((otherMass + 0.5) / (prop.mass + 0.8)),
      0.7,
      1.9,
    );

    if (prop.kind === 'spraycan') {
      const cfg = MATERIAL_DAMAGE.spraycan;
      if (effectiveSpeed < cfg.minImpactSpeed) {
        if (effectiveSpeed >= 2.2) this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
        return;
      }
      prop.hp -= (effectiveSpeed - cfg.minImpactSpeed * 0.5) * cfg.damageScale * weightBoost;
      if (prop.hp <= 0) {
        if (effectiveSpeed < 13.5 && this.countRemainingDetachable(prop) > 0) {
          this.detachNearestPart(prop, destruction, hitPoint);
          prop.hp = Math.max(prop.maxHp * 0.28, 10);
          this.markCracked(prop, 'Dented');
          return;
        }
        this.breakProp(prop, destruction, quality, physics, graffiti, ragdollManager, playerCollider, onPropBroken);
      } else {
        if (this.countRemainingDetachable(prop) > 0) {
          this.detachNearestPart(prop, destruction, hitPoint);
        }
        if (!prop.cracked && prop.hp < prop.maxHp * cfg.crackThreshold) {
          this.markCracked(prop, 'Dented');
          const bodyPart = prop.parts[0];
          if (bodyPart) {
            bodyPart.mesh.scale.set(0.88, 0.96, 1.1);
            bodyPart.mesh.rotation.z = 0.1;
          }
        }
        this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
      }
      return;
    }

    if (prop.material === 'glass') {
      const cfg = MATERIAL_DAMAGE.glass;
      if (effectiveSpeed < cfg.minImpactSpeed) {
        if (effectiveSpeed >= 2.2) this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
        return;
      }
      prop.hp -= (effectiveSpeed - cfg.minImpactSpeed * 0.5) * cfg.damageScale * weightBoost;
      if (prop.hp <= 0) {
        // Gentle bumps pop the cap/label off first before shattering the glass
        if (effectiveSpeed < 11.5 && this.countRemainingDetachable(prop) > 0) {
          this.detachNearestPart(prop, destruction, hitPoint);
          prop.hp = Math.max(prop.maxHp * 0.25, 6);
          this.markCracked(prop, 'Cracked');
          return;
        }
        this.breakProp(prop, destruction, quality, physics, graffiti, ragdollManager, playerCollider, onPropBroken);
      } else {
        if (this.countRemainingDetachable(prop) > 0) {
          this.detachNearestPart(prop, destruction, hitPoint);
        }
        if (!prop.cracked && prop.hp < prop.maxHp * cfg.crackThreshold) {
          this.markCracked(prop, 'Cracked');
        }
        this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
      }
      return;
    }

    if (prop.material === 'ceramic') {
      const cfg = prop.kind === 'plate' ? MATERIAL_DAMAGE.plate : MATERIAL_DAMAGE.ceramic;
      if (effectiveSpeed < cfg.minImpactSpeed) {
        if (effectiveSpeed >= 2.2) this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
        return;
      }
      prop.hp -= (effectiveSpeed - cfg.minImpactSpeed * 0.55) * cfg.damageScale * weightBoost;
      if (prop.hp <= 0) {
        this.breakProp(prop, destruction, quality, physics, graffiti, ragdollManager, playerCollider, onPropBroken);
      } else {
        this.chipBrittleCore(prop);
        const t = prop.body.translation();
        destruction.spawnParticles(hitPoint ?? t, prop.colorHex, 6, 3.0, 0.38);
        if (!prop.cracked && prop.hp < prop.maxHp * cfg.crackThreshold) {
          this.markCracked(prop, 'Cracked');
        }
        this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
      }
      return;
    }

    if (prop.material === 'electronics') {
      const cfg = prop.kind === 'keyboard' ? MATERIAL_DAMAGE.keyboard : MATERIAL_DAMAGE.electronics;
      if (effectiveSpeed < cfg.minImpactSpeed) {
        if (effectiveSpeed >= 2.2) this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
        return;
      }
      prop.hp -= (effectiveSpeed - cfg.minImpactSpeed * 0.5) * cfg.damageScale * weightBoost;
      if (prop.screenMat && prop.hp < prop.maxHp * 0.85) {
        prop.screenMat.map = this.crtCrackedTex;
        prop.screenMat.emissiveMap = this.crtCrackedTex;
        prop.screenMat.emissiveIntensity = 0.25;
        prop.screenMat.needsUpdate = true;
      }
      if (prop.hp <= 0) {
        if (this.countRemainingDetachable(prop) > 0) {
          this.detachNearestPart(prop, destruction, hitPoint);
          prop.hp = Math.max(prop.maxHp * 0.24, 10);
          this.markCracked(prop, 'Damaged');
          return;
        }
        this.breakProp(prop, destruction, quality, physics, graffiti, ragdollManager, playerCollider, onPropBroken);
      } else {
        if (this.detachNearestPart(prop, destruction, hitPoint)) {
          if (!prop.cracked) this.markCracked(prop, 'Damaged');
          return;
        }
        if (!prop.cracked && prop.hp < prop.maxHp * cfg.crackThreshold) {
          this.markCracked(prop, 'Cracked');
        }
        this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
      }
      return;
    }

    if (prop.material === 'wood') {
      const cfg =
        prop.kind === 'table'
          ? MATERIAL_DAMAGE.table
          : prop.kind === 'chair'
            ? MATERIAL_DAMAGE.chair
            : MATERIAL_DAMAGE.wood;
      if (effectiveSpeed < cfg.minImpactSpeed) {
        if (effectiveSpeed >= 2.2) this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
        return;
      }
      prop.hp -= (effectiveSpeed - cfg.minImpactSpeed * 0.55) * cfg.damageScale * weightBoost;
      if (prop.hp <= 0) {
        // Shed struck legs / braces / slats / bands first before the remaining frame splits apart!
        if (this.countRemainingDetachable(prop) > 0) {
          this.detachNearestPart(prop, destruction, hitPoint);
          prop.hp = Math.max(prop.maxHp * 0.22, 12);
          if (!prop.cracked) this.markCracked(prop, 'Broken');
          return;
        }
        this.breakProp(prop, destruction, quality, physics, graffiti, ragdollManager, playerCollider, onPropBroken);
      } else {
        const snapped = this.detachNearestPart(prop, destruction, hitPoint);
        const t = prop.body.translation();
        destruction.spawnWoodSplinters(
          hitPoint ?? t,
          { x: prop.prevVelX, y: prop.prevVelY, z: prop.prevVelZ },
          quality === 'low' ? 1 : 2,
        );
        if (!prop.cracked && (snapped || prop.hp < prop.maxHp * cfg.crackThreshold)) {
          this.markCracked(prop, snapped ? 'Damaged' : 'Splintered');
        }
        if (!snapped) {
          this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
        }
      }
      return;
    }

    if (prop.material === 'concrete') {
      const cfg = MATERIAL_DAMAGE.concrete;
      if (effectiveSpeed < cfg.minImpactSpeed) {
        if (effectiveSpeed >= 2.2) this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
        return;
      }
      prop.hp -= (effectiveSpeed - cfg.minImpactSpeed * 0.5) * cfg.damageScale * weightBoost;
      if (prop.hp <= 0) {
        this.breakProp(prop, destruction, quality, physics, graffiti, ragdollManager, playerCollider, onPropBroken);
      } else {
        this.chipBrittleCore(prop);
        const t = prop.body.translation();
        destruction.spawnConcreteChips(
          hitPoint ?? t,
          { x: prop.prevVelX, y: prop.prevVelY, z: prop.prevVelZ },
          cfg.chipCount[quality],
        );
        if (!prop.cracked && prop.hp < prop.maxHp * cfg.crackThreshold) {
          this.markCracked(prop, 'Chipped');
        }
        this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
      }
      return;
    }

    if (prop.material === 'metal' && prop.kind === 'toolbox') {
      const cfg = MATERIAL_DAMAGE.metal;
      if (effectiveSpeed >= cfg.minImpactSpeed && prop.dentStage < cfg.maxDentStage) {
        const impulse = effectiveSpeed * Math.min(otherMass, prop.mass * 2.2) * 0.35;
        const stagesGained = Math.max(
          1,
          Math.min(2, Math.floor(impulse / cfg.dentImpulsePerStage) + (effectiveSpeed > 9.5 ? 1 : 0)),
        );
        const nextStage = Math.min(cfg.maxDentStage, prop.dentStage + stagesGained);
        if (nextStage > prop.dentStage) {
          prop.dentStage = nextStage;
          this.applyMetalDent(prop);
          if (nextStage >= 2 && this.countRemainingDetachable(prop) > 0) {
            this.detachNearestPart(prop, destruction, hitPoint);
          }
          return;
        }
      }
    }

    if (effectiveSpeed >= 2.2) {
      this.onEvent?.({ type: 'impact', material: prop.material, speed: effectiveSpeed });
    }
  }

  private markCracked(prop: DynamicProp, label: string): void {
    prop.cracked = true;
    prop.name = `${prop.baseName} (${label})`;
    for (let i = 0; i < prop.highlightMats.length; i++) {
      const mat = prop.highlightMats[i];
      if (mat === prop.screenMat) continue;
      const baseColor = new THREE.Color(prop.baseColors[i]);
      if (prop.material === 'glass') {
        baseColor.lerp(new THREE.Color('#eef4f8'), 0.35);
        mat.roughness = Math.min(1, prop.baseRoughness[i] + 0.32);
      } else {
        baseColor.multiplyScalar(0.72);
        mat.roughness = Math.min(1, prop.baseRoughness[i] + 0.22);
      }
      mat.color.copy(baseColor);
    }
  }

  private applyMetalDent(prop: DynamicProp): void {
    const s = prop.dentStage;
    prop.name = `${prop.baseName} (Dent ${s}/${MATERIAL_DAMAGE.metal.maxDentStage})`;

    const [base, lid, latchL, latchR, postL, postR, handle] = prop.parts;
    if (base) {
      base.mesh.scale.set(1 - s * 0.04, 1 - s * 0.055, 1 + s * 0.035);
      base.mesh.rotation.z = (s % 2 === 0 ? 1 : -1) * s * 0.035;
    }
    if (lid) {
      lid.mesh.position.y = lid.pos.y - s * 0.012;
      lid.mesh.rotation.z = -s * 0.075;
      lid.mesh.rotation.x = s * 0.04;
      lid.mesh.scale.set(1 - s * 0.03, 1, 1 + s * 0.02);
    }
    if (latchL && !latchL.detached) {
      latchL.mesh.rotation.z = s * 0.14;
      latchL.mesh.position.y = latchL.pos.y - s * 0.008;
    }
    if (latchR && !latchR.detached) {
      latchR.mesh.rotation.z = -s * 0.18;
      latchR.mesh.position.y = latchR.pos.y - s * 0.012;
    }
    if (postL && postR && handle && !handle.detached) {
      const tilt = s * 0.06;
      postL.mesh.rotation.z = tilt;
      postR.mesh.rotation.z = -tilt;
      handle.mesh.position.y = handle.pos.y - s * 0.012;
      handle.mesh.rotation.z = -s * 0.065;
    }

    for (let i = 0; i < prop.highlightMats.length; i++) {
      const mat = prop.highlightMats[i];
      const baseColor = new THREE.Color(prop.baseColors[i]);
      baseColor.multiplyScalar(1 - s * 0.09);
      mat.color.copy(baseColor);
      mat.roughness = Math.min(0.88, prop.baseRoughness[i] + s * 0.1);
    }
    this.onEvent?.({ type: 'dent' });
  }

  private breakProp(
    prop: DynamicProp,
    destruction: DestructionManager,
    quality: GraphicsQuality,
    physics: PhysicsWorld,
    graffiti: GraffitiManager,
    ragdollManager: RagdollManager,
    playerCollider?: RAPIER.Collider,
    onPropBroken?: (propId: string) => void,
  ): void {
    prop.broken = true;
    const t = prop.body.translation();
    const vel = { x: prop.prevVelX, y: prop.prevVelY, z: prop.prevVelZ };

    // Release any throwing knives stuck inside this prop before hiding it
    for (const p of this.props) {
      if (p.stuckTo?.parentPropId === prop.id) {
        this.unstickKnife(p);
      }
    }

    // Launch any still-attached sub-parts as real tumbling physics pieces so nothing vanishes
    for (let i = 0; i < prop.parts.length; i++) {
      const part = prop.parts[i];
      if (part.detachable && !part.detached) {
        this.detachPart(prop, part, destruction, 1.15);
      }
    }

    // Remove any decals attached to this prop so they don't eat the decal budget
    graffiti.removeDecalsForParent(prop.mesh);

    prop.mesh.visible = false;
    prop.body.setEnabled(false);

    if (prop.kind === 'spraycan') {
      const color = prop.sprayColor ?? prop.colorHex;
      destruction.spawnSprayCanBurst(t, vel, color, MATERIAL_DAMAGE.spraycan.shardCount[quality]);
      this.detonateSprayCan(prop, t, physics, graffiti, ragdollManager, quality, playerCollider);
    } else if (prop.material === 'glass') {
      destruction.spawnGlassShatter(t, vel, prop.colorHex, MATERIAL_DAMAGE.glass.shardCount[quality]);
    } else if (prop.material === 'ceramic') {
      const cfg = prop.kind === 'plate' ? MATERIAL_DAMAGE.plate : MATERIAL_DAMAGE.ceramic;
      destruction.spawnCeramicBreak(t, vel, prop.colorHex, cfg.chunkCount[quality]);
    } else if (prop.material === 'electronics') {
      const cfg = prop.kind === 'keyboard' ? MATERIAL_DAMAGE.keyboard : MATERIAL_DAMAGE.electronics;
      destruction.spawnElectronicsBreak(
        t,
        vel,
        cfg.shardCount[quality],
        cfg.pcbCount[quality],
      );
    } else if (prop.kind === 'table') {
      destruction.spawnTableBreak(
        t,
        vel,
        MATERIAL_DAMAGE.table.plankCount[quality],
        MATERIAL_DAMAGE.table.splinterCount[quality],
      );
    } else if (prop.kind === 'chair') {
      destruction.spawnWoodBreak(
        t,
        vel,
        MATERIAL_DAMAGE.chair.plankCount[quality],
        MATERIAL_DAMAGE.chair.splinterCount[quality],
      );
    } else if (prop.material === 'wood') {
      destruction.spawnWoodBreak(
        t,
        vel,
        MATERIAL_DAMAGE.wood.plankCount[quality],
        MATERIAL_DAMAGE.wood.splinterCount[quality],
      );
    } else if (prop.material === 'concrete') {
      destruction.spawnConcreteBreak(t, vel, MATERIAL_DAMAGE.concrete.chunkCount[quality]);
    }

    this.onEvent?.({
      type: 'break',
      kind: prop.kind,
      material: prop.material,
      isSprayCan: prop.kind === 'spraycan',
    });

    onPropBroken?.(prop.id);
  }

  private detonateSprayCan(
    can: DynamicProp,
    origin: { x: number; y: number; z: number },
    physics: PhysicsWorld,
    graffiti: GraffitiManager,
    ragdollManager: RagdollManager,
    quality: GraphicsQuality,
    playerCollider?: RAPIER.Collider,
  ): void {
    const cfg = MATERIAL_DAMAGE.spraycan;
    const color = can.sprayColor ?? can.colorHex;
    const rayCount = cfg.splatRays[quality];

    const castSplat = (dx: number, dy: number, dz: number, maxDist: number, scale: number) => {
      const len = Math.hypot(dx, dy, dz) || 1;
      const hit = physics.castRayAndNormal(
        origin,
        { x: dx / len, y: dy / len, z: dz / len },
        maxDist,
        playerCollider,
        can.collider,
      );
      if (!hit) return;
      const ragPart = ragdollManager.getPartByColliderHandle(hit.colliderHandle);
      if (ragPart) {
        const partScale = ragPart.halfExtent < 0.2 ? 0.52 : 0.72;
        graffiti.spray(hit.point, hit.normal, color, ragPart.mesh, partScale);
        return;
      }
      const hitProp = this.getPropByColliderHandle(hit.colliderHandle);
      if (hitProp) {
        const propScale = Math.min(1.1, Math.max(0.42, hitProp.halfExtent * 2.0));
        graffiti.spray(hit.point, hit.normal, color, hitProp.mesh, propScale);
        return;
      }
      graffiti.spray(hit.point, hit.normal, color, null, scale);
    };

    // Guaranteed heavy splatter pool directly beneath the burst
    castSplat(0, -1, 0, cfg.blastRadius, 1.75);

    // Radial paint explosion coating nearby walls, floors, tables, props, and ragdolls
    for (let i = 0; i < rayCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const y = -0.85 + Math.random() * 1.65;
      const rXZ = Math.sqrt(Math.max(0.05, 1 - y * y));
      const scale = 1.05 + Math.random() * 0.7;
      castSplat(Math.cos(theta) * rXZ, y, Math.sin(theta) * rXZ, cfg.blastRadius, scale);
    }

    // Small radial blast impulse nudging nearby props & ragdoll limbs
    const pushBody = (body: RAPIER.RigidBody, mass: number) => {
      const pos = body.translation();
      const dx = pos.x - origin.x;
      const dy = pos.y - origin.y + 0.18;
      const dz = pos.z - origin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.05 || dist > cfg.blastRadius) return;
      const falloff = 1 - dist / cfg.blastRadius;
      const impulse = (cfg.blastImpulse * falloff) / Math.max(0.7, Math.sqrt(mass));
      body.wakeUp();
      body.applyImpulse(
        {
          x: (dx / dist) * impulse,
          y: Math.max(0.15, dy / dist) * impulse,
          z: (dz / dist) * impulse,
        },
        true,
      );
    };

    for (const p of this.props) {
      if (p.broken || p.stuck || p.id === can.id) continue;
      pushBody(p.body, p.mass);
    }
    for (const part of ragdollManager.parts) {
      pushBody(part.body, 1.8);
    }
  }

  public setPropHighlight(prop: DynamicProp | null, active: boolean): void {
    if (!prop || prop.broken) return;
    for (let i = 0; i < prop.highlightMats.length; i++) {
      const mat = prop.highlightMats[i];
      if (active) {
        mat.emissive.setHex(0x6e4716);
        mat.emissiveIntensity = 0.85;
      } else {
        mat.emissive.setHex(prop.baseEmissive[i]);
        mat.emissiveIntensity = 1.0;
      }
    }
  }

  public pushAwayFromPlayer(
    px: number,
    footY: number,
    pz: number,
    height: number,
    radius: number,
    dt: number,
    excludePropId?: string | null,
  ): void {
    const pushRadius = radius + 0.14;
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.broken || p.locked || p.stuck || p.id === excludePropId) continue;
      const t = p.body.translation();
      const vHalf = Math.min(0.55, p.halfExtent);
      if (t.y - vHalf > footY + height || t.y + vHalf < footY - 0.08) continue;

      const dx = t.x - px;
      const dz = t.z - pz;
      const minDist = pushRadius + Math.min(0.32, p.halfExtent * 0.55);
      const distSq = dx * dx + dz * dz;
      if (distSq >= minDist * minDist || distSq < 0.0001) continue;

      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      const massScale = 1 / Math.max(1.0, Math.sqrt(p.mass));
      const pushSpeed = Math.min(4.2, overlap * 16 * massScale);
      const lv = p.body.linvel();
      const currentOut = lv.x * nx + lv.z * nz;
      if (currentOut < pushSpeed) {
        p.body.wakeUp();
        const add = (pushSpeed - currentOut) * Math.min(1, dt * 18);
        p.body.setLinvel({ x: lv.x + nx * add, y: lv.y, z: lv.z + nz * add }, true);
      }
    }
  }

  public syncMeshes(): void {
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.broken || p.locked) continue;
      if (p.stuck && p.stuckTo) {
        p.stuckTo.mesh.updateMatrixWorld(true);
        _syncWorldPos.copy(p.stuckTo.localPos).applyMatrix4(p.stuckTo.mesh.matrixWorld);
        p.stuckTo.mesh.getWorldQuaternion(_syncWorldQuat).multiply(p.stuckTo.localQuat);
        p.mesh.position.copy(_syncWorldPos);
        p.mesh.quaternion.copy(_syncWorldQuat);
        p.body.setTranslation({ x: _syncWorldPos.x, y: _syncWorldPos.y, z: _syncWorldPos.z }, true);
        p.body.setRotation(
          { x: _syncWorldQuat.x, y: _syncWorldQuat.y, z: _syncWorldQuat.z, w: _syncWorldQuat.w },
          true,
        );
        continue;
      }
      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  public resetAll(): void {
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const p of this.props) {
      const isUnlockable = p.kind === 'crowbar' || p.kind === 'pipe' || p.kind === 'katana';
      const locked = isUnlockable && !this.unlockedWeapons.has(p.kind as MeleeWeaponKind);
      p.broken = false;
      p.locked = locked;
      p.cracked = false;
      p.stuck = false;
      p.stuckTo = null;
      p.thrownAsKnife = false;
      p.dentStage = 0;
      p.hp = p.maxHp;
      p.name = p.baseName;
      p.graceTimer = DEBRIS_CONFIG.spawnGraceSeconds;
      p.prevVelX = 0;
      p.prevVelY = 0;
      p.prevVelZ = 0;

      p.mesh.visible = !locked;
      for (const part of p.parts) {
        part.detached = false;
        part.mesh.visible = true;
        part.mesh.position.copy(part.pos);
        part.mesh.rotation.copy(part.rot);
        part.mesh.scale.copy(part.scale);
      }
      for (let i = 0; i < p.highlightMats.length; i++) {
        p.highlightMats[i].color.setHex(p.baseColors[i]);
        p.highlightMats[i].roughness = p.baseRoughness[i];
      }
      if (p.screenMat) {
        p.screenMat.map = this.crtStaticTex;
        p.screenMat.emissiveMap = this.crtStaticTex;
        p.screenMat.emissiveIntensity = p.kind === 'tv' ? 0.72 : 0.6;
        p.screenMat.needsUpdate = true;
      }

      e.set(p.spawnRot[0], p.spawnRot[1], p.spawnRot[2]);
      q.setFromEuler(e);
      p.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      p.body.setEnabled(!locked);
      p.body.setGravityScale(1, true);
      p.body.setTranslation({ x: p.spawnPos[0], y: p.spawnPos[1], z: p.spawnPos[2] }, true);
      p.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
      p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      p.collider.setSensor(false);
      p.collider.setCollisionGroups(COLLISION_GROUPS.prop);
      this.setPropHighlight(p, false);
    }
    this.syncMeshes();
  }

  public dispose(): void {
    for (const p of this.props) {
      for (const m of p.highlightMats) {
        m.dispose();
      }
    }
    for (const g of this.sharedGeometries) {
      g.dispose();
    }
    for (const m of this.sharedMaterials) {
      m.dispose();
    }
  }
}
