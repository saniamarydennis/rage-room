import type { GraphicsQuality } from './types';

export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  quality: GraphicsQuality;
  volume: number; // 0..1
  muted: boolean;
  sensitivity: number; // 0.5..2.0
  invertY: boolean;
  shakeEnabled: boolean;
  touchControls: TouchControlsMode;
}

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  volume: 0.8,
  muted: false,
  sensitivity: 1.0,
  invertY: false,
  shakeEnabled: true,
  touchControls: 'auto',
};

const SETTINGS_KEY = 'wreck_house_settings_v1';

export function loadSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      quality: parsed.quality === 'low' || parsed.quality === 'high' ? parsed.quality : DEFAULT_SETTINGS.quality,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      sensitivity:
        typeof parsed.sensitivity === 'number' && Number.isFinite(parsed.sensitivity)
          ? Math.max(0.5, Math.min(2.0, parsed.sensitivity))
          : DEFAULT_SETTINGS.sensitivity,
      invertY: typeof parsed.invertY === 'boolean' ? parsed.invertY : DEFAULT_SETTINGS.invertY,
      shakeEnabled:
        typeof parsed.shakeEnabled === 'boolean' ? parsed.shakeEnabled : DEFAULT_SETTINGS.shakeEnabled,
      touchControls:
        parsed.touchControls === 'auto' || parsed.touchControls === 'on' || parsed.touchControls === 'off'
          ? parsed.touchControls
          : DEFAULT_SETTINGS.touchControls,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // localStorage unavailable in restricted contexts
  }
}

export function detectTouchDevice(): boolean {
  try {
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    );
  } catch {
    return false;
  }
}
