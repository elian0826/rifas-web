import { ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { BRAND_FULL, BRAND_TAGLINE } from "@/lib/brand";

export default function SiteHeader() {
  return <>
    <header className="site-header">
      <Link className="brand-lockup brand-lockup-main" href="/" aria-label={`${BRAND_FULL}, inicio`}>
        <span className="brand-mark"><span>AA</span></span>
        <span className="brand-wordmark">
          <span className="brand-name-row">
            <span className="brand-name-main">Aura Argumedo <span className="brand-accent-emoji" aria-hidden="true">✨</span></span>
            <span className="brand-name-sep" aria-hidden="true">·</span>
            <span className="brand-name-tag">{BRAND_TAGLINE}</span>
          </span>
          <span className="brand-subtitle"><span aria-hidden="true">🍀</span> Rifas y sorteos con confianza</span>
        </span>
      </Link>

      <nav className="header-right" aria-label="Navegación principal">
        <Link className="header-nav-link" href="/#sorteos">Eventos del día</Link>
        <span className="live-indicator" aria-label="En vivo"><i /> En vivo</span>
        <Link className="admin-link" href="/admin">Administrar <ArrowRight size={14} /></Link>
      </nav>
    </header>

        <div className="ticker" aria-label="Información de confianza">
      <div className="ticker-track">
        <span className="ticker-item"><span className="ticker-emoji" aria-hidden="true">👑</span><Sparkles size={13} /> {BRAND_FULL.toUpperCase()}</span>
        <span className="ticker-separator" aria-hidden="true">•</span>
        <span className="ticker-item"><span className="ticker-emoji" aria-hidden="true">🍀</span>Juega con confianza</span>
        <span className="ticker-separator" aria-hidden="true">•</span>
        <span className="ticker-item"><span className="ticker-emoji" aria-hidden="true">✨</span>Reserva por WhatsApp</span>
        <span className="ticker-separator" aria-hidden="true">•</span>
        <span className="ticker-item"><span className="ticker-emoji" aria-hidden="true">🏆</span>Paga por Nequi</span>
      </div>
    </div>
  </>;
}
