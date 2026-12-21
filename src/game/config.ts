import type { GraphicsQuality } from './types';

export const ROOM_CONFIG = {
  width: 10,
  depth: 11,
  height: 4.2,
  wallThickness: 0.3,
  spawnPosition: [0, 0, 3.2] as [number, number, number],
  spawnYaw: 0, // facing -Z toward workbench and smash zone
  spawnPitch: -0.05,
} as const;

export const PLAYER_CONFIG = {
  radius: 0.34,
  standHeight: 1.76,
  crouchHeight: 1.12,
  eyeOffsetFromTop: 0.14,
  walkSpeed: 4.2,
  sprintSpeed: 6.4,
  crouchSpeed: 2.3,
  groundAcceleration: 18,
  airAcceleration: 5.5,
  friction: 14,
  gravity: 22,
  jumpVelocity: 7.4,
  mouseSensitivity: 0.0022,
  dragSensitivity: 0.0045,
  maxPitch: Math.PI * 0.47,
  autostepHeight: 0.28,
  autostepMinWidth: 0.22,
  snapToGroundDist: 0.24,
  headBobFrequency: 9.2,
  headBobAmplitude: 0.032,
  crouchDampLambda: 14,
  fovBase: 72,
  fovSprint: 77,
} as const;

export const PHYSICS_CONFIG = {
  fixedTimestep: 1 / 60,
  maxSubSteps: 2,
  maxFrameDelta: 0.05,
  gravity: { x: 0, y: -22, z: 0 },
  // Placeholder budget used by Stages 3-5 for Chromebook safety
  maxDebrisCount: {
    low: 35,
    high: 90,
  },
} as const;

// Rapier interactionGroups helper: upper 16 bits = membership, lower 16 bits = filter
const makeInteractionGroup = (membership: number, filter: number): number =>
  ((membership & 0xffff) << 16) | (filter & 0xffff);

const GROUP_ROOM = 0x0001;
const GROUP_PLAYER = 0x0002;
const GROUP_PROP = 0x0004;
const GROUP_HELD = 0x0008;
const GROUP_DEBRIS = 0x0010;

export const COLLISION_GROUPS = {
  room: makeInteractionGroup(GROUP_ROOM, 0xffff),
  // Player collides only with solid static room/furniture so loose props, chairs & ragdolls never wedge or stall you
  player: makeInteractionGroup(GROUP_PLAYER, GROUP_ROOM),
  prop: makeInteractionGroup(GROUP_PROP, GROUP_ROOM | GROUP_PROP | GROUP_HELD),
  heldProp: makeInteractionGroup(GROUP_HELD, GROUP_ROOM | GROUP_PROP),
  // Debris collides only with room surfaces so Chromebook CPU stays fast even with many shards
  debris: makeInteractionGroup(GROUP_DEBRIS, GROUP_ROOM),
} as const;

export const DEBRIS_CONFIG = {
  maxLifetimeSeconds: {
    low: 20,
    high: 34,
  },
  fadeOutSeconds: 0.65,
  spawnGraceSeconds: 0.25,
} as const;

export const MATERIAL_DAMAGE = {
  glass: {
    maxHp: 22,
    minImpactSpeed: 2.2,
    damageScale: 10.5,
    crackThreshold: 0.55,
    shardCount: { low: 7, high: 12 },
  },
  ceramic: {
    maxHp: 46,
    minImpactSpeed: 2.9,
    damageScale: 11.0,
    crackThreshold: 0.65,
    chunkCount: { low: 6, high: 9 },
  },
  wood: {
    maxHp: 85,
    minImpactSpeed: 3.6,
    damageScale: 10.5,
    crackThreshold: 0.65,
    plankCount: { low: 5, high: 7 },
    splinterCount: { low: 2, high: 4 },
  },
  metal: {
    maxDentStage: 4,
    minImpactSpeed: 4.5,
    dentImpulsePerStage: 6.2,
  },
  concrete: {
    maxHp: 115,
    minImpactSpeed: 4.4,
    damageScale: 10.5,
    crackThreshold: 0.65,
    chunkCount: { low: 5, high: 8 },
    chipCount: { low: 1, high: 2 },
  },
  electronics: {
    maxHp: 42,
    minImpactSpeed: 2.5,
    damageScale: 11.5,
    crackThreshold: 0.6,
    shardCount: { low: 5, high: 8 },
    pcbCount: { low: 3, high: 5 },
  },
  table: {
    maxHp: 78,
    minImpactSpeed: 3.4,
    damageScale: 11.0,
    crackThreshold: 0.62,
    plankCount: { low: 5, high: 8 },
    splinterCount: { low: 2, high: 4 },
  },
  spraycan: {
    maxHp: 34,
    minImpactSpeed: 3.8,
    damageScale: 10.5,
    crackThreshold: 0.65,
    shardCount: { low: 6, high: 10 },
    splatRays: { low: 14, high: 26 },
    blastRadius: 3.2,
    blastImpulse: 10.5,
  },
  plate: {
    maxHp: 14,
    minImpactSpeed: 1.9,
    damageScale: 12.0,
    crackThreshold: 0.6,
    chunkCount: { low: 5, high: 8 },
  },
  chair: {
    maxHp: 56,
    minImpactSpeed: 3.2,
    damageScale: 11.0,
    crackThreshold: 0.62,
    plankCount: { low: 4, high: 6 },
    splinterCount: { low: 2, high: 4 },
  },
  keyboard: {
    maxHp: 24,
    minImpactSpeed: 2.3,
    damageScale: 11.5,
    crackThreshold: 0.6,
    shardCount: { low: 3, high: 5 },
    pcbCount: { low: 3, high: 5 },
  },
} as const;

export const GRAFFITI_CONFIG = {
  maxDecals: {
    low: 80,
    high: 190,
  },
  sprayRange: 3.4,
  sprayInterval: 0.045,
} as const;

export const KNIFE_CONFIG = {
  stickMinSpeed: 3.8,
  spinSpeed: 18.0,
  penetrationDepth: 0.09,
} as const;

export const MELEE_CONFIG = {
  bat: {
    swingDuration: 0.34,
    hitTime: 0.14,
    range: 2.35,
    damageSpeed: 10.5,
    knockImpulse: 9.0,
    ragdollImpulse: 12.5,
    massEstimate: 1.35,
  },
  hammer: {
    swingDuration: 0.52,
    hitTime: 0.24,
    range: 2.45,
    damageSpeed: 15.0,
    knockImpulse: 14.5,
    ragdollImpulse: 18.5,
    massEstimate: 3.8,
  },
  crowbar: {
    swingDuration: 0.29,
    hitTime: 0.12,
    range: 2.4,
    damageSpeed: 12.6,
    knockImpulse: 11.0,
    ragdollImpulse: 14.5,
    massEstimate: 1.9,
  },
  pipe: {
    swingDuration: 0.42,
    hitTime: 0.19,
    range: 2.52,
    damageSpeed: 16.5,
    knockImpulse: 15.5,
    ragdollImpulse: 20.0,
    massEstimate: 3.2,
  },
  katana: {
    swingDuration: 0.23,
    hitTime: 0.09,
    range: 2.75,
    damageSpeed: 19.0,
    knockImpulse: 10.5,
    ragdollImpulse: 16.0,
    massEstimate: 1.15,
  },
} as const;

export const INTERACTION_CONFIG = {
  reachDistance: 3.6,
  defaultHoldDistance: 1.45,
  minHoldDistance: 1.05,
  maxHoldDistance: 2.25,
  holdDropDistance: 3.3,
  holdSpringStrength: 15,
  holdMaxSpeed: 12.0,
  holdAngularDamp: 12,
  chargeDuration: 0.85,
  minThrowImpulse: 4.5,
  maxThrowSpeed: 18.5,
  throwUpwardLift: 0.16,
  aimArcSegments: 18,
  aimArcStepTime: 0.045,
} as const;

export interface QualityPreset {
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  enablePracticalLights: boolean;
  enableAnisotropy: boolean;
  fogNear: number;
  fogFar: number;
}

export const QUALITY_PRESETS: Record<GraphicsQuality, QualityPreset> = {
  low: {
    maxPixelRatio: 0.8,
    shadowsEnabled: false,
    shadowMapSize: 512,
    enablePracticalLights: false,
    enableAnisotropy: false,
    fogNear: 7,
    fogFar: 22,
  },
  high: {
    maxPixelRatio: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    enablePracticalLights: true,
    enableAnisotropy: true,
    fogNear: 9,
    fogFar: 28,
  },
};
