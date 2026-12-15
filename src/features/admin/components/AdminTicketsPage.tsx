"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Ticket } from "lucide-react";
import { getRaffleTickets, getRaffles, subscribeToRaffle } from "@/application/use-cases/raffles";
import type { Raffle, Ticket as RaffleTicket, TicketStatus } from "@/domain/entities/raffle";
import { errorMessage } from "@/lib/errors";
import { formatTicketNumber } from "@/domain/rules/raffle-rules";
import { BRAND_NAME } from "@/lib/brand";

export default function AdminTicketInventory() {
  const [raffles, setRaffles] = useState<Raffle[]>([]);
  const [raffleId, setRaffleId] = useState("");
  const [tickets, setTickets] = useState<RaffleTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"todas" | TicketStatus>("todas");
  const raffle = raffles.find((item) => item.id === raffleId) ?? null;
  const visibleTickets = useMemo(() => filter === "todas" ? tickets : tickets.filter((ticket) => ticket.estado === filter), [filter, tickets]);

  useEffect(() => {
    let active = true;
    void getRaffles().then((rows) => {
      if (!active) return;
      setRaffles(rows);
      setRaffleId(rows[0]?.id ?? "");
      setError("");
    }).catch((loadError: unknown) => {
      if (active) setError(errorMessage(loadError));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!raffleId) return;
    let active = true;
    async function refresh() {
      setLoading(true);
      try {
        const rows = await getRaffleTickets(raffleId);
        if (active) setTickets(rows);
      } catch (loadError) {
        if (active) setError(errorMessage(loadError));
      } finally {
        if (active) setLoading(false);
      }
    }
    void refresh();
    const unsubscribe = subscribeToRaffle(raffleId, () => { void refresh(); }, () => { void refresh(); });
    return () => { active = false; unsubscribe(); };
  }, [raffleId]);

  const count = (status: TicketStatus) => tickets.filter((ticket) => ticket.estado === status).length;

  return <section className="admin-ticket-content">
    <div className="admin-page-head"><div><p className="admin-eyebrow">INVENTARIO</p><h1>Boletas<span>.</span></h1><p className="admin-page-sub">Disponibilidad en tiempo real para cada evento de {BRAND_NAME}.</p></div><button className="admin-outline-button" type="button" disabled={loading || !raffleId} onClick={() => { if (raffleId) void getRaffleTickets(raffleId).then(setTickets).catch((loadError: unknown) => setError(errorMessage(loadError))); }}><RefreshCw size={15} /> Actualizar</button></div>
    <div className="orders-toolbar"><label className="draw-picker">EVENTO<select value={raffleId} onChange={(event) => setRaffleId(event.target.value)}><option value="">Selecciona evento</option>{raffles.map((item) => <option value={item.id} key={item.id}>{item.titulo}</option>)}</select></label><div className="ticket-admin-counts"><span>Libres <b>{count("libre")}</b></span><span>Reservadas <b>{count("reservado")}</b></span><span>Pagadas <b>{count("pagado")}</b></span></div></div>
    <div className="orders-toolbar"><label className="draw-picker">ESTADO<select value={filter} onChange={(event) => setFilter(event.target.value as "todas" | TicketStatus)}><option value="todas">Todas</option><option value="libre">Libres</option><option value="reservado">Reservadas</option><option value="pagado">Pagadas</option></select></label><span className="admin-table-foot"><Ticket size={13} /> {visibleTickets.length} boletas</span></div>
    {error && <div className="admin-notice error" role="alert">{error}</div>}
    {!loading && raffle && <div className="ticket-admin-grid">{visibleTickets.map((ticket) => <div className={`ticket-admin-cell ${ticket.estado}`} key={ticket.id}><b>{formatTicketNumber(Number(ticket.numero))}</b><span>{ticket.estado}</span></div>)}</div>}
    {!loading && !raffle && <div className="table-message">No hay eventos disponibles.</div>}
    {loading && <div className="table-message">Cargando inventario en vivo...</div>}
  </section>;
}
