import React, { useState } from 'react';
import { X, ShieldCheck, FileText, Mail, Copy, Check, Send } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { sound } from '../utils/sound';

export type LegalModalType = 'privacy' | 'terms' | 'contact' | null;

interface LegalModalsProps {
  activeModal: LegalModalType;
  onClose: () => void;
}

export const LegalModals: React.FC<LegalModalsProps> = ({ activeModal, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [contactSent, setContactSent] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    type: 'bug',
    message: '',
  });

  if (!activeModal) return null;

  const handleCopyEmail = () => {
    sound.click();
    navigator.clipboard.writeText(SITE_CONFIG.contactEmail).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmitContact = (e: React.FormEvent) => {
    e.preventDefault();
    sound.checkpoint();
    // Preparar enlace mailto seguro como respaldo directo
    const subject = encodeURIComponent(
      `[RETRO VAULT] ${formData.type.toUpperCase()}: Consulta de ${formData.name || 'Usuario'}`
    );
    const body = encodeURIComponent(
      `Nombre: ${formData.name}\nEmail: ${formData.email}\nTipo: ${formData.type}\n\nMensaje:\n${formData.message}`
    );
    window.open(`mailto:${SITE_CONFIG.contactEmail}?subject=${subject}&body=${body}`, '_blank');
    setContactSent(true);
  };

  return (
    <div
      className="fixed inset-0 z-[96] flex items-center justify-center bg-black/80 p-4 backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        sound.click();
        onClose();
      }}
    >
      <div
        className="retro-panel my-8 w-full max-w-2xl rounded-md bg-[#141924] text-[#E6ECF5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#263044] px-5 py-4">
          <div className="flex items-center gap-2.5">
            {activeModal === 'privacy' && <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0" />}
            {activeModal === 'terms' && <FileText className="h-5 w-5 text-amber-400 shrink-0" />}
            {activeModal === 'contact' && <Mail className="h-5 w-5 text-sky-400 shrink-0" />}
            <h2 className="font-pixel text-sm sm:text-base tracking-wide text-white">
              {activeModal === 'privacy' && 'POLÍTICA DE PRIVACIDAD'}
              {activeModal === 'terms' && 'TÉRMINOS DE USO'}
              {activeModal === 'contact' && 'CONTACTO Y SOPORTE'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onClose();
            }}
            className="retro-btn flex h-9 w-9 items-center justify-center rounded bg-[#1F2738] text-slate-300 hover:text-white"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body Content */}
        <div className="max-h-[70vh] overflow-y-auto p-5 sm:p-6 space-y-4 text-xs leading-relaxed text-slate-300">
          {/* 1. POLÍTICA DE PRIVACIDAD */}
          {activeModal === 'privacy' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-pixel text-xs text-amber-400 mb-1">1. Almacenamiento Local (localStorage)</h3>
                <p>
                  <strong>{SITE_CONFIG.fullName}</strong> almacena tus mejores puntajes, tiempos récord, preferencias
                  visuales (filtro CRT, monitor de fósforo, marco arcade) y el estado de silenciado únicamente de forma
                  local en tu navegador a través de <code>localStorage</code>. Esta información no se transmite a
                  servidores externos y reside exclusivamente en tu dispositivo.
                </p>
              </div>

              <div>
                <h3 className="font-pixel text-xs text-amber-400 mb-1">2. Datos Personales</h3>
                <p>
                  La aplicación no requiere registro, cuentas de usuario, contraseñas ni solicita información personal
                  sensible como nombres, teléfonos o tarjetas bancarias. Puedes jugar de forma anónima en cualquier
                  momento.
                </p>
              </div>

              <div>
                <h3 className="font-pixel text-xs text-amber-400 mb-1">3. Redes Publicitarias de Terceros</h3>
                <p>
                  Para mantener el acceso gratuito a la colección de juegos, este sitio puede integrar anuncios servidos
                  por redes publicitarias de terceros (tales como Google AdSense, Adsterra, Monetag u otras plataformas
                  certificadas).
                </p>
                <p className="mt-1.5">
                  Dichos proveedores pueden emplear cookies, almacenamiento web o identificadores anónimos de dispositivo
                  para recopilar información técnica (como dirección IP truncada, navegador y país de conexión) con el fin
                  de servir anuncios relevantes o limitar la frecuencia con la que ves el mismo anuncio.
                </p>
              </div>

              <div>
                <h3 className="font-pixel text-xs text-amber-400 mb-1">4. Control de Cookies y Opciones del Usuario</h3>
                <p>
                  Tienes la libertad de deshabilitar o bloquear cookies y rastreadores de terceros a través del panel de
                  configuración de privacidad de tu navegador web. Los juegos de Retro Vault seguirán funcionando
                  correctamente con cookies desactivadas.
                </p>
              </div>

              <div className="pt-2 border-t border-[#263044] text-[11px] text-slate-400">
                Última actualización: Enero de {SITE_CONFIG.currentYear} · Dudas sobre privacidad:{' '}
                <a href={`mailto:${SITE_CONFIG.contactEmail}`} className="text-amber-400 underline">
                  {SITE_CONFIG.contactEmail}
                </a>
              </div>
            </div>
          )}

          {/* 2. TÉRMINOS DE USO */}
          {activeModal === 'terms' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-pixel text-xs text-amber-400 mb-1">1. Propósito Recreativo</h3>
                <p>
                  <strong>{SITE_CONFIG.fullName}</strong> es un centro de entretenimiento que reúne recreaciones
                  autocontenidas de juegos clásicos de los años 80 y 90 (arcade, mesa y lógica), programadas en HTML5,
                  CSS3 y JavaScript para ejecutarse en el navegador.
                </p>
              </div>

              <div>
                <h3 className="font-pixel text-xs text-amber-400 mb-1">2. Servicio &quot;Tal Cual&quot; (As-Is)</h3>
                <p>
                  El servicio se proporciona &quot;tal cual&quot; y &quot;según disponibilidad&quot;, sin garantías
                  expresas ni implícitas de funcionamiento ininterrumpido. Al almacenarse los datos en tu navegador, si
                  borras el historial o datos de sitio de tu navegador, los récords locales se reiniciarán.
                </p>
              </div>

              <div>
                <h3 className="font-pixel text-xs text-amber-400 mb-1">3. Propiedad Intelectual y Homenajes</h3>
                <p>
                  Los nombres de juegos clásicos se utilizan con fines de referencia histórica, homenaje cultural y
                  recreación independiente. Todo el código fuente del motor y los efectos de sonido sintetizados son
                  desarrollos originales.
                </p>
              </div>

              <div>
                <h3 className="font-pixel text-xs text-amber-400 mb-1">4. Uso Adecuado</h3>
                <p>
                  Queda prohibido el intento de vulnerar la seguridad del sitio, inyectar código malicioso en los marcos
                  de anuncios o interferir con el normal disfrute de otros usuarios.
                </p>
              </div>

              <div className="pt-2 border-t border-[#263044] text-[11px] text-slate-400">
                Al continuar utilizando Retro Vault, aceptas estos términos de uso.
              </div>
            </div>
          )}

          {/* 3. CONTACTO Y SOPORTE */}
          {activeModal === 'contact' && (
            <div className="space-y-5">
              <div className="rounded border border-[#2D384D] bg-[#181F2E] p-3.5">
                <span className="text-[11px] text-slate-400">Correo directo para consultas y publicidad:</span>
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  <span className="font-pixel text-xs sm:text-sm text-amber-400 select-all">
                    {SITE_CONFIG.contactEmail}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="retro-btn flex items-center gap-1.5 rounded bg-[#232C3E] px-3 py-1.5 text-xs text-slate-200 hover:text-white"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              {contactSent ? (
                <div className="rounded border border-emerald-500/50 bg-emerald-500/10 p-4 text-center">
                  <h4 className="font-pixel text-sm text-emerald-400">¡Mensaje preparado!</h4>
                  <p className="mt-1 text-xs text-slate-300">
                    Se ha abierto tu cliente de correo para enviar la consulta directamente a{' '}
                    <strong>{SITE_CONFIG.contactEmail}</strong>. Te responderemos a la brevedad.
                  </p>
                  <button
                    type="button"
                    onClick={() => setContactSent(false)}
                    className="retro-btn mt-3 rounded bg-[#1F2738] px-4 py-1.5 text-xs text-white"
                  >
                    Enviar otro mensaje
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitContact} className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-name" className="block text-[11px] font-semibold text-slate-400 mb-1">
                        Tu Nombre o Alias
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Ej. RetroPlayer"
                        className="w-full rounded border border-[#2D384D] bg-[#121622] px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-[11px] font-semibold text-slate-400 mb-1">
                        Tu Correo Electrónico
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="jugador@ejemplo.com"
                        className="w-full rounded border border-[#2D384D] bg-[#121622] px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-type" className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Motivo del Mensaje
                    </label>
                    <select
                      id="contact-type"
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                      className="w-full rounded border border-[#2D384D] bg-[#121622] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    >
                      <option value="bug">Reportar un error técnico o bug</option>
                      <option value="ads">Consulta comercial / Publicidad / Redes de anuncios</option>
                      <option value="feedback">Sugerencia de nuevo juego o mejora</option>
                      <option value="other">Otro asunto general</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Mensaje
                    </label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      required
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Describe aquí tu consulta o el error encontrado..."
                      className="w-full rounded border border-[#2D384D] bg-[#121622] px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      className="retro-btn-primary flex items-center gap-2 rounded px-5 py-2 font-pixel text-xs font-bold text-[#101319]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Enviar Mensaje</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t-2 border-[#263044] px-5 py-3.5">
          <span className="text-[11px] text-slate-500">RETRO VAULT · Plataforma Web Segura</span>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onClose();
            }}
            className="retro-btn rounded bg-[#1F2738] px-4 py-1.5 text-xs text-slate-200 hover:text-white"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
