import { ArrowRight, Clock3, MessageCircle, ShieldCheck } from "lucide-react";
import type { Raffle } from "@/domain/entities/raffle";
import { formatTicketNumber } from "@/domain/rules/raffle-rules";
import { formatCop, formatScheduleLabel } from "@/lib/formatters";
import { BRAND_NAME, getPrizeLabel } from "@/lib/brand";

export default function RaffleSidebar({
  raffle,
  selected,
  total,
  onContinue,
}: {
  raffle: Raffle;
  selected: number[];
  total: number;
  onContinue: () => void;
}) {
  return <aside className="raffle-sidebar-panel" aria-label="Resumen de reserva">
    <div className="sidebar-panel-heading"><span className="sidebar-panel-icon"><ShieldCheck size={17} /></span><div><span>RESERVA SEGURA</span><h2>Tu jugada</h2></div></div>
    <div className="sidebar-ticket-summary">
      <div className="sidebar-field-label">NÚMEROS SELECCIONADOS <b>{selected.length} / {raffle.max_por_persona}</b></div>
      {selected.length ? <div className="selected-number-list">{selected.map((number) => <span className="selected-number-chip" key={number}>{formatTicketNumber(number)}</span>)}</div> : <p className="sidebar-empty-selection">Elige tus números en la cuadrícula</p>}
      <div className="sidebar-total"><span>Total a pagar</span><b>{formatCop(total)}</b></div>
    </div>
    <button className="sidebar-reserve-button auri-accion-3d" type="button" onClick={onContinue} disabled={!selected.length}>
      Reservar números <ArrowRight size={16} />
    </button>
    <div className="sidebar-expiry auri-aviso-reserva-3d"><Clock3 size={14} /><span>Al reservar tienes <b>15 minutos</b> para enviar tu comprobante.</span></div>
    <div className="sidebar-payment-block auri-datos-pago-3d">
      <span className="sidebar-field-label">DATOS DEL EVENTO Y PAGO</span>

      <div className="sidebar-nequi-row auri-chip-info-3d sidebar-nequi-card">
        <span className="nequi-mark">N</span>
        <div><b>Nequi</b><span>{raffle.nequi_numero}</span></div>
      </div>

      <div className="sidebar-pay-grid">
        <div className="sidebar-detail-row"><span>Titular</span><b>{raffle.nequi_titular}</b></div>
        <div className="sidebar-detail-row"><span>Valor por número</span><b>{formatCop(raffle.precio_numero)}</b></div>
      </div>
    </div>
    {raffle.whatsapp_admin && <a className="sidebar-help-link auri-subtexto-negro-limpio" href={`https://wa.me/${raffle.whatsapp_admin.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> ¿Necesitas ayuda? Escríbele a {BRAND_NAME}</a>}
    <p className="sidebar-security-note auri-subtexto-negro-limpio">Solo para adultos responsables. No envíes el pago antes de recibir la confirmación de tu reserva.</p>
  </aside>;
}
