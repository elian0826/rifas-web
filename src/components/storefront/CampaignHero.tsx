import { ArrowDownRight, CheckCircle2, Gift, MessageCircle, Sparkles, Ticket } from "lucide-react";
import Image from "next/image";
import type { Raffle } from "@/domain/entities/raffle";
import { buildWhatsappUrl } from "@/features/whatsapp/services/messages";
import { formatCop } from "@/lib/formatters";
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
            return <button key={item.id} type="button" className={`raffle-pick-card ${active ? "active" : ""}`} onClick={() => onSelectRaffle(item.id)} aria-pressed={active}>
              <div className="raffle-pick-media">
                {item.logo_url ? <Image src={item.logo_url} alt={item.titulo} fill unoptimized sizes="120px" /> : <div className="raffle-pick-media-fallback"><Gift size={20} /></div>}
              </div>
              <div className="raffle-pick-body">
                <div className="raffle-pick-top">
                  <span className={`raffle-pick-type ${item.tipo_premio === "fisico" ? "fisico" : "dinero"}`}>{item.tipo_premio === "fisico" ? "Premio físico" : "Premio en dinero"}</span>
                  {active && <span className="raffle-pick-active"><CheckCircle2 size={12} /> Activo</span>}
                </div>
                <b className="raffle-pick-title">{item.titulo}</b>
                <span className="raffle-pick-meta">{item.loteria_hora || "Lotería por confirmar"}</span>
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
        <h1>{raffle.titulo}</h1>
      </div>
      <p className="campaign-subtitle">Premio: <strong>{prizeLabel}</strong> · participa con responsabilidad y buena energía.</p>
      <div className="campaign-meta">
        {raffle.loteria_hora && <span><Sparkles size={14} /> Lotería en juego: {raffle.loteria_hora}</span>}
        <span><Ticket size={14} /> {formatCop(Number(raffle.precio_numero))} por número</span>
        {Number(raffle.premio_total) > 0 && <span className="prize-total">Bolsa total: {formatCop(Number(raffle.premio_total))}</span>}
      </div>
      <div className="prize-list">
        {prizes.slice(0, 3).map((prize, index) => <div className="prize-line" key={`${prize}-${index}`}><span className="prize-numeral">0{index + 1}</span><span>{prize}</span><Gift size={15} /></div>)}
        {prizes.length === 0 && <div className="prize-line"><span className="prize-numeral">01</span><span>Premio por confirmar</span><Gift size={15} /></div>}
      </div>
      <div className="hero-action-row">
        <a className="button-primary" href="#boletas">Elegir mi número <ArrowDownRight size={17} /></a>
        <div className="price-note"><b>{formatCop(Number(raffle.precio_numero))}</b><span>por número</span></div>
      </div>
      <div className="payment-hint hero-payment-hint"><span className="nequi-mark">N</span><span>Nequi {raffle.nequi_numero || "por confirmar"}{raffle.nequi_titular ? ` · ${raffle.nequi_titular}` : ""}</span></div>
      {raffle.whatsapp_admin && <a className="contact-whatsapp" href={buildWhatsappUrl(raffle.whatsapp_admin, `Hola Aura Argumedo, tengo una consulta sobre ${raffle.titulo}.`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> WhatsApp Aura Argumedo</a>}
    </div>
    <div className="hero-art" aria-label="Imagen del evento">
      <div className="art-topline"><span>AURA ARGUMEDO PRESENTA</span><span>COLOMBIA</span></div>
      <div className="art-image-frame">
        {raffle.logo_url ? <Image src={raffle.logo_url} alt={`Imagen de ${raffle.titulo}`} fill unoptimized sizes="(max-width: 760px) 90vw, 420px" /> : <div className="art-type"><span className="art-small">SORTEOS DIARIOS</span><strong>Tu suerte<br /><em>empieza hoy.</em></strong><span className="art-scribble">elige · reserva · gana</span></div>}
        <div className="art-stamp"><span>100</span><small>NÚMEROS<br />DISPONIBLES</small></div>
        <div className="art-serial">AURA · EVENTO DIARIO</div>
      </div>
      <div className="art-bottomline"><span>DINERO O PREMIO FÍSICO</span><ArrowDownRight size={16} /></div>
      <div className="art-sunburst" aria-hidden="true">✦</div>
    </div>
  </section>;
}
