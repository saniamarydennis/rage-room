export type GraphicsQuality = 'high' | 'low';

export type EngineMode = 'loading' | 'menu' | 'playing' | 'paused' | 'error';

export type LookMode = 'pointer-lock' | 'drag';

export type MeleeWeaponKind = 'bat' | 'hammer' | 'crowbar' | 'pipe' | 'katana';

export type RoomId = 'bay-01' | 'neon-arcade' | 'break-lab';

export type PropKind =
  | 'crate'
  | 'toolbox'
  | 'bottle'
  | 'vase'
  | 'cinderblock'
  | 'ball'
  | 'tv'
  | 'monitor'
  | 'pc'
  | 'table'
  | 'spraycan'
  | 'knife'
  | 'bat'
  | 'hammer'
  | 'crowbar'
  | 'pipe'
  | 'katana'
  | 'plate'
  | 'chair'
  | 'keyboard';

export type PropMaterial =
  | 'glass'
  | 'ceramic'
  | 'wood'
  | 'metal'
  | 'concrete'
  | 'rubber'
  | 'electronics'
  | 'plastic';

export interface StaticBoxSpec {
  id: string;
  label: string;
  center: [number, number, number];
  size: [number, number, number];
  surface?: 'hard' | 'soft';
}

export interface HudSnapshot {
  mode: EngineMode;
  quality: GraphicsQuality;
  lookMode: LookMode;
  fps: number;
  minFps: number;
  frameMs: number;
  isGrounded: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  playerPosition: [number, number, number];
  targetedPropName: string | null;
  heldPropName: string | null;
  throwCharge: number;
  isChargingThrow: boolean;
  debrisCount: number;
  muted: boolean;
  score: number;
  bestScore: number;
  money: number;
  combo: number;
  comboProgress: number;
  comboMultiplier: number;
  lastRewardText: string | null;
  lastRewardSeq: number;
  unlockedWeapons: MeleeWeaponKind[];
  unlockedRooms: RoomId[];
  activeRoom: RoomId;
  errorMessage: string | null;
  contextLost: boolean;
}

export interface RoomBuildResult {
  group: import('three').Group;
  colliders: StaticBoxSpec[];
  applyQuality: (quality: GraphicsQuality) => void;
  applyRoomTheme: (roomId: RoomId) => void;
  dispose: () => void;
}
