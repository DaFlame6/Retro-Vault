import React from 'react';
import { SITE_CONFIG } from '../config/siteConfig';

export type AdSlotId =
  | 'ad-slot-top'
  | 'ad-slot-bottom'
  | 'ad-slot-left'
  | 'ad-slot-right';

export type AdFormat = 'top' | 'bottom' | 'skyscraper-left' | 'skyscraper-right';

interface AdSlotProps {
  id: AdSlotId;
  format: AdFormat;
  className?: string;
}

/**
 * ============================================================================
 * COMPONENTE DE ZONA PUBLICITARIA (AD SLOT)
 * ============================================================================
 * 
 * Diseñado con 'min-height' estricto y márgenes de seguridad para:
 * 1. Prevenir saltos de diseño (Cumulative Layout Shift - CLS).
 * 2. Mantenerse siempre fuera del área de jugabilidad y controles táctiles.
 * 3. Ocultar banners laterales en pantallas menores a 1200px (móviles y tablets).
 * 
 * 📌 CÓMO PEGAR TUS ANUNCIOS:
 * Busca el div con id={`${id}-content`} en este archivo o en el DOM.
 * Si usas AdSense, Adsterra o Monetag, reemplaza el interior de ese div con
 * tu etiqueta <ins class="adsbygoogle"> o el <script> correspondiente.
 */
export const AdSlot: React.FC<AdSlotProps> = ({ id, format, className = '' }) => {
  const isTop = format === 'top';
  const isBottom = format === 'bottom';
  const isSkyscraper = format === 'skyscraper-left' || format === 'skyscraper-right';

  // Contenedor lateral Skyscraper (visible solo en pantallas xl >= 1200px)
  if (isSkyscraper) {
    return (
      <aside
        id={id}
        aria-label="Espacio publicitario lateral"
        className={`hidden xl:flex flex-col items-center justify-start shrink-0 select-none ${className}`}
        style={{
          width: '160px',
          minHeight: '600px',
        }}
      >
        <div
          id={`${id}-content`}
          className="relative flex h-[600px] w-[160px] flex-col items-center justify-between rounded border border-dashed border-[#2E394E] bg-[#121620]/90 p-2 text-center"
        >
          {/* Marcador discreto de modo desarrollo */}
          <span className="text-[9px] font-semibold tracking-wider text-slate-500 uppercase">
            PUBLICIDAD
          </span>
          <div className="flex flex-col items-center gap-1.5 px-1 text-slate-400">
            <div className="h-6 w-6 rounded border border-[#2E394E] bg-[#181D29] flex items-center justify-center text-[10px] text-amber-400 font-pixel">
              AD
            </div>
            <span className="font-pixel text-[10px] text-slate-300">160 × 600</span>
            <span className="text-[10px] leading-tight text-slate-500">
              Rascacielos lateral para escritorio
            </span>
          </div>
          <span className="text-[8px] text-slate-600">RETRO VAULT ADS</span>
        </div>
      </aside>
    );
  }

  // Banners horizontales (Top / Bottom)
  // En móvil: 320x50 (min-h-[50px])
  // En escritorio (sm+): 728x90 (min-h-[90px])
  return (
    <section
      id={id}
      aria-label={isTop ? 'Espacio publicitario superior' : 'Espacio publicitario inferior'}
      className={`w-full max-w-4xl mx-auto my-4 px-2 select-none ${className}`}
      style={{
        // Mínimo de 16px de margen exterior garantizado
        marginTop: '16px',
        marginBottom: '16px',
      }}
    >
      <div
        id={`${id}-content`}
        className="relative mx-auto flex w-full max-w-[728px] min-h-[50px] sm:min-h-[90px] items-center justify-between overflow-hidden rounded border border-dashed border-[#2E394E] bg-[#121620]/90 px-3 py-2 text-center"
      >
        {/* Etiqueta discreta izquierda */}
        <div className="flex items-center gap-2 text-left">
          <div className="hidden xs:flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#2E394E] bg-[#181D29] font-pixel text-[9px] text-amber-400">
            AD
          </div>
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              ESPACIO PUBLICITARIO
            </div>
            <div className="text-[10px] text-slate-500 hidden sm:block">
              {isTop ? 'Banner superior adaptable' : 'Banner inferior (fuera de controles)'}
            </div>
          </div>
        </div>

        {/* Dimensiones oficiales para evitar CLS */}
        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-slate-400 tabular-nums">
          <span className="sm:hidden">320 × 50</span>
          <span className="hidden sm:inline">728 × 90</span>
        </div>

        {/* Marca discreta derecha */}
        <span className="text-[9px] text-slate-600 uppercase tracking-wider hidden md:inline">
          {SITE_CONFIG.name}
        </span>
      </div>
    </section>
  );
};
