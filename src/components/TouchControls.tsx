import { useRef, useState } from 'react';
import { ArrowUp, Hand, Send, Zap } from 'lucide-react';

interface TouchControlsProps {
  heldPropName: string | null;
  targetedPropName: string | null;
  onMove: (forward: number, right: number) => void;
  onJump: () => void;
  onGrabOrDrop: () => void;
  onPrimaryDown: () => void;
  onPrimaryUp: () => void;
  onThrowStart: () => void;
  onThrowRelease: () => void;
}

const PAD_RADIUS = 44;

const MELEE_SET = new Set([
  'Baseball Bat',
  'Sledgehammer',
  'Steel Crowbar',
  'Iron Pipe',
  'Golden Katana',
]);

export function TouchControls({
  heldPropName,
  targetedPropName,
  onMove,
  onJump,
  onGrabOrDrop,
  onPrimaryDown,
  onPrimaryUp,
  onThrowStart,
  onThrowRelease,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > PAD_RADIUS) {
      dx = (dx / dist) * PAD_RADIUS;
      dy = (dy / dist) * PAD_RADIUS;
    }
    setKnob({ x: dx, y: dy });
    onMove(-dy / PAD_RADIUS, dx / PAD_RADIUS);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const isTool =
    heldPropName !== null &&
    (heldPropName.startsWith('Spray Can') || MELEE_SET.has(heldPropName));

  const primaryLabel = heldPropName?.startsWith('Spray Can')
    ? 'Spray'
    : heldPropName && MELEE_SET.has(heldPropName)
      ? 'Swing'
      : 'Throw';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex items-end justify-between p-5 select-none">
      {/* Left Thumb: Virtual Joystick */}
      <div
        ref={padRef}
        className="pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-white/20"
        style={{ backgroundColor: 'rgba(18, 20, 24, 0.5)' }}
        onPointerDown={(e) => {
          if (pointerIdRef.current !== null) return;
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          resetStick();
        }}
      >
        <div
          className="h-11 w-11 rounded-full border border-amber-300/60 bg-amber-400/35"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Thumb: Contextual Action Cluster */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5 touch-none">
        <div className="flex items-center gap-2.5">
          {isTool && (
            <button
              type="button"
              onPointerDown={onThrowStart}
              onPointerUp={onThrowRelease}
              onPointerCancel={onThrowRelease}
              className="flex h-12 items-center gap-1.5 rounded-full border border-white/20 px-4 text-xs font-semibold text-zinc-100 active:bg-white/20"
              style={{ backgroundColor: 'rgba(18, 20, 24, 0.7)' }}
            >
              <Send className="h-3.5 w-3.5" />
              Throw
            </button>
          )}
          <button
            type="button"
            onPointerDown={onJump}
            aria-label="Jump"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-zinc-100 active:bg-white/20"
            style={{ backgroundColor: 'rgba(18, 20, 24, 0.7)' }}
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={onGrabOrDrop}
            className={`flex h-14 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold active:opacity-80 ${
              targetedPropName || heldPropName
                ? 'border-amber-400/70 text-amber-200'
                : 'border-white/20 text-zinc-300'
            }`}
            style={{ backgroundColor: 'rgba(18, 20, 24, 0.76)' }}
          >
            <Hand className="h-4 w-4" />
            {heldPropName ? 'Drop' : 'Grab'}
          </button>

          {heldPropName && (
            <button
              type="button"
              onPointerDown={onPrimaryDown}
              onPointerUp={onPrimaryUp}
              onPointerCancel={onPrimaryUp}
              className="flex h-14 items-center gap-1.5 rounded-full border border-amber-400/80 bg-amber-500/85 px-5 text-xs font-bold text-zinc-950 active:bg-amber-400"
            >
              <Zap className="h-4 w-4" />
              {primaryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
