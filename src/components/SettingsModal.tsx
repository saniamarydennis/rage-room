import { RotateCcw, X } from 'lucide-react';
import type { GameSettings, TouchControlsMode } from '../game/settings';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onChange,
  onResetDefaults,
  onClose,
}: SettingsModalProps) {
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 12, 16, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div
        className="flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-lg border border-white/14 text-zinc-100"
        style={{ backgroundColor: 'rgba(20, 22, 26, 0.96)' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm">
          {/* Graphics Quality */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Graphics Quality</div>
              <div className="text-xs text-zinc-400">Low boosts FPS on Chromebooks</div>
            </div>
            <div className="flex items-center gap-0.5 rounded bg-black/45 p-0.5">
              <button
                type="button"
                onClick={() => onChange({ quality: 'low' })}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  settings.quality === 'low'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Low
              </button>
              <button
                type="button"
                onClick={() => onChange({ quality: 'high' })}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  settings.quality === 'high'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                High
              </button>
            </div>
          </div>

          {/* Master Volume */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="setting-volume" className="font-medium text-white">
                Master Volume
              </label>
              <span className="font-mono-num text-xs text-zinc-300">
                {settings.muted ? 'Muted' : `${Math.round(settings.volume * 100)}%`}
              </span>
            </div>
            <input
              id="setting-volume"
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.volume * 100)}
              onChange={(e) => {
                const nextVol = Number(e.target.value) / 100;
                onChange({ volume: nextVol, muted: nextVol <= 0.005 });
              }}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Look Sensitivity */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="setting-sens" className="font-medium text-white">
                Look Sensitivity
              </label>
              <span className="font-mono-num text-xs text-zinc-300">
                {settings.sensitivity.toFixed(1)}×
              </span>
            </div>
            <input
              id="setting-sens"
              type="range"
              min={5}
              max={20}
              value={Math.round(settings.sensitivity * 10)}
              onChange={(e) => onChange({ sensitivity: Number(e.target.value) / 10 })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Toggles */}
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-white">Invert Vertical Look</div>
              <div className="text-xs text-zinc-400">Reverse up/down camera aim</div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ invertY: !settings.invertY })}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                settings.invertY
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-white/10 text-zinc-300 hover:bg-white/15'
              }`}
            >
              {settings.invertY ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-white">Screen Shake</div>
              <div className="text-xs text-zinc-400">Camera punch on smashes &amp; blasts</div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ shakeEnabled: !settings.shakeEnabled })}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                settings.shakeEnabled
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-white/10 text-zinc-300 hover:bg-white/15'
              }`}
            >
              {settings.shakeEnabled ? 'On' : 'Off'}
            </button>
          </div>

          {/* Touch Controls */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium text-white">Touch Controls</div>
              <div className="text-xs text-zinc-400">On-screen pad for tablets &amp; phones</div>
            </div>
            <div className="flex items-center gap-0.5 rounded bg-black/45 p-0.5">
              {(['auto', 'on', 'off'] as TouchControlsMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChange({ touchControls: mode })}
                  className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    settings.touchControls === mode
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-5 py-3">
          <button
            type="button"
            onClick={onResetDefaults}
            className="flex items-center gap-1.5 text-xs text-zinc-400 transition-colors hover:text-zinc-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-amber-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
