"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Raffle, Ticket } from "@/domain/entities/raffle";
import { getActiveRaffles, getRaffleTickets, isSupabaseConfigured, subscribeToRaffle } from "@/application/use-cases/raffles";
import { errorMessage } from "@/lib/errors";

export type RaffleAvailability = { total: number; free: number; reserved: number; paid: number };

function countAvailability(rows: Ticket[]): RaffleAvailability {
  return {
    total: rows.length,
    free: rows.filter((t) => t.estado === "libre").length,
    reserved: rows.filter((t) => t.estado === "reservado").length,
    paid: rows.filter((t) => t.estado === "pagado").length,
  };
}

export function usePublicRaffleInventory() {
  const [raffles, setRaffles] = useState<Raffle[]>([]);
  const [activeRaffleId, setActiveRaffleId] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [changedNumbers, setChangedNumbers] = useState<number[]>([]);
  const [availabilityByRaffle, setAvailabilityByRaffle] = useState<Record<string, RaffleAvailability>>({});
  const previousTickets = useRef<Ticket[]>([]);
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [loadingRaffles, setLoadingRaffles] = useState(() => isSupabaseConfigured());
  const [loadedTicketsFor, setLoadedTicketsFor] = useState("");
  const [raffleError, setRaffleError] = useState("");
  const [ticketError, setTicketError] = useState("");
  const loadingTickets = Boolean(activeRaffleId && loadedTicketsFor !== activeRaffleId);

  const refreshAvailability = useCallback(async (raffleIds: string[]) => {
    if (raffleIds.length === 0) { setAvailabilityByRaffle({}); return; }
    const entries = await Promise.all(raffleIds.map(async (id) => {
      try {
        const rows = await getRaffleTickets(id);
        return [id, countAvailability(rows)] as const;
      } catch {
        return [id, { total: 0, free: 0, reserved: 0, paid: 0 }] as const;
      }
    }));
    setAvailabilityByRaffle(Object.fromEntries(entries));
  }, []);

  const refreshTickets = useCallback(async (raffleId = activeRaffleId): Promise<Ticket[]> => {
    if (!raffleId) return [];
    const rows = await getRaffleTickets(raffleId);
    const previousStatus = new Map(previousTickets.current.map((ticket) => [ticket.numero, ticket.estado]));
    const changed = rows.filter((ticket) => previousStatus.has(ticket.numero) && previousStatus.get(ticket.numero) !== ticket.estado).map((ticket) => Number(ticket.numero));
    previousTickets.current = rows;
    setTickets(rows);
    setTicketError("");
    setAvailabilityByRaffle((current) => ({ ...current, [raffleId]: countAvailability(rows) }));
    if (changed.length) {
      setChangedNumbers(changed);
      window.setTimeout(() => setChangedNumbers((current) => current.filter((number) => !changed.includes(number))), 1200);
    }
    const freeNumbers = new Set(rows.filter((ticket) => ticket.estado === "libre").map((ticket) => Number(ticket.numero)));
    setSelectedNumbers((current) => current.filter((number) => freeNumbers.has(number)));
    setLoadedTicketsFor(raffleId);
    return rows;
  }, [activeRaffleId]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    void getActiveRaffles().then((rows) => {
      if (!active) return;
      setRaffles(rows);
      setActiveRaffleId((current) => rows.some((raffle) => raffle.id === current) ? current : rows[0]?.id ?? "");
      setRaffleError("");
      void refreshAvailability(rows.map((r) => r.id));
    }).catch((error: unknown) => {
      if (active) setRaffleError(errorMessage(error));
    }).finally(() => {
      if (active) setLoadingRaffles(false);
    });
    return () => { active = false; };
  }, [refreshAvailability]);

  useEffect(() => {
    if (!activeRaffleId) return;
    const raffleId = activeRaffleId;
    let active = true;
    async function load() {
      try {
        const rows = await getRaffleTickets(raffleId);
        if (!active) return;
        const previousStatus = new Map(previousTickets.current.map((ticket) => [ticket.numero, ticket.estado]));
        const changed = rows.filter((ticket) => previousStatus.has(ticket.numero) && previousStatus.get(ticket.numero) !== ticket.estado).map((ticket) => Number(ticket.numero));
        previousTickets.current = rows;
        setTickets(rows);
        setTicketError("");
        setAvailabilityByRaffle((current) => ({ ...current, [raffleId]: countAvailability(rows) }));
        if (changed.length) {
          setChangedNumbers(changed);
          window.setTimeout(() => setChangedNumbers((current) => current.filter((number) => !changed.includes(number))), 1200);
        }
        const freeNumbers = new Set(rows.filter((ticket) => ticket.estado === "libre").map((ticket) => Number(ticket.numero)));
        setSelectedNumbers((current) => current.filter((number) => freeNumbers.has(number)));
      } catch (error) {
        if (active) {
          setTicketError(errorMessage(error));
          setTickets([]);
        }
      } finally {
        if (active) setLoadedTicketsFor(raffleId);
      }
    }
    void load();
    const unsubscribe = subscribeToRaffle(raffleId, () => { void load(); }, () => {
      void getActiveRaffles().then((rows) => {
        if (!active) return;
        setRaffles(rows);
        setActiveRaffleId((current) => rows.some((raffle) => raffle.id === current) ? current : rows[0]?.id ?? "");
        void refreshAvailability(rows.map((r) => r.id));
      }).catch((error: unknown) => {
        if (active) setRaffleError(errorMessage(error));
      });
    });
    return () => { active = false; unsubscribe(); };
  }, [activeRaffleId, refreshAvailability]);

  return {
    raffles,
    tickets,
    selectedNumbers,
    setSelectedNumbers,
    activeRaffleId,
    setActiveRaffleId,
    availabilityByRaffle,
    changedNumbers,
    loadingRaffles,
    loadingTickets,
    raffleError,
    ticketError,
    refreshTickets,
  };
}
