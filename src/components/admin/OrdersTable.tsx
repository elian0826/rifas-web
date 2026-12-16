import { Check, LoaderCircle, MessageCircle, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Order, Raffle } from "@/domain/entities/raffle";
import { formatCop } from "@/lib/formatters";
import { buildWhatsappUrl, formatOrderFollowupMessage, normalizeWhatsappNumber } from "@/features/whatsapp/services/messages";
import { isReservationExpired } from "@/domain/rules/raffle-rules";

export default function OrdersTable({ orders, raffle, raffles = [], loading, busyOrder, onAction, search = "" }: {
  orders: Order[];
  raffle: Raffle | null;
  raffles?: Raffle[];
  loading: boolean;
  busyOrder: string;
  search?: string;
  onAction: (order: Order, action: "confirmar_pago_orden" | "liberar_orden") => Promise<boolean>;
}) {
  const [filter, setFilter] = useState("todas");
  const [pendingRelease, setPendingRelease] = useState<Order | null>(null);

  useEffect(() => {
    if (!pendingRelease) return;
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape" && !busyOrder) setPendingRelease(null); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingRelease, busyOrder]);

  useEffect(() => {
    if (!pendingRelease) return;
    const current = orders.find((o) => o.id === pendingRelease.id);
    if (!current || current.estado !== "pendiente") setPendingRelease(null);
  }, [orders, pendingRelease]);

  async function confirmRelease() {
    if (!pendingRelease) return;
    const ok = await onAction(pendingRelease, "liberar_orden");
    if (ok) setPendingRelease(null);
  }

  const raffleById = useMemo(() => new Map(raffles.map((r) => [r.id, r])), [raffles]);
  const visibleOrders = useMemo(() => orders.filter((order) => {
    const pending = order.estado === "pendiente";
    const expired = isReservationExpired(order.expira_en);
    if (filter === "pendiente" && !(pending && !expired)) return false;
    if (filter === "pagado" && order.estado !== "pagado") return false;
    if (filter === "expirado" && !(expired || order.estado === "expirado")) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const eventName = (raffle ?? raffleById.get(order.sorteo_id))?.titulo ?? "";
    const haystack = `${order.comprador_nombre} ${order.comprador_telefono} ${order.numeros.join(" ")} ${order.id} ${eventName}`.toLowerCase();
    return haystack.includes(q);
  }), [filter, orders, search, raffle, raffleById]);

  return <>
    <div className="orders-toolbar"><label className="draw-picker">ESTADO<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="todas">Todos los estados</option><option value="pendiente">Pendientes</option><option value="pagado">Pagadas</option><option value="expirado">Expiradas</option></select></label><div className="order-summary"><span className="summary-dot" /> {visibleOrders.length} registro(s)</div><a className="admin-outline-button" href="/admin/boletas">Ver boletas</a></div>
    <div className="orders-table-wrap"><table className="orders-table"><thead><tr><th>COMPRADOR</th><th>NÚMEROS</th><th>TOTAL</th><th>ESTADO</th><th>FECHA</th><th>ACCIONES</th></tr></thead><tbody>
      {loading ? <tr><td colSpan={6} className="table-message"><LoaderCircle size={17} className="spin" /> Cargando registros...</td></tr> : (!raffle && raffles.length === 0) ? <tr><td colSpan={6} className="table-message">Crea un evento para empezar a recibir reservas.</td></tr> : visibleOrders.length === 0 ? <tr><td colSpan={6} className="table-message">No hay compradores para este filtro.</td></tr> : visibleOrders.map((order) => {
        const orderRaffle = raffle ?? raffleById.get(order.sorteo_id) ?? null;
        const pending = order.estado === "pendiente";
        const paid = order.estado === "pagado";
        const expired = isReservationExpired(order.expira_en);
        const phone = normalizeWhatsappNumber(order.comprador_telefono);
        const contactUrl = phone.startsWith("57") && phone.length === 12 && orderRaffle ? buildWhatsappUrl(phone, formatOrderFollowupMessage(order, orderRaffle.titulo)) : "";
        const busy = busyOrder === order.id;
        // Confirm/release operate on orders still pending in DB. Expired-by-time but pending can be
        // confirmed manually (payment arrived late) or released; RPC is the final authority.
        const canConfirm = pending && !busy;
        const canRelease = pending && !busy;
        const statusLabel = paid ? "Pagada" : pending && expired ? "Vencida (pendiente)" : pending ? "Pendiente" : "Liberada/Expirada";
        const statusClass = paid ? "paid" : pending && expired ? "expired" : pending ? "pending" : "released";
        return <tr key={order.id}>
          <td><b className="auri-texto-negro-limpio">{order.comprador_nombre}</b><small className="auri-telefono-negro">{order.comprador_telefono}</small>{!raffle && orderRaffle && <small className="order-event-tag auri-etiqueta-evento-3d">{orderRaffle.titulo}</small>}</td>
          <td><div className="order-numbers auri-contenedor-numeros-limpio">{order.numeros.map((n) => <span key={n} className="order-number-chip">{String(n).padStart(2,"0")}</span>)}</div></td>
          <td className="amount-cell">{formatCop(order.total_pagar)}</td>
          <td><span className={`order-status ${statusClass}`}><i />{statusLabel}</span></td>
          <td className="date-cell">{new Date(order.created_at).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}</td>
          <td><div className="order-actions">
            {contactUrl
              ? <a className="icon-action contact" href={contactUrl} target="_blank" rel="noopener noreferrer" title="Enviar mensaje por WhatsApp" aria-label={`Enviar mensaje por WhatsApp a ${order.comprador_nombre}`}><MessageCircle size={15} /></a>
              : <button className="icon-action contact" type="button" title="Sin WhatsApp válido" aria-label="Sin WhatsApp válido" disabled><MessageCircle size={15} /></button>}
            <button className="icon-action approve" type="button" title={expired && pending ? "Confirmar pago (reserva vencida por tiempo)" : "Confirmar pago"} aria-label="Confirmar pago" disabled={!canConfirm} onClick={() => void onAction(order, "confirmar_pago_orden")}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}</button>
            <button className="icon-action release" type="button" title="Rechazar/liberar reserva" aria-label="Rechazar o liberar reserva" disabled={!canRelease} onClick={() => setPendingRelease(order)}><X size={15} /></button>
          </div></td>
        </tr>;
      })}
    </tbody></table></div>

    {pendingRelease && <div className="admin-release-overlay" role="dialog" aria-modal="true" aria-label="Confirmar liberación de reserva" onClick={() => { if (!busyOrder) setPendingRelease(null); }}>
      <section className="admin-release-modal admin-release-modal--confirm" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="admin-modal-close admin-modal-close--floating" disabled={Boolean(busyOrder)} onClick={() => { if (!busyOrder) setPendingRelease(null); }} aria-label="Cerrar"><X size={18} /></button>
        <div className="admin-confirm-emblem" aria-hidden="true"><X size={22} /></div>
        <p className="admin-eyebrow admin-confirm-eyebrow">RECHAZAR / LIBERAR RESERVA</p>
        <h3 className="admin-confirm-title">¿Liberar esta reserva<span>?</span></h3>
        <p className="admin-confirm-copy">Al confirmar, esta reserva se cancelará y los números volverán a quedar disponibles de inmediato para otros participantes.</p>

        <div className="admin-confirm-summary">
          <div className="admin-confirm-row"><span>Comprador</span><b>{pendingRelease.comprador_nombre}</b></div>
          <div className="admin-confirm-row"><span>Números</span><div className="admin-confirm-numbers">{pendingRelease.numeros.map((n) => <span key={n} className="admin-confirm-badge">{n}</span>)}</div></div>
          <div className="admin-confirm-row"><span>Total</span><b className="admin-confirm-total">{formatCop(pendingRelease.total_pagar)}</b></div>
        </div>

        <div className="admin-release-actions admin-release-actions--center">
          <button type="button" className="admin-outline-button" disabled={busyOrder === pendingRelease.id} onClick={() => setPendingRelease(null)}>Cancelar</button>
          <button type="button" className="admin-primary-button admin-danger-button" disabled={busyOrder === pendingRelease.id} onClick={() => void confirmRelease()}>{busyOrder === pendingRelease.id ? <><LoaderCircle size={15} className="spin" /> Liberando...</> : "Sí, liberar reserva"}</button>
        </div>
      </section>
    </div>}
  </>;
}

