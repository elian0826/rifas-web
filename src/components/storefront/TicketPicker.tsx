import { Check, Dices, Eraser, ShieldCheck } from "lucide-react";
import type { TicketStatus } from "@/domain/entities/raffle";
import { formatTicketNumber } from "@/domain/rules/raffle-rules";
import { formatCop } from "@/lib/formatters";

export default function TicketPicker({
  availableCount,
  totalCount,
  maxPerPerson,
  statuses,
  changedNumbers,
  selected,
  total,
  loading,
  onToggle,
  onLuckyPick,
  onClear,
}: {
  availableCount: number;
  totalCount: number;
  maxPerPerson: number;
  statuses: Map<number, TicketStatus>;
  changedNumbers: number[];
  selected: number[];
  total: number;
  loading: boolean;
  onToggle: (number: number) => void;
  onLuckyPick: () => void;
  onClear: () => void;
}) {
  return <section className="ticket-section" id="boletas">
    <div className="section-heading">
      <div className="auri-contenedor-esquina-3d"><span className="section-kicker auri-badge-esquina-3d">ESCOGE CON INTENCIÓN</span><h2>Tu número está aquí<span>.</span></h2></div>
      <div className="availability"><span className="availability-count">{String(availableCount).padStart(2, "0")}</span><span>de 100<br />disponibles</span></div>
    </div>
    <div className="ticket-toolbar">
      <div className="ticket-legend"><span data-tip="Número libre para seleccionar"><i className="legend-free" /> Disponible</span><span data-tip="Número reservado temporalmente por otra persona"><i className="legend-held" /> Reservado</span><span data-tip="Número ya pagado/confirmado"><i className="legend-paid" /> Vendido</span></div>
      <div className="ticket-tools"><span className="limit-note"><ShieldCheck size={14} /> Máximo {maxPerPerson} por persona</span><button type="button" className="ticket-tool-button" onClick={onLuckyPick} disabled={loading} data-tip="Elige números disponibles al azar" title="Elegir números al azar"><Dices size={14} /> Número de la suerte</button>{selected.length > 0 && <button type="button" className="ticket-tool-button clear" onClick={onClear} data-tip="Quitar todos los números seleccionados" title="Limpiar selección"><Eraser size={13} /> Limpiar</button>}</div>
    </div>
    <div className="ticket-progress" role="progressbar" aria-label="Boletas disponibles" aria-valuemin={0} aria-valuemax={totalCount} aria-valuenow={availableCount}>
      <span style={{ width: `${totalCount ? (availableCount / totalCount) * 100 : 0}%` }} />
    </div>
    {loading && <div className="ticket-loading">Actualizando disponibilidad...</div>}
    <div className="ticket-grid" aria-label="Cuadrícula de boletas del 00 al 99">
      {Array.from({ length: 100 }, (_, number) => {
        const status = statuses.get(number) ?? "reservado";
        const isSelected = selected.includes(number);
        const statusLabel = status === "libre" ? "disponible" : status === "reservado" ? "reservado" : "vendido";
                const isPaid = status === "pagado";
        const isReserved = status === "reservado";
        return <button key={number} type="button" className={`ticket-number ${status} ${isSelected ? "selected" : ""} ${changedNumbers.includes(number) ? "realtime-updated" : ""}`} disabled={status !== "libre" || loading} onClick={() => onToggle(number)} aria-label={`Número ${formatTicketNumber(number)}, ${isSelected ? "seleccionado" : statusLabel}`} aria-pressed={isSelected}>
          {isSelected ? <Check size={15} /> : isPaid ? <span className="ticket-paid-logo auri-3d-logo auri-3d-sold-mask" aria-hidden="true">AA</span> : <span className="ticket-number-inner"><span className="ticket-number-value">{formatTicketNumber(number)}</span>{isReserved && <span className="ticket-paid-mark" aria-hidden="true">•</span>}</span>}
        </button>;
      })}
    </div>
    <div className="ticket-selection-mobile-summary"><span>{selected.length} seleccionados</span><b>{formatCop(total)}</b></div>
  </section>;
}