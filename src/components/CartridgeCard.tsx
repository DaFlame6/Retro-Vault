import React, { useState } from 'react';
import { Play, Trophy } from 'lucide-react';
import type { GameCatalogItem } from '../data/gamesCatalog';
import type { VaultRecords } from '../utils/storage';
import { sound } from '../utils/sound';

interface CartridgeCardProps {
  game: GameCatalogItem;
  records: VaultRecords;
  onPlay: () => void;
}

export const CartridgeCard: React.FC<CartridgeCardProps> = ({ game, records, onPlay }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const rec = game.getRecordSummary(records);
  const isFloppy = game.mediaFormat === 'floppy';

  return (
    <article
      className={`group flex flex-col justify-between transition-transform duration-150 hover:-translate-y-1 ${
        isFloppy
          ? 'rounded-tr-2xl rounded-tl-sm rounded-b-md border-2 border-[#39455E] bg-[#1C2230] shadow-[5px_5px_0px_#07090D]'
          : 'rounded-t-xl rounded-b-md border-2 border-[#3E4963] bg-[#1B202C] shadow-[5px_5px_0px_#07090D]'
      }`}
    >
      {/* Top Physical Media Detail: Floppy Metal Shutter vs SNES Cartridge Grip */}
      {isFloppy ? (
        <div className="flex items-center justify-between border-b-2 border-[#2B3447] px-4 pt-2.5 pb-2">
          {/* Metallic 3.5" Floppy Shutter */}
          <div className="flex h-5 w-28 items-center justify-end rounded-b-sm border border-[#64748B] bg-gradient-to-b from-[#CBD5E1] to-[#94A3B8] pr-2 shadow-inner">
            <div className="h-3 w-3 rounded-[1px] bg-[#1C2230]" />
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span>{game.formatLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{game.era}</span>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between border-b-2 border-[#2C354A] bg-[#161B26] px-4 py-2 rounded-t-[10px]">
          {/* Molded 16-bit Cartridge Grip Ridges */}
          <div className="flex flex-col gap-1">
            <div className="h-1 w-24 rounded-full bg-[#2E384F]" />
            <div className="h-1 w-24 rounded-full bg-[#2E384F]" />
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span>{game.formatLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{game.era}</span>
          </div>
        </div>
      )}

      {/* Label Artwork & Copy */}
      <div className="flex flex-1 flex-col p-4">
        {/* Printed Pixel-Art Label */}
        <button
          type="button"
          onClick={() => {
            sound.click();
            onPlay();
          }}
          className="relative mb-3.5 aspect-[4/3] w-full overflow-hidden rounded-sm border-2 border-[#0B0E14] bg-[#0D1017] text-left focus-visible:outline-2 focus-visible:outline-amber-400"
          aria-label={`Jugar ${game.title}`}
        >
          {!imgFailed ? (
            <img
              src={game.imageUrl}
              alt={`Ilustración retro de ${game.title}`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center p-4 text-center"
              style={{
                background: `radial-gradient(circle at 50% 30%, ${game.accentHex}33, #0D1017 75%)`,
              }}
            >
              <span className="font-pixel text-base text-white">{game.title}</span>
              <span className="mt-1 text-xs text-slate-400">{game.subtitle}</span>
            </div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-baseline justify-between gap-2">
            <span className="truncate font-pixel text-sm text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]">
              {game.title}
            </span>
          </div>
        </button>

        {/* Quiet subtitle + concise description */}
        <div className="mb-1 text-xs font-semibold text-amber-400">{game.subtitle}</div>
        <p className="flex-1 text-xs leading-relaxed text-slate-300">{game.shortDesc}</p>

        {/* Record & Play Footer */}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#2A3346] pt-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Trophy className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="truncate">{rec.label}</span>
            </div>
            <div className="mt-0.5 truncate text-xs font-bold text-white tabular-nums">{rec.value}</div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.click();
              onPlay();
            }}
            className="retro-btn-primary flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-4 py-2 font-pixel text-xs font-bold"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Jugar</span>
          </button>
        </div>
      </div>
    </article>
  );
};
