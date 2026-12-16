import { ArrowDownRight, CheckCircle2, Gift, MessageCircle, Sparkles, Ticket } from "lucide-react";
import Image from "next/image";
import type { Raffle } from "@/domain/entities/raffle";
import { buildWhatsappUrl } from "@/features/whatsapp/services/messages";
import { formatCop, formatScheduleLabel, formatClosingLabel, formatTime12h, getScheduleState } from "@/lib/formatters";
import { getPrizeLabel, getRafflePrizes } from "@/lib/brand";
import type { RaffleAvailability } from "@/features/sorteos/hooks/usePublicRaffleInventory";

export default function CampaignHero({
  raffle,
  raffles,
  availabilityByRaffle,
  onSelectRaffle,
}: {
  raffle: Raffle;
  raffles: Raffle[];
  availabilityByRaffle: Record<string, RaffleAvailability>;
  onSelectRaffle: (id: string) => void;
}) {
  const prizes = getRafflePrizes(raffle);
  const prizeLabel = getPrizeLabel(raffle);
  return <section className="campaign-hero" id="sorteos">
    <div className="campaign-copy">
      <div className="eyebrow"><span className="eyebrow-line" /> EVENTO DEL DÍA <span className="draw-index">AURA ARGUMEDO</span></div>

      {raffles.length > 1 && <div className="raffle-picker" aria-label="Sorteos activos">
        <div className="raffle-picker-head">
          <span className="section-kicker">SORTEOS ACTIVOS HOY</span>
          <p>Elige el sorteo que quieres jugar. Puedes cambiar en cualquier momento.</p>
        </div>
        <div className="raffle-picker-grid">
          {raffles.map((item) => {
            const active = item.id === raffle.id;
            const availability = availabilityByRaffle[item.id];
            const free = availability?.free ?? null;
            const endTime = formatTime12h(item.hora_fin);
            return <button key={item.id} type="button" className={`raffle-pick-card auri-3d-card ${active ? "active" : ""}`} onClick={() => onSelectRaffle(item.id)} aria-pressed={active}>
              <span className={`raffle-pick-end-tab ${endTime ? "" : "is-muted"}`} aria-label={endTime ? `Hora final ${endTime}` : "Hora final por definir"}>{endTime || "Hora por definir"}</span>
              <div className="raffle-pick-media">
                {item.logo_url ? <Image src={item.logo_url} alt={item.titulo} fill unoptimized sizes="120px" /> : <div className="raffle-pick-media-fallback"><Gift size={20} /></div>}
              </div>
              <div className="raffle-pick-body">
                <div className="raffle-pick-top">
                  <span className={`raffle-pick-type ${item.tipo_premio === "fisico" ? "fisico" : "dinero"}`}>{item.tipo_premio === "fisico" ? "Premio físico" : "Premio en dinero"}</span>
                  {active && <span className="raffle-pick-active"><CheckCircle2 size={12} /> Activo</span>}
                </div>
                <b className="raffle-pick-title">{item.titulo}</b>
                <span className="raffle-pick-meta">{formatScheduleLabel(item)}</span>
                <div className="raffle-pick-foot">
                  <span className="raffle-pick-price">{formatCop(Number(item.precio_numero))} / número</span>
                  <span className="raffle-pick-free">{free === null ? "Cargando..." : `${free} libres`}</span>
                </div>
              </div>
            </button>;
          })}
        </div>
      </div>}

      <div className="campaign-heading-row">
        <div className="campaign-heading-stack">
          <span className={`raffle-pick-schedule raffle-close-pill ${getScheduleState(raffle)}`}>{formatClosingLabel(raffle)}</span>
          <h1>{raffle.titulo}</h1>
        </div>
      </div>
      <p className="campaign-subtitle">Premio: <strong>{prizeLabel}</strong> · participa con responsabilidad y buena energía.</p>
      <div className="campaign-meta">
        {(raffle.loteria_hora || raffle.hora_inicio || raffle.hora_fin) && <span className="auri-chip-info-3d"><Sparkles size={14} /> Lotería en juego: {raffle.loteria_hora}</span>}
        <span className="auri-chip-info-3d"><Ticket size={14} /> {formatCop(Number(raffle.precio_numero))} por número</span>
        {Number(raffle.premio_total) > 0 && <span className="prize-total auri-chip-info-3d">Bolsa total: {formatCop(Number(raffle.premio_total))}</span>}
      </div>
      <div className="prize-list">
        {prizes.slice(0, 3).map((prize, index) => <div className="prize-line" key={`${prize}-${index}`}><span className="prize-numeral">0{index + 1}</span><span>{prize}</span><Gift size={15} /></div>)}
        {prizes.length === 0 && <div className="prize-line"><span className="prize-numeral">01</span><span>Premio por confirmar</span><Gift size={15} /></div>}
      </div>
      <div className="hero-action-row">
        <a className="button-primary auri-btn-elegir-3d" href="#boletas">Elegir mi número <ArrowDownRight size={17} /></a>
        <div className="price-note"><b>{formatCop(Number(raffle.precio_numero))}</b><span>por número</span></div>
      </div>
      <div className="payment-hint hero-payment-hint"><span className="nequi-mark">N</span><span>Nequi {raffle.nequi_numero || "por confirmar"}{raffle.nequi_titular ? ` · ${raffle.nequi_titular}` : ""}</span></div>
      {raffle.whatsapp_admin && <a className="contact-whatsapp auri-whatsapp-3d" href={buildWhatsappUrl(raffle.whatsapp_admin, `Hola Aura Argumedo, tengo una consulta sobre ${raffle.titulo}.`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp Aura Argumedo</a>}
    </div>
    <div className="hero-art auri-contenedor-esquina-3d-card" aria-label="Imagen del evento">
      <div className="art-topline"><span>AURA ARGUMEDO PRESENTA</span><span>COLOMBIA</span></div>
      <div className="art-image-frame">
        {(() => {
          const availability = availabilityByRaffle[raffle.id];
          const free = availability?.free ?? null;
          const soldOutNow = free === 0;
          const imageUrl = soldOutNow && raffle.banner_agotado_url ? raffle.banner_agotado_url : raffle.logo_url;
          return <>
            {imageUrl
              ? <Image src={imageUrl} alt={soldOutNow ? `Todos los números vendidos - ${raffle.titulo}` : `Imagen de ${raffle.titulo}`} fill unoptimized sizes="(max-width: 760px) 92vw, 420px" className="art-image-media" />
              : <div className="art-type"><span className="art-small">SORTEOS DIARIOS</span><strong>Tu suerte<br /><em>empieza hoy.</em></strong><span className="art-scribble">elige · reserva · gana</span></div>}
            {soldOutNow && !raffle.banner_agotado_url && <div className="art-soldout-overlay"><b>Todos los números vendidos</b><span>Este sorteo ya no tiene números disponibles.</span></div>}
            <div className={`art-stamp ${soldOutNow ? "is-soldout" : ""}`}>
              <span>{free === null ? "…" : free}</span>
              <small>{soldOutNow ? <>NÚMEROS<br />VENDIDOS</> : <>NÚMEROS<br />DISPONIBLES</>}</small>
            </div>
            <div className="art-serial">AURA · EVENTO DIARIO</div>
          </>;
        })()}
      </div>
      <div className="art-bottomline"><span>{raffle.tipo_premio === "fisico" ? "PREMIO FÍSICO" : "DINERO O PREMIO FÍSICO"}</span><ArrowDownRight size={16} /></div>
    </div>
  </section>;
}

