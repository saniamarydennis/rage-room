import { Coffee, RotateCcw, Settings, ShoppingBag, Volume2, VolumeX } from 'lucide-react';
import { PHYSICS_CONFIG } from '../game/config';
import type { GraphicsQuality, HudSnapshot } from '../game/types';
import type { LegalTab } from './LegalModal';

interface GameHudProps {
  hud: HudSnapshot;
  onEnter: () => void;
  onResume: () => void;
  onPause: () => void;
  onReset: () => void;
  onResetProps: () => void;
  onQualityChange: (quality: GraphicsQuality) => void;
  onToggleMute: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onOpenLegal: (tab: LegalTab) => void;
}

const MELEE_NAMES = new Set([
  'Baseball Bat',
  'Sledgehammer',
  'Steel Crowbar',
  'Iron Pipe',
  'Golden Katana',
]);

export function GameHud({
  hud,
  onEnter,
  onResume,
  onPause,
  onReset,
  onResetProps,
  onQualityChange,
  onToggleMute,
  onOpenShop,
  onOpenSettings,
  onOpenLegal,
}: GameHudProps) {
  const fpsColor =
    hud.fps >= 50 ? 'text-emerald-400' : hud.fps >= 30 ? 'text-amber-400' : 'text-rose-400';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top Bar: FPS readout + Graphics quality switch (zero backdrop-blur for smooth WebGL) */}
      <div className="relative z-20 flex items-start justify-between p-4">
        <div
          className="pointer-events-auto flex items-center gap-3 rounded-md border border-white/12 px-3 py-2 text-xs text-zinc-200"
          style={{ backgroundColor: 'rgba(18, 20, 24, 0.84)' }}
        >
          <div className="flex items-baseline gap-1.5 font-mono-num">
            <span className={`text-sm font-semibold ${fpsColor}`}>{hud.fps}</span>
            <span className="text-[11px] text-zinc-400">FPS</span>
          </div>

          <span className="text-zinc-600" aria-hidden="true">
            /
          </span>

          <span className="font-mono-num text-[11px] text-zinc-300">{hud.frameMs.toFixed(1)} ms</span>

          {hud.debrisCount > 0 && (
            <>
              <span className="text-zinc-600" aria-hidden="true">
                /
              </span>
              <span className="font-mono-num text-[11px] text-zinc-300">
                {hud.debrisCount}/{PHYSICS_CONFIG.maxDebrisCount[hud.quality]} pcs
              </span>
            </>
          )}

          <span className="text-zinc-600" aria-hidden="true">
            /
          </span>

          <div
            className="flex items-center gap-0.5 rounded bg-black/40 p-0.5"
            role="group"
            aria-label="Graphics quality"
            title="Toggle graphics quality (G)"
          >
            <button
              type="button"
              onClick={() => onQualityChange('low')}
              className={`whitespace-nowrap shrink-0 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                hud.quality === 'low'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Low
            </button>
            <button
              type="button"
              onClick={() => onQualityChange('high')}
              className={`whitespace-nowrap shrink-0 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                hud.quality === 'high'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              High
            </button>
          </div>

          <span className="text-zinc-600" aria-hidden="true">
            /
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
            title={hud.muted ? 'Unmute sound (M)' : 'Mute sound (M)'}
            className="flex items-center justify-center rounded p-1 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            {hud.muted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            title="Settings"
            className="flex items-center justify-center rounded p-1 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>

        {hud.mode === 'playing' && (
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <div
                className="relative flex items-center gap-3 overflow-hidden rounded-md border border-white/12 px-3 py-2 text-xs text-zinc-200"
                style={{ backgroundColor: 'rgba(18, 20, 24, 0.84)' }}
              >
                <div className="flex items-baseline gap-1 font-mono-num">
                  <span className="text-[11px] text-zinc-400">PTS</span>
                  <span className="text-sm font-semibold text-white">
                    {hud.score.toLocaleString()}
                  </span>
                </div>
                <span className="text-zinc-600" aria-hidden="true">
                  /
                </span>
                <span className="font-mono-num text-sm font-semibold text-emerald-300">
                  ${hud.money}
                </span>
                {hud.combo > 1 && (
                  <>
                    <span className="text-zinc-600" aria-hidden="true">
                      /
                    </span>
                    <span className="font-mono-num text-xs font-semibold text-amber-400">
                      {hud.combo}x{hud.comboMultiplier > 1 ? ` (${hud.comboMultiplier.toFixed(1)}×)` : ''}
                    </span>
                  </>
                )}
                {hud.combo > 0 && (
                  <div
                    className="absolute bottom-0 left-0 h-0.5 bg-amber-400"
                    style={{ width: `${Math.round(hud.comboProgress * 100)}%` }}
                  />
                )}
              </div>

              <button
                type="button"
                onClick={onOpenShop}
                title="Shop & Rooms (B)"
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-amber-300 transition-colors hover:bg-white/10 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 20, 24, 0.84)' }}
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Shop
              </button>
              <button
                type="button"
                onClick={onReset}
                title="Reset position (R)"
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 20, 24, 0.84)' }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={onPause}
                title="Pause (Backspace)"
                className="whitespace-nowrap shrink-0 rounded-md border border-white/12 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
                style={{ backgroundColor: 'rgba(18, 20, 24, 0.84)' }}
              >
                Pause
              </button>
            </div>

            {hud.lastRewardText && (
              <span
                key={hud.lastRewardSeq}
                className="rounded px-2.5 py-1 font-mono-num text-xs font-medium text-emerald-300"
                style={{ backgroundColor: 'rgba(18, 20, 24, 0.82)' }}
              >
                {hud.lastRewardText}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Subtle center crosshair with contextual pickup/charge indicator only */}
      {hud.mode === 'playing' && !hud.contextLost && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            <div
              className={`rounded-full transition-transform duration-100 ${
                hud.isChargingThrow
                  ? 'h-2.5 w-2.5 scale-110 bg-amber-400 shadow-[0_0_0_1.5px_rgba(0,0,0,0.75)]'
                  : hud.targetedPropName
                    ? 'h-2.5 w-2.5 bg-amber-300/95 shadow-[0_0_0_1.5px_rgba(0,0,0,0.7)]'
                    : hud.heldPropName
                      ? 'h-2 w-2 border border-white/85 bg-transparent shadow-[0_0_0_1px_rgba(0,0,0,0.55)]'
                      : 'h-1.5 w-1.5 bg-white/85 shadow-[0_0_0_1.5px_rgba(0,0,0,0.65)]'
              }`}
            />

            {hud.isChargingThrow && (
              <div
                className="absolute top-5 h-1.5 w-28 overflow-hidden rounded-sm border border-white/20"
                style={{ backgroundColor: 'rgba(18, 20, 24, 0.86)' }}
              >
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.throwCharge * 100)}%` }}
                />
              </div>
            )}

            {!hud.isChargingThrow && hud.targetedPropName && (
              <span
                className="absolute top-5 whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium text-amber-200"
                style={{ backgroundColor: 'rgba(18, 20, 24, 0.78)' }}
              >
                {hud.targetedPropName} · E
              </span>
            )}

            {!hud.isChargingThrow && !hud.targetedPropName && hud.heldPropName && (
              <span
                className="absolute top-5 whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-medium text-zinc-200"
                style={{ backgroundColor: 'rgba(18, 20, 24, 0.72)' }}
              >
                {hud.heldPropName.startsWith('Spray Can')
                  ? `${hud.heldPropName} · Hold Click`
                  : MELEE_NAMES.has(hud.heldPropName)
                    ? `${hud.heldPropName} · Click Swing · F Throw`
                    : hud.heldPropName.startsWith('Throwing Knife')
                      ? 'Throwing Knife · Hold Click / F'
                      : hud.heldPropName}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Loading overlay */}
      {hud.mode === 'loading' && (
        <div
          className="pointer-events-auto fixed inset-0 flex flex-col items-center justify-center gap-3 text-zinc-100"
          style={{ backgroundColor: 'rgba(20, 22, 26, 0.96)' }}
        >
          <h1 className="font-display text-4xl font-bold tracking-wide text-white">Wreck House</h1>
          <p className="text-sm text-zinc-400">Initializing room and physics...</p>
        </div>
      )}

      {/* Error overlay */}
      {hud.mode === 'error' && (
        <div
          className="pointer-events-auto fixed inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center"
          style={{ backgroundColor: 'rgba(20, 22, 26, 0.96)' }}
        >
          <h1 className="font-display text-4xl font-bold tracking-wide text-white">Wreck House</h1>
          <p className="max-w-md text-sm text-rose-300">
            {hud.errorMessage ?? 'Unable to start the 3D scene in this browser.'}
          </p>
        </div>
      )}

      {/* WebGL context lost notice */}
      {hud.contextLost && (
        <div
          className="pointer-events-auto fixed inset-0 flex flex-col items-center justify-center gap-2 text-center"
          style={{ backgroundColor: 'rgba(20, 22, 26, 0.9)' }}
        >
          <h2 className="font-display text-2xl font-bold text-white">Graphics Context Lost</h2>
          <p className="text-sm text-zinc-300">Waiting for WebGL to recover...</p>
        </div>
      )}

      {/* Start / Paused Overlay */}
      {(hud.mode === 'menu' || hud.mode === 'paused') && !hud.contextLost && (
        <div
          className="pointer-events-auto fixed inset-0 flex flex-col items-center justify-center px-6 text-center"
          style={{ backgroundColor: 'rgba(14, 16, 20, 0.56)' }}
        >
          <div
            className="flex w-full max-w-md flex-col items-center gap-5 rounded-lg border border-white/12 px-8 py-8"
            style={{ backgroundColor: 'rgba(20, 22, 26, 0.92)' }}
          >
            <div className="flex flex-col items-center gap-1.5">
              <p className="text-xs font-medium tracking-wider text-amber-400">
                3D Physics Rage Room
              </p>
              <h1 className="font-display text-5xl font-bold tracking-tight text-white">
                Wreck House
              </h1>
              <p className="max-w-xs text-sm text-zinc-300">
                {hud.mode === 'menu'
                  ? 'Grab, throw, spray paint, swing weapons, stick knives, chain combos, and unlock new gear and rooms.'
                  : 'Paused. Click resume to return to the room.'}
              </p>
              {(hud.bestScore > 0 || hud.money > 0) && (
                <p className="font-mono-num text-xs text-zinc-400">
                  Best: <span className="text-zinc-200">{hud.bestScore.toLocaleString()}</span>
                  <span className="mx-2 text-zinc-600">·</span>
                  Cash: <span className="text-emerald-300">${hud.money}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={hud.mode === 'menu' ? onEnter : onResume}
                className="whitespace-nowrap shrink-0 rounded-md bg-amber-500 px-6 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer"
              >
                {hud.mode === 'menu' ? 'Enter Room' : 'Resume'}
              </button>

              <button
                type="button"
                onClick={onOpenShop}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-amber-400/40 px-4 py-2.5 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-500/10 cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                Shop
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>

              {hud.mode === 'paused' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProps();
                      onResume();
                    }}
                    className="whitespace-nowrap shrink-0 rounded-md border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
                  >
                    Reset Props
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReset();
                      onResume();
                    }}
                    className="whitespace-nowrap shrink-0 rounded-md border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
                  >
                    Reset Spawn
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t border-white/10 pt-4 text-xs text-zinc-400">
              <span>WASD Move</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>Mouse Look</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>E / Click Grab</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>Click Swing (Melee)</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>Hold Click Spray (Can)</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>Hold Click / F Throw</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>Right-Click Drop</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>Scroll Distance</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>B Shop</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>T Reset Props</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>Backspace Pause</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>G Graphics</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span>M Mute</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 pt-1">
              <a
                href="https://buymeacoffee.com/sancodev"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#FFDD00]/45 bg-[#FFDD00]/12 px-3.5 py-1.5 text-xs font-semibold text-[#FFDD00] transition-colors hover:bg-[#FFDD00] hover:text-zinc-950 cursor-pointer"
              >
                <Coffee className="h-3.5 w-3.5" />
                Buy Me a Coffee
              </a>
            </div>

            <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-500">
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="underline-offset-2 transition-colors hover:text-zinc-300 hover:underline cursor-pointer"
              >
                Privacy Policy
              </button>
              <span className="text-zinc-700" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="underline-offset-2 transition-colors hover:text-zinc-300 hover:underline cursor-pointer"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
