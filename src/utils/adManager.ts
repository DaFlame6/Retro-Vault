/**
 * ============================================================================
 * RETRO VAULT - GESTOR DE PUBLICIDAD E INTERSTICIALES
 * ============================================================================
 * 
 * Reglas de oro para anuncios en juegos web:
 * 1. NUNCA interrumpir una partida activa ni una pausa.
 * 2. Activar intersticiales ÚNICAMENTE al terminar la partida (Game Over)
 *    o al regresar al Menú Principal.
 * 3. Aplicar un tiempo de enfriamiento (cooldown) para no saturar al usuario.
 */

import { SITE_CONFIG } from '../config/siteConfig';

export type InterstitialTrigger = 'gameover' | 'back_to_menu';

class RetroAdManager {
  private lastInterstitialTimestamp: number = 0;
  private adCount: number = 0;

  constructor() {
    // Inicializar timestamp
    this.lastInterstitialTimestamp = Date.now();
  }

  /**
   * Intenta disparar un anuncio intersticial respetando el enfriamiento mínimo.
   * 
   * @param trigger Punto de activación: 'gameover' o 'back_to_menu'
   * @returns true si se cumplió el cooldown y se ejecutó la llamada, false en caso contrario.
   */
  public triggerInterstitial(trigger: InterstitialTrigger): boolean {
    const now = Date.now();
    const elapsedSec = (now - this.lastInterstitialTimestamp) / 1000;
    const cooldown = SITE_CONFIG.ads.interstitialCooldownSec;

    // Verificar cooldown
    if (elapsedSec < cooldown) {
      if (SITE_CONFIG.ads.demoMode) {
        console.log(
          `[RetroAdManager] Intersticial ignorado (${trigger}). Cooldown restante: ${Math.round(
            cooldown - elapsedSec
          )}s`
        );
      }
      return false;
    }

    this.lastInterstitialTimestamp = now;
    this.adCount++;

    if (SITE_CONFIG.ads.demoMode) {
      console.log(
        `%c[RetroAdManager] 📢 ANUNCIO INTERSTICIAL DISPARADO en: "${trigger}" (Total: ${this.adCount})`,
        'background: #F59E0B; color: #101319; font-weight: bold; padding: 2px 6px; border-radius: 2px;'
      );
    }

    /*
     * ------------------------------------------------------------------------
     * CÓMO CONECTAR TU RED PUBLICITARIA REAL:
     * ------------------------------------------------------------------------
     * 
     * Opción A - Google AdSense Interstitial (Ad Break API):
     * if (window.adBreak) {
     *   window.adBreak({
     *     type: trigger === 'gameover' ? 'next' : 'browse',
     *     name: trigger,
     *     beforeAd: () => { sound.setMuted(true); },
     *     afterAd: () => { sound.setMuted(false); }
     *   });
     * }
     * 
     * Opción B - Monetag Vignette / Interstitial:
     * if (typeof window.show_monetag_ad === 'function') {
     *   window.show_monetag_ad();
     * }
     * 
     * Opción C - Adsterra Direct Link / Popunder:
     * // Puedes invocar el script de Adsterra asignado a tu zona de intersticial:
     * // window.adsterra_trigger_ad?.();
     * ------------------------------------------------------------------------
     */

    // Disparar evento personalizado en el DOM por si algún script externo escucha
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('retrovault:interstitial', {
          detail: { trigger, count: this.adCount, timestamp: now },
        })
      );
    }

    return true;
  }

  /**
   * Obtiene estadísticas de anuncios mostrados en la sesión
   */
  public getStats() {
    return {
      totalShown: this.adCount,
      secondsSinceLast: Math.round((Date.now() - this.lastInterstitialTimestamp) / 1000),
      cooldown: SITE_CONFIG.ads.interstitialCooldownSec,
    };
  }
}

export const adManager = new RetroAdManager();
