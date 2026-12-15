import React, { useEffect, useRef, useState } from 'react';

export type AdSlotId =
  | 'ad-slot-top'
  | 'ad-slot-bottom'
  | 'ad-slot-left'
  | 'ad-slot-right';

export type AdFormat = 'top' | 'bottom' | 'skyscraper-left' | 'skyscraper-right';

interface AdsterraSpec {
  key: string;
  width: number;
  height: number;
  scriptSrc: string;
}

const ADSTERRA_BANNERS: Record<'desktop728' | 'mobile320' | 'skyscraper160', AdsterraSpec> = {
  desktop728: {
    key: '0b3bd3d792637253670e15f6b10d93c5',
    width: 728,
    height: 90,
    scriptSrc: 'https://bauval.org/22/0b3bd3d792637253670e15f6b10d93c5',
  },
  mobile320: {
    key: 'f6fc4153a3db6fd1df15b0fe10893149',
    width: 320,
    height: 50,
    scriptSrc: 'https://bauval.org/22/f6fc4153a3db6fd1df15b0fe10893149',
  },
  skyscraper160: {
    key: 'aa183cd2ad597a9815ca94327d476ea3',
    width: 160,
    height: 600,
    scriptSrc: 'https://bauval.org/22/aa183cd2ad597a9815ca94327d476ea3',
  },
};

function buildIsolatedAdSrcDoc(spec: AdsterraSpec): string {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: ${spec.width}px;
        height: ${spec.height}px;
        overflow: hidden;
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    </style>
  </head>
  <body>
    <script type="text/javascript">
      atOptions = {
        'key': '${spec.key}',
        'format': 'iframe',
        'height': ${spec.height},
        'width': ${spec.width},
        'params': {}
      };
    </script>
    <script type="text/javascript" data-cfasync="false" src="${spec.scriptSrc}"></script>
  </body>
</html>`;
}

function useViewportBreakpoints() {
  const [bp, setBp] = useState<{ isDesktopBanner: boolean; isWideDesktop: boolean }>(() => {
    if (typeof window === 'undefined') {
      return { isDesktopBanner: true, isWideDesktop: false };
    }
    return {
      isDesktopBanner: window.innerWidth >= 768,
      isWideDesktop: window.innerWidth >= 1200,
    };
  });

  useEffect(() => {
    const mqDesktop = window.matchMedia('(min-width: 768px)');
    const mqWide = window.matchMedia('(min-width: 1200px)');

    const sync = () => {
      setBp((prev) => {
        const nextDesktop = mqDesktop.matches;
        const nextWide = mqWide.matches;
        if (prev.isDesktopBanner === nextDesktop && prev.isWideDesktop === nextWide) {
          return prev;
        }
        return { isDesktopBanner: nextDesktop, isWideDesktop: nextWide };
      });
    };

    sync();
    mqDesktop.addEventListener('change', sync);
    mqWide.addEventListener('change', sync);
    return () => {
      mqDesktop.removeEventListener('change', sync);
      mqWide.removeEventListener('change', sync);
    };
  }, []);

  return bp;
}

interface AdSlotProps {
  id: AdSlotId;
  format: AdFormat;
  className?: string;
}

/**
 * Contenedor publicitario aislado para Adsterra.
 * Cada slot usa un iframe aislado (srcDoc) para que la variable global
 * `window.atOptions` de un banner nunca sobrescriba la de otro, limpia el
 * contenedor en StrictMode para evitar duplicados y reserva `min-height`
 * exacto para prevenir CLS sin interferir con el canvas ni controles táctiles.
 */
export const AdSlot: React.FC<AdSlotProps> = ({ id, format, className = '' }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { isDesktopBanner, isWideDesktop } = useViewportBreakpoints();

  const isTop = format === 'top';
  const isSkyscraper = format === 'skyscraper-left' || format === 'skyscraper-right';
  const shouldRender = isSkyscraper ? isWideDesktop : true;

  const spec: AdsterraSpec = isSkyscraper
    ? ADSTERRA_BANNERS.skyscraper160
    : isDesktopBanner
      ? ADSTERRA_BANNERS.desktop728
      : ADSTERRA_BANNERS.mobile320;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !shouldRender) return;

    // Limpiar el contenedor antes de inyectar para evitar duplicados en React StrictMode
    container.innerHTML = '';

    const iframe = document.createElement('iframe');
    iframe.title = isSkyscraper
      ? 'Publicidad lateral'
      : isTop
        ? 'Publicidad superior'
        : 'Publicidad inferior';
    iframe.width = String(spec.width);
    iframe.height = String(spec.height);
    iframe.scrolling = 'no';
    iframe.loading = 'lazy';
    iframe.style.border = '0';
    iframe.style.display = 'block';
    iframe.style.overflow = 'hidden';
    iframe.style.width = `${spec.width}px`;
    iframe.style.height = `${spec.height}px`;
    iframe.style.maxWidth = '100%';
    iframe.style.background = 'transparent';
    iframe.srcdoc = buildIsolatedAdSrcDoc(spec);

    container.appendChild(iframe);

    return () => {
      container.innerHTML = '';
    };
  }, [shouldRender, spec, isSkyscraper, isTop]);

  // Oculto completamente en pantallas < 1200px (móviles y tablets)
  if (isSkyscraper) {
    if (!isWideDesktop) return null;
    return (
      <aside
        id={id}
        aria-label="Publicidad lateral"
        className={`flex flex-col items-center justify-start shrink-0 select-none ${className}`}
        style={{
          width: '160px',
          minHeight: '600px',
        }}
      >
        <div
          id={`${id}-content`}
          ref={containerRef}
          className="flex h-[600px] w-[160px] items-center justify-center overflow-hidden rounded border border-[#232C3F] bg-[#121620]/60"
        />
      </aside>
    );
  }

  // Banners superior e inferior: 728x90 (>= 768px) y 320x50 (< 768px)
  return (
    <section
      id={id}
      aria-label={isTop ? 'Publicidad superior' : 'Publicidad inferior'}
      className={`mx-auto w-full max-w-full overflow-hidden px-2 select-none ${className}`}
      style={{
        marginTop: '16px',
        marginBottom: '16px',
      }}
    >
      <div
        id={`${id}-content`}
        ref={containerRef}
        className="mx-auto flex items-center justify-center overflow-hidden rounded border border-[#232C3F] bg-[#121620]/60"
        style={{
          width: `${spec.width}px`,
          maxWidth: '100%',
          minHeight: `${spec.height}px`,
          height: `${spec.height}px`,
        }}
      />
    </section>
  );
};
