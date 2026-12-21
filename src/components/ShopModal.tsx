import { useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { ROOM_CATALOG, WEAPON_CATALOG } from '../game/progression';
import type { HudSnapshot, MeleeWeaponKind, RoomId } from '../game/types';

interface ShopModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onBuyWeapon: (id: MeleeWeaponKind) => void;
  onSelectRoom: (id: RoomId) => void;
  onResetProgress: () => void;
}

export function ShopModal({
  hud,
  onClose,
  onBuyWeapon,
  onSelectRoom,
  onResetProgress,
}: ShopModalProps) {
  const [tab, setTab] = useState<'weapons' | 'rooms'>('weapons');
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 12, 16, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Shop and Rooms"
    >
      <div
        className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-white/14 text-zinc-100"
        style={{ backgroundColor: 'rgba(20, 22, 26, 0.96)' }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white">
              Shop &amp; Rooms
            </h2>
            <span className="font-mono-num rounded bg-emerald-500/15 px-2.5 py-0.5 text-sm font-semibold text-emerald-300">
              ${hud.money}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shop"
            className="rounded p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-2.5">
          <div className="flex items-center gap-1 rounded bg-black/40 p-0.5">
            <button
              type="button"
              onClick={() => setTab('weapons')}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'weapons'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Weapons ({hud.unlockedWeapons.length}/{WEAPON_CATALOG.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('rooms')}
              className={`rounded px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'rooms'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-300 hover:text-white'
              }`}
            >
              Rooms ({hud.unlockedRooms.length}/{ROOM_CATALOG.length})
            </button>
          </div>

          <span className="font-mono-num text-xs text-zinc-400">
            Best: <span className="text-zinc-200">{hud.bestScore.toLocaleString()}</span>
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tab === 'weapons' ? (
            <div className="flex flex-col gap-2.5">
              {WEAPON_CATALOG.map((item) => {
                const owned = hud.unlockedWeapons.includes(item.id);
                const canAfford = hud.money >= item.price;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 rounded-md border border-white/10 px-4 py-3"
                    style={{ backgroundColor: 'rgba(14, 16, 20, 0.72)' }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">{item.name}</span>
                        <span className="text-[11px] text-zinc-400">
                          {item.powerLabel} · {item.speedLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">{item.summary}</p>
                    </div>

                    {owned ? (
                      <span className="flex shrink-0 items-center gap-1 rounded bg-white/8 px-3 py-1.5 text-xs font-medium text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                        On Mat
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyWeapon(item.id)}
                        className={`flex shrink-0 items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          canAfford
                            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer'
                            : 'bg-white/8 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        {!canAfford && <Lock className="h-3 w-3" />}
                        Buy ${item.price}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {ROOM_CATALOG.map((room) => {
                const owned = hud.unlockedRooms.includes(room.id);
                const active = hud.activeRoom === room.id;
                const canAfford = hud.money >= room.price;
                return (
                  <div
                    key={room.id}
                    className={`flex items-center justify-between gap-4 rounded-md border px-4 py-3 ${
                      active ? 'border-amber-400/60' : 'border-white/10'
                    }`}
                    style={{ backgroundColor: 'rgba(14, 16, 20, 0.72)' }}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className="mt-1 h-4 w-4 shrink-0 rounded-sm border border-white/25"
                        style={{ backgroundColor: room.accentSwatch }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">{room.name}</span>
                          {active && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">{room.summary}</p>
                      </div>
                    </div>

                    {active ? (
                      <span className="flex shrink-0 items-center gap-1 rounded bg-white/8 px-3 py-1.5 text-xs font-medium text-zinc-300">
                        <Check className="h-3.5 w-3.5 text-amber-400" />
                        Selected
                      </span>
                    ) : owned ? (
                      <button
                        type="button"
                        onClick={() => onSelectRoom(room.id)}
                        className="shrink-0 rounded border border-white/15 px-3.5 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:bg-white/10 cursor-pointer"
                      >
                        Switch
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onSelectRoom(room.id)}
                        className={`flex shrink-0 items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          canAfford
                            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer'
                            : 'bg-white/8 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        {!canAfford && <Lock className="h-3 w-3" />}
                        Buy ${room.price}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-xs text-zinc-400">
          <span>Progress saves automatically in this browser.</span>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-rose-300">Wipe save?</span>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="rounded bg-rose-500 px-2.5 py-1 font-medium text-white hover:bg-rose-400 cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded px-2 py-1 text-zinc-300 hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-zinc-500 transition-colors hover:text-rose-300 cursor-pointer"
            >
              Reset save
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
