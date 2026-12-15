import React from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

export type DPadDirection = 'up' | 'down' | 'left' | 'right';

interface TouchDPadProps {
  onPress: (dir: DPadDirection) => void;
  onRelease?: (dir: DPadDirection) => void;
  mode?: '4way' | 'horizontal';
  rightActions?: React.ReactNode;
}

export const TouchDPad: React.FC<TouchDPadProps> = ({
  onPress,
  onRelease,
  mode = '4way',
  rightActions,
}) => {
  const bindHold = (dir: DPadDirection) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      onPress(dir);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onRelease?.(dir);
    },
    onPointerLeave: () => {
      onRelease?.(dir);
    },
    onPointerCancel: () => {
      onRelease?.(dir);
    },
  });

  return (
    <div className="flex w-full items-center justify-between gap-4 touch-none select-none">
      {mode === '4way' ? (
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            aria-label="Arriba"
            {...bindHold('up')}
            className="retro-btn flex h-12 w-12 items-center justify-center rounded bg-[#232B3E] text-white active:bg-amber-500 active:text-black"
          >
            <ChevronUp className="h-6 w-6" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Izquierda"
            {...bindHold('left')}
            className="retro-btn flex h-12 w-12 items-center justify-center rounded bg-[#232B3E] text-white active:bg-amber-500 active:text-black"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <div className="flex h-12 w-12 items-center justify-center rounded border border-[#2C364C] bg-[#171C28]">
            <div className="h-3 w-3 rounded-full bg-[#323D54]" />
          </div>
          <button
            type="button"
            aria-label="Derecha"
            {...bindHold('right')}
            className="retro-btn flex h-12 w-12 items-center justify-center rounded bg-[#232B3E] text-white active:bg-amber-500 active:text-black"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Abajo"
            {...bindHold('down')}
            className="retro-btn flex h-12 w-12 items-center justify-center rounded bg-[#232B3E] text-white active:bg-amber-500 active:text-black"
          >
            <ChevronDown className="h-6 w-6" />
          </button>
          <div />
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Izquierda"
            {...bindHold('left')}
            className="retro-btn flex h-14 w-16 items-center justify-center rounded bg-[#232B3E] text-white active:bg-amber-500 active:text-black"
          >
            <ChevronLeft className="h-7 w-7" />
          </button>
          <button
            type="button"
            aria-label="Derecha"
            {...bindHold('right')}
            className="retro-btn flex h-14 w-16 items-center justify-center rounded bg-[#232B3E] text-white active:bg-amber-500 active:text-black"
          >
            <ChevronRight className="h-7 w-7" />
          </button>
        </div>
      )}

      {rightActions && <div className="flex items-center gap-2.5">{rightActions}</div>}
    </div>
  );
};
