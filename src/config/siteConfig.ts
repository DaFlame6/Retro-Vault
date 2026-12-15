/**
 * ============================================================================
 * RETRO VAULT - CONFIGURACIÓN DEL SITIO Y MONETIZACIÓN
 * ============================================================================
 * 
 * Aquí puedes personalizar el correo de contacto, redes sociales, y los
 * identificadores de tu red publicitaria preferida (Adsterra, Monetag,
 * Google AdSense, etc.).
 */

export const SITE_CONFIG = {
  name: 'RETRO VAULT',
  fullName: 'RETRO VAULT: Classic & Arcade Hub',
  tagline: 'Colección retro 8-bit & 16-bit · 6 Clásicos de Arcade y PC de los 90',
  currentYear: 2026,

  /**
   * ✉️ CORREO DE CONTACTO
   * Edita esta dirección para recibir reportes de errores, sugerencias de
   * usuarios o consultas comerciales y de patrocinio publicitario.
   */
  contactEmail: 'mdvmd.7@gmail.com',

  /**
   * 💰 CONFIGURACIÓN DE PUBLICIDAD / AD NETWORKS
   * 
   * Cambia 'demoMode' a false cuando hayas insertado tus códigos reales de
   * anuncios. En modo demo, los slots muestran marcadores discretos con
   * dimensiones exactas para evitar saltos de diseño (CLS).
   */
  ads: {
    // Si es true, muestra marcadores con medidas en desarrollo.
    // Cambia a false cuando pegues tus scripts de anuncios en producción.
    demoMode: false,

    // Google AdSense Client ID (ejemplo: 'ca-pub-XXXXXXXXXXXXXXXX')
    adSenseClientId: 'ca-pub-XXXXXXXXXXXXXXXX',

    // Enfriamiento mínimo en segundos entre anuncios intersticiales (popups/vignettes)
    // para no saturar al jugador (mínimo recomendado: 60 a 90 segundos).
    interstitialCooldownSec: 75,

    // Tamaños oficiales estándar para evitar saltos de diseño (CLS):
    bannerTop: {
      desktop: { width: 728, height: 90 },
      mobile: { width: 320, height: 50 },
    },
    bannerBottom: {
      desktop: { width: 728, height: 90 },
      mobile: { width: 320, height: 50 },
    },
    skyscraper: {
      desktop: { width: 160, height: 600 },
    },
  },
};
