import { Check, Copy, Home, MessageCircle, Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Raffle } from "@/domain/entities/raffle";
import { formatCop, formatScheduleLabel } from "@/lib/formatters";
import { formatTicketNumber } from "@/domain/rules/raffle-rules";

type ReservationConfirmationProps = {
  raffle: Raffle;
  buyerName: string;
  buyerPhone: string;
  numbers: number[];
  total: number;
  orderId: string;
  expiresAt?: string;
  onClose: () => void;
  onGoToPayment: () => void;
  onGoHome?: () => void;
  onSendProof?: () => void;
};

function GoldenTrophy() {
  return (
    <div className="rsm-trophy" aria-hidden="true">
      <svg className="rsm-trophy-svg" viewBox="0 0 120 140" fill="none" xmlns="http://www.w3.org/2000/svg" role="img">
        <defs>
          <linearGradient id="rsmGoldA" x1="20" y1="18" x2="96" y2="96" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFF6C9" />
            <stop offset="0.22" stopColor="#F7D978" />
            <stop offset="0.48" stopColor="#E8B84F" />
            <stop offset="0.72" stopColor="#D89A2E" />
            <stop offset="1" stopColor="#B96D1D" />
          </linearGradient>
          <linearGradient id="rsmGoldB" x1="40" y1="30" x2="88" y2="88" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFF1B8" />
            <stop offset="0.35" stopColor="#F2C85E" />
            <stop offset="1" stopColor="#C97A1F" />
          </linearGradient>
          <linearGradient id="rsmGoldC" x1="34" y1="98" x2="86" y2="132" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FBE38A" />
            <stop offset="0.45" stopColor="#E7B14A" />
            <stop offset="1" stopColor="#B86A1D" />
          </linearGradient>
          <linearGradient id="rsmShine" x1="52" y1="24" x2="68" y2="82" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="rsmGlow" cx="0" cy="0" r="1" gradientTransform="translate(60 58) rotate(90) scale(52 44)">
            <stop stopColor="#FFE9A8" stopOpacity="0.9" />
            <stop offset="1" stopColor="#FFE9A8" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse cx="60" cy="64" rx="42" ry="46" fill="url(#rsmGlow)" className="rsm-trophy-glow" />

        {/* sparkles */}
        <g className="rsm-sparkle rsm-sparkle-1">
          <path d="M18 26L21 33L28 36L21 39L18 46L15 39L8 36L15 33L18 26Z" fill="#FFD978" />
        </g>
        <g className="rsm-sparkle rsm-sparkle-2">
          <path d="M100 18L102.5 24L109 26.5L102.5 29L100 35L97.5 29L91 26.5L97.5 24L100 18Z" fill="#FFF1A8" />
        </g>
        <g className="rsm-sparkle rsm-sparkle-3">
          <path d="M96 78L98 83L103 85L98 87L96 92L94 87L89 85L94 83L96 78Z" fill="#FFD978" />
        </g>
        <circle className="rsm-sparkle rsm-sparkle-dot rsm-sparkle-4" cx="24" cy="84" r="2.5" fill="#FFE8A0" />
        <circle className="rsm-sparkle rsm-sparkle-dot rsm-sparkle-5" cx="104" cy="54" r="2" fill="#FFF3BF" />

        {/* handles */}
        <path d="M34 38C22 38 16 46 16 56C16 68 25 76 36 76" stroke="url(#rsmGoldA)" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M86 38C98 38 104 46 104 56C104 68 95 76 84 76" stroke="url(#rsmGoldA)" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M34 42C25 42 21 48 21 56C21 65 28 71 36 72" stroke="#FFF2B8" strokeOpacity="0.55" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M86 42C95 42 99 48 99 56C99 65 92 71 84 72" stroke="#FFF2B8" strokeOpacity="0.45" strokeWidth="1.8" strokeLinecap="round" />

        {/* cup */}
        <path d="M38 28H82V58C82 76 72.5 89 60 89C47.5 89 38 76 38 58V28Z" fill="url(#rsmGoldA)" />
        <path d="M41 31H79V58C79 74 70.8 85.5 60 85.5C49.2 85.5 41 74 41 58V31Z" fill="url(#rsmGoldB)" />
        <path d="M38 28H82V36H38V28Z" fill="#FFF0A8" fillOpacity="0.55" />
        <ellipse cx="60" cy="28" rx="22" ry="5.5" fill="#FFE98A" />
        <ellipse cx="60" cy="28" rx="22" ry="5.5" stroke="#F9E7A1" strokeOpacity="0.8" />
        <ellipse cx="60" cy="28" rx="18" ry="3.5" fill="#D8942A" fillOpacity="0.35" />

        {/* shine */}
        <path d="M50 36C53 35 56.5 35 59 36L55 78C52 77 49 75 47 72L50 36Z" fill="url(#rsmShine)" className="rsm-trophy-shine" />
        <path d="M67 38L70 39L68 68C66.5 70 65 71 63.5 71L67 38Z" fill="#FFFFFF" fillOpacity="0.28" />

        {/* star emblem */}
        <path d="M60 48L63.2 54.5L70.5 55.6L65.2 60.7L66.5 68L60 64.4L53.5 68L54.8 60.7L49.5 55.6L56.8 54.5L60 48Z" fill="#B86B1A" fillOpacity="0.28" />
        <path d="M60 49.5L62.7 55L68.8 55.9L64.4 60.1L65.5 66.2L60 63.2L54.5 66.2L55.6 60.1L51.2 55.9L57.3 55L60 49.5Z" fill="#FFF4C2" fillOpacity="0.72" />

        {/* stem + base */}
        <path d="M54 88H66V100H54V88Z" fill="url(#rsmGoldB)" />
        <path d="M48 100H72L76 110H44L48 100Z" fill="url(#rsmGoldC)" />
        <path d="M40 110H80V118H40V110Z" rx="3" fill="url(#rsmGoldA)" />
        <rect x="36" y="118" width="48" height="8" rx="4" fill="#B86A1D" />
        <rect x="39" y="119.5" width="42" height="2.5" rx="1.25" fill="#F6D27A" fillOpacity="0.45" />
        <path d="M57 90H59V100H57V90Z" fill="#FFF2B8" fillOpacity="0.45" />
      </svg>
    </div>
  );
}

export default function ReservationConfirmation({
  raffle,
  buyerName,
  buyerPhone,
  numbers,
  total,
  orderId,
  expiresAt,
  onClose,
  onGoToPayment,
  onGoHome,
  onSendProof,
}: ReservationConfirmationProps) {
  const [copiedNequi, setCopiedNequi] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  async function copyNequi() {
    const value = raffle.nequi_numero.replace(/\D/g, "");
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedNequi(true);
      window.setTimeout(() => setCopiedNequi(false), 1800);
    } catch {
      setCopiedNequi(false);
    }
  }

  const expiresLabel = expiresAt
    ? new Date(expiresAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })
    : null;
  const paymentMethod = "Nequi";
  const reference = orderId.slice(0, 8).toUpperCase();

  return <div className="reservation-modal-backdrop fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Reserva exitosa" onClick={onClose}>
    <section className="confirmation-panel reservation-modal-panel reservation-success-modal" aria-live="polite" onClick={(event) => event.stopPropagation()}>
      <div className="rsm-ambient rsm-ambient-a" aria-hidden="true" />
      <div className="rsm-ambient rsm-ambient-b" aria-hidden="true" />

      <button type="button" className="reservation-modal-close rsm-close" onClick={onClose} aria-label="Cerrar confirmación"><X size={18} /></button>

      <header className="rsm-header">
        <div className="rsm-header-main">
          <div className="rsm-header-top">
            <div className="rsm-success-badge" aria-hidden="true">
              <span className="rsm-success-ring" />
              <span className="rsm-success-ring rsm-success-ring-delay" />
              <Check size={20} strokeWidth={2.4} />
            </div>
            <div className="rsm-heading-copy">
              <p className="rsm-kicker">Aura Argumedo · Sorteos Diarios</p>
              <h2 className="rsm-title">¡Reserva exitosa!</h2>
              <p className="rsm-subtitle">
                {expiresLabel ? <>Vigente hasta <strong>{expiresLabel}</strong>.</> : "Completa el pago para confirmar tu participación."}
              </p>
            </div>
          </div>
        </div>
        <GoldenTrophy />
      </header>

      <div className="rsm-body">
        <div className="rsm-grid">
          <div className="rsm-field">
            <span className="rsm-label">Evento</span>
            <strong className="rsm-value">{raffle.titulo}</strong>
          </div>
          <div className="rsm-field">
            <span className="rsm-label">Lotería en juego</span>
            <strong className="rsm-value">{formatScheduleLabel(raffle)}</strong>
          </div>
          <div className="rsm-field">
            <span className="rsm-label">Comprador</span>
            <strong className="rsm-value">{buyerName}</strong>
          </div>
          <div className="rsm-field">
            <span className="rsm-label">WhatsApp</span>
            <strong className="rsm-value">{buyerPhone}</strong>
          </div>
        </div>

        <div className="rsm-highlight-card">
          <div className="rsm-highlight-top">
            <div className="rsm-numbers-block">
              <span className="rsm-label">Números reservados</span>
              <div className="rsm-chips" aria-label="Números reservados">
                {numbers.map((number) => <span key={number} className="rsm-chip">{formatTicketNumber(number)}</span>)}
              </div>
            </div>
            <div className="rsm-total-block">
              <span className="rsm-label">Total a pagar</span>
              <p className="rsm-total">{formatCop(total)}</p>
              <span className="rsm-total-note">Valor exacto</span>
            </div>
          </div>
        </div>

        <div className="rsm-payment-card">
          <div className="rsm-payment-top">
            <div className="rsm-payment-brand">
              <span className="rsm-nequi-mark" aria-hidden="true">N</span>
              <div>
                <span className="rsm-label">Método de pago</span>
                <strong className="rsm-method-name">{paymentMethod}</strong>
              </div>
            </div>
            <div className="rsm-reference">
              <span className="rsm-label">Referencia</span>
              <strong className="rsm-reference-code">{reference}</strong>
            </div>
          </div>

          <div className="rsm-payment-main">
            <div className="rsm-account">
              <span className="rsm-label">Número {paymentMethod}</span>
              <div className="rsm-account-row">
                <strong className="rsm-account-number">{raffle.nequi_numero || "Por confirmar"}</strong>
                <button type="button" className={`rsm-copy-btn ${copiedNequi ? "is-copied" : ""}`} onClick={() => void copyNequi()} aria-label="Copiar número de pago">
                  {copiedNequi ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedNequi ? "¡Copiado!" : "Copiar"}</span>
                </button>
              </div>
              <p className="rsm-holder"><span>Titular:</span> {raffle.nequi_titular || "Por confirmar"}</p>
            </div>
          </div>
          <p className="rsm-payment-instruction">Transfiere el valor exacto y envía tu comprobante para que Aura Argumedo verifique tu pago.</p>
        </div>
      </div>

      <footer className="rsm-actions">
        {onGoHome && <button type="button" className="rsm-btn-secondary" onClick={onGoHome}><Home size={16} /><span>Volver al inicio</span></button>}
        {onSendProof && <button type="button" className="rsm-btn-secondary rsm-btn-secondary-proof" onClick={onSendProof}><MessageCircle size={16} /><span>Enviar comprobante</span></button>}
        <button type="button" className="button-primary reservation-pay-cta rsm-btn-primary" onClick={onGoToPayment}>
          <span className="reservation-pay-cta-shimmer" aria-hidden="true" />
          <Smartphone size={17} />
          <span>Ir a pagar por Nequi</span>
        </button>
      </footer>
    </section>
  </div>;
}
