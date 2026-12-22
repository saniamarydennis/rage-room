import type { MeleeWeaponKind, PropKind, RoomId } from './types';

export interface WeaponShopItem {
  id: MeleeWeaponKind;
  name: string;
  price: number;
  summary: string;
  powerLabel: string;
  speedLabel: string;
}

export interface RoomThemeItem {
  id: RoomId;
  name: string;
  price: number;
  summary: string;
  backgroundHex: string;
  fogHex: string;
  fillSkyHex: string;
  fillGroundHex: string;
  fillIntensity: number;
  keyColorHex: string;
  keyIntensity: number;
  rimColorHex: string;
  rimIntensity: number;
  workbenchColorHex: string;
  workbenchIntensity: number;
  wallTintHex: string;
  floorTintHex: string;
  plywoodTintHex: string;
  tubeEmissiveHex: string;
  warmEmissiveHex: string;
  exitEmissiveHex: string;
  accentSwatch: string;
}

export const WEAPON_CATALOG: WeaponShopItem[] = [
  {
    id: 'bat',
    name: 'Baseball Bat',
    price: 0,
    summary: 'Balanced wood slugger for crisp horizontal cracks.',
    powerLabel: 'Medium',
    speedLabel: 'Fast',
  },
  {
    id: 'hammer',
    name: 'Sledgehammer',
    price: 0,
    summary: 'Heavy overhead smasher that shatters tables and concrete.',
    powerLabel: 'Heavy',
    speedLabel: 'Slow',
  },
  {
    id: 'crowbar',
    name: 'Steel Crowbar',
    price: 200,
    summary: 'Snappy hooked pry-bar built for rapid combo chaining.',
    powerLabel: 'High',
    speedLabel: 'Very Fast',
  },
  {
    id: 'pipe',
    name: 'Iron Pipe',
    price: 350,
    summary: 'Flanged industrial pipe with huge knockback and crush force.',
    powerLabel: 'Massive',
    speedLabel: 'Medium',
  },
  {
    id: 'katana',
    name: 'Golden Katana',
    price: 600,
    summary: 'Long-reach precision blade with lightning-fast swings.',
    powerLabel: 'Extreme',
    speedLabel: 'Ultra Fast',
  },
];

export const ROOM_CATALOG: RoomThemeItem[] = [
  {
    id: 'bay-01',
    name: 'Bay 01 · Garage',
    price: 0,
    summary: 'Gritty concrete smash bay with warm shop lamps.',
    backgroundHex: '#131418',
    fogHex: '#131418',
    fillSkyHex: '#9fb2cc',
    fillGroundHex: '#4a3a2f',
    fillIntensity: 0.8,
    keyColorHex: '#ffecd0',
    keyIntensity: 2.05,
    rimColorHex: '#c47462',
    rimIntensity: 0.65,
    workbenchColorHex: '#ffcf8b',
    workbenchIntensity: 6.5,
    wallTintHex: '#ffffff',
    floorTintHex: '#ffffff',
    plywoodTintHex: '#ffffff',
    tubeEmissiveHex: '#fff4dc',
    warmEmissiveHex: '#ffcf86',
    exitEmissiveHex: '#58e28c',
    accentSwatch: '#f59e0b',
  },
  {
    id: 'neon-arcade',
    name: 'After-Hours Arcade',
    price: 300,
    summary: 'Moody midnight bay lit in cool cyan and warm magenta.',
    backgroundHex: '#0d1020',
    fogHex: '#0d1020',
    fillSkyHex: '#5eead4',
    fillGroundHex: '#3b1d54',
    fillIntensity: 0.92,
    keyColorHex: '#c4b5fd',
    keyIntensity: 1.75,
    rimColorHex: '#ec4899',
    rimIntensity: 1.15,
    workbenchColorHex: '#22d3ee',
    workbenchIntensity: 7.5,
    wallTintHex: '#9399c9',
    floorTintHex: '#7d85ab',
    plywoodTintHex: '#b48fd4',
    tubeEmissiveHex: '#a5f3fc',
    warmEmissiveHex: '#f472b6',
    exitEmissiveHex: '#2dd4bf',
    accentSwatch: '#ec4899',
  },
  {
    id: 'break-lab',
    name: 'Hazard Lab',
    price: 550,
    summary: 'Clinical containment bay bathed in slate green and amber glow.',
    backgroundHex: '#0e1612',
    fogHex: '#0e1612',
    fillSkyHex: '#a7f3d0',
    fillGroundHex: '#26382b',
    fillIntensity: 0.9,
    keyColorHex: '#dcfce7',
    keyIntensity: 2.15,
    rimColorHex: '#facc15',
    rimIntensity: 0.95,
    workbenchColorHex: '#84cc16',
    workbenchIntensity: 7.0,
    wallTintHex: '#c2d6c8',
    floorTintHex: '#9fb8a8',
    plywoodTintHex: '#b8bfa0',
    tubeEmissiveHex: '#d9f99d',
    warmEmissiveHex: '#fde047',
    exitEmissiveHex: '#4ade80',
    accentSwatch: '#84cc16',
  },
];

export function getRoomTheme(roomId: RoomId): RoomThemeItem {
  return ROOM_CATALOG.find((r) => r.id === roomId) ?? ROOM_CATALOG[0];
}

const SAVE_KEY = 'wreck_house_save_v1';
const COMBO_WINDOW_SECONDS = 4.5;

interface SavedState {
  bestScore: number;
  money: number;
  unlockedWeapons: MeleeWeaponKind[];
  unlockedRooms: RoomId[];
  activeRoom: RoomId;
}

const REWARD_TABLE: Partial<Record<PropKind, { score: number; money: number; label: string }>> = {
  plate: { score: 90, money: 15, label: 'Plate Shatter' },
  bottle: { score: 100, money: 16, label: 'Bottle Smash' },
  vase: { score: 140, money: 22, label: 'Vase Break' },
  keyboard: { score: 150, money: 24, label: 'Keyboard Wreck' },
  crate: { score: 170, money: 26, label: 'Crate Splinter' },
  chair: { score: 190, money: 30, label: 'Chair Smash' },
  monitor: { score: 220, money: 36, label: 'Monitor Crush' },
  cinderblock: { score: 240, money: 38, label: 'Block Bust' },
  pc: { score: 260, money: 42, label: 'PC Tower Wreck' },
  table: { score: 260, money: 42, label: 'Table Slam' },
  tv: { score: 300, money: 48, label: 'TV Implode' },
  spraycan: { score: 350, money: 55, label: 'Paint Blast' },
};

const VALID_WEAPONS = new Set<MeleeWeaponKind>(['bat', 'hammer', 'crowbar', 'pipe', 'katana']);
const VALID_ROOMS = new Set<RoomId>(['bay-01', 'neon-arcade', 'break-lab']);

export class ProgressionManager {
  public score = 0;
  public bestScore = 0;
  public money = 0;
  public combo = 0;
  public comboTimer = 0;
  public lastRewardText: string | null = null;
  public lastRewardSeq = 0;
  public unlockedWeapons: MeleeWeaponKind[] = ['bat', 'hammer'];
  public unlockedRooms: RoomId[] = ['bay-01'];
  public activeRoom: RoomId = 'bay-01';

  private rewardToastTimer = 0;

  constructor() {
    this.load();
  }

  public get comboMultiplier(): number {
    return 1 + Math.min(4, Math.floor(this.combo / 3)) * 0.5;
  }

  public get comboProgress(): number {
    if (this.combo <= 0) return 0;
    return Math.max(0, Math.min(1, this.comboTimer / COMBO_WINDOW_SECONDS));
  }

  public update(dt: number): boolean {
    let changed = false;
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
        changed = true;
      }
    }
    if (this.rewardToastTimer > 0) {
      this.rewardToastTimer -= dt;
      if (this.rewardToastTimer <= 0) {
        this.lastRewardText = null;
        changed = true;
      }
    }
    return changed;
  }

  private award(baseScore: number, baseMoney: number, label: string): void {
    this.combo += 1;
    this.comboTimer = COMBO_WINDOW_SECONDS;
    const mult = this.comboMultiplier;
    const pts = Math.round(baseScore * mult);
    const cash = Math.round(baseMoney * mult);
    this.score += pts;
    this.money += cash;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    const multText = mult > 1 ? ` · x${mult.toFixed(1)}` : '';
    this.lastRewardText = `+$${cash} · ${label}${multText}`;
    this.lastRewardSeq += 1;
    this.rewardToastTimer = 1.9;
    this.save();
  }

  public recordBreak(kind: PropKind): void {
    const entry = REWARD_TABLE[kind] ?? { score: 120, money: 20, label: 'Smash' };
    this.award(entry.score, entry.money, entry.label);
  }

  public recordDent(): void {
    this.award(75, 12, 'Toolbox Dent');
  }

  public recordPartSnap(): void {
    this.award(55, 9, 'Part Snap');
  }

  public recordKnifeStick(): void {
    this.award(90, 14, 'Knife Stick');
  }

  public recordDummyHit(): void {
    this.award(60, 10, 'Dummy Strike');
  }

  public hasWeapon(id: MeleeWeaponKind): boolean {
    return this.unlockedWeapons.includes(id);
  }

  public hasRoom(id: RoomId): boolean {
    return this.unlockedRooms.includes(id);
  }

  public buyWeapon(id: MeleeWeaponKind): boolean {
    if (this.hasWeapon(id)) return false;
    const item = WEAPON_CATALOG.find((w) => w.id === id);
    if (!item || this.money < item.price) return false;
    this.money -= item.price;
    this.unlockedWeapons = [...this.unlockedWeapons, id];
    this.lastRewardText = `Unlocked ${item.name}`;
    this.lastRewardSeq += 1;
    this.rewardToastTimer = 2.2;
    this.save();
    return true;
  }

  public buyOrSelectRoom(id: RoomId): boolean {
    const item = ROOM_CATALOG.find((r) => r.id === id);
    if (!item) return false;
    if (!this.hasRoom(id)) {
      if (this.money < item.price) return false;
      this.money -= item.price;
      this.unlockedRooms = [...this.unlockedRooms, id];
      this.lastRewardText = `Unlocked ${item.name}`;
      this.lastRewardSeq += 1;
      this.rewardToastTimer = 2.2;
    }
    this.activeRoom = id;
    this.save();
    return true;
  }

  public resetSession(): void {
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.lastRewardText = null;
    this.rewardToastTimer = 0;
  }

  public resetAllProgress(): void {
    this.score = 0;
    this.bestScore = 0;
    this.money = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.lastRewardText = null;
    this.rewardToastTimer = 0;
    this.unlockedWeapons = ['bat', 'hammer'];
    this.unlockedRooms = ['bay-01'];
    this.activeRoom = 'bay-01';
    this.save();
  }

  private load(): void {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SavedState>;
      if (typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)) {
        this.bestScore = Math.max(0, Math.floor(parsed.bestScore));
      }
      if (typeof parsed.money === 'number' && Number.isFinite(parsed.money)) {
        this.money = Math.max(0, Math.floor(parsed.money));
      }
      if (Array.isArray(parsed.unlockedWeapons)) {
        const cleaned = parsed.unlockedWeapons.filter((w): w is MeleeWeaponKind =>
          VALID_WEAPONS.has(w as MeleeWeaponKind),
        );
        this.unlockedWeapons = Array.from(new Set<MeleeWeaponKind>(['bat', 'hammer', ...cleaned]));
      }
      if (Array.isArray(parsed.unlockedRooms)) {
        const cleaned = parsed.unlockedRooms.filter((r): r is RoomId =>
          VALID_ROOMS.has(r as RoomId),
        );
        this.unlockedRooms = Array.from(new Set<RoomId>(['bay-01', ...cleaned]));
      }
      if (
        typeof parsed.activeRoom === 'string' &&
        VALID_ROOMS.has(parsed.activeRoom as RoomId) &&
        this.unlockedRooms.includes(parsed.activeRoom as RoomId)
      ) {
        this.activeRoom = parsed.activeRoom as RoomId;
      }
    } catch {
      // localStorage unavailable in restricted browser contexts
    }
  }

  private save(): void {
    try {
      const data: SavedState = {
        bestScore: this.bestScore,
        money: this.money,
        unlockedWeapons: this.unlockedWeapons,
        unlockedRooms: this.unlockedRooms,
        activeRoom: this.activeRoom,
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota or privacy restrictions
    }
  }
}
