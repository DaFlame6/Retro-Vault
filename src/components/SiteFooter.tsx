import React from 'react';
import { Trophy, ShieldCheck, FileText, Mail } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { sound } from '../utils/sound';
import type { LegalModalType } from './LegalModals';

interface SiteFooterProps {
  onOpenLegal: (type: LegalModalType) => void;
  onOpenRecords?: () => void;
  className?: string;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  onOpenLegal,
  onOpenRecords,
  className = '',
}) => {
  return (
    <footer className={`border-t border-[#222A3A] bg-[#0E1218]/90 py-6 select-none ${className}`}>
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:flex-row sm:px-6">
        {/* Brand & Copyright */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-center sm:text-left">
          <span className="font-pixel text-[11px] text-amber-400 font-bold">{SITE_CONFIG.name}</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-[11px] text-slate-500">
            © {SITE_CONFIG.currentYear} Todos los derechos reservados.
          </span>
        </div>

        {/* Clean Typographic Nav Links */}
        <nav
          aria-label="Enlaces legales y de soporte"
          className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium"
        >
          <button
            type="button"
            onClick={() => {
              sound.click();
              onOpenLegal('privacy');
            }}
            className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors underline-offset-4 hover:underline"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Privacidad</span>
          </button>

          <span aria-hidden="true" className="text-slate-700">·</span>

          <button
            type="button"
            onClick={() => {
              sound.click();
              onOpenLegal('terms');
            }}
            className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors underline-offset-4 hover:underline"
          >
            <FileText className="h-3.5 w-3.5 text-amber-400" />
            <span>Términos</span>
          </button>

          <span aria-hidden="true" className="text-slate-700">·</span>

          <button
            type="button"
            onClick={() => {
              sound.click();
              onOpenLegal('contact');
            }}
            className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors underline-offset-4 hover:underline"
          >
            <Mail className="h-3.5 w-3.5 text-sky-400" />
            <span>Contacto</span>
          </button>

          {onOpenRecords && (
            <>
              <span aria-hidden="true" className="text-slate-700">·</span>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onOpenRecords();
                }}
                className="flex items-center gap-1.5 text-slate-400 hover:text-amber-400 transition-colors underline-offset-4 hover:underline"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                <span>Récords</span>
              </button>
            </>
          )}
        </nav>
      </div>
    </footer>
  );
};
