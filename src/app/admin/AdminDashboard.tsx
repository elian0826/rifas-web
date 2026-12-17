"use client";

import { ArrowLeft, Check, CircleAlert, LoaderCircle, LogOut, Plus, RefreshCw, Search, ShieldCheck, Ticket, X, CalendarDays, Users, Radio, Clock3, TrendingUp, UserRound, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import AdminLogin from "@/components/admin/AdminLogin";
import OrdersTable from "@/components/admin/OrdersTable";
import AdminTicketInventory from "@/features/admin/components/AdminTicketsPage";
import RaffleEditor from "@/components/admin/RaffleEditor";
import { getAdminIdentity, signInAdmin, signOutAdmin, subscribeToAdminAuth, type AdminIdentity } from "@/application/use-cases/admin-auth";
import {
  confirmOrReleaseOrder,
  finalizeRaffleSecurely,
  deleteRaffleImageFile,
  getRaffleOrders,
  getRaffleTickets,
  getRaffles,
  getAllOrders,
  searchOrdersByNumber,
  searchOrdersByText,
  isSupabaseConfigured,
  saveRaffle,
  subscribeToRaffleAdmin,
  subscribeToAllRaffles,
  uploadRaffleImageFile,
} from "@/application/use-cases/raffles";
import type { Order, Raffle, RaffleDraft, Ticket as RaffleTicket } from "@/domain/entities/raffle";
import { DEFAULT_RULES_TEXT } from "@/domain/entities/raffle";
import { errorMessage } from "@/lib/errors";
import { raffleDraftSchema } from "@/domain/rules/schemas";
import { formatCop, formatScheduleLabel } from "@/lib/formatters";
import { BRAND_FULL, BRAND_NAME, getPrizeLabel } from "@/lib/brand";
import { DEFAULT_AURA_TITULAR, DEFAULT_AURA_WHATSAPP } from "@/features/whatsapp/services/messages";
import { isReservationExpired } from "@/domain/rules/raffle-rules";


type View = "orders" | "raffle" | "clients" | "tickets";
type Notice = { kind: "success" | "error"; text: string } | null;
type DayFilter = "all" | "today" | "custom";
type ActivityItem = { id: string; at: string; text: string; tone: "info" | "success" | "warn" };

const ALL_RAFFLES = "__all__";

const emptyRaffle: RaffleDraft = {
  titulo: "",
  tipo_premio: "dinero",
  premio_descripcion: "",
  loteria_hora: "",
  fecha_sorteo: "",
  hora_inicio: "",
  hora_fin: "",
  precio_numero: 7000,
  max_por_persona: 20,
  premio_total: 0,
  premio_mayor: 0,
  premio_medio: 0,
  premio_primeras: 0,
  nequi_numero: "",
  nequi_titular: DEFAULT_AURA_TITULAR,
  whatsapp_admin: DEFAULT_AURA_WHATSAPP,
  estado: "activo",
  logo_url: null,
  banner_agotado_url: null,
  reglas_texto: DEFAULT_RULES_TEXT,
};

function dateKey(value: string): string {
  const d = new Date(value);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function timeLeftLabel(expiresAt: string, now: number): { text: string; urgent: boolean; expired: boolean } {
  const ms = Date.parse(expiresAt) - now;
  if (!Number.isFinite(ms) || ms <= 0) return { text: "Vencida", urgent: true, expired: true };
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return { text: `${h}h ${m}m`, urgent: totalMin <= 15, expired: false };
  return { text: `${m} min`, urgent: totalMin <= 15, expired: false };
}

export default function AdminDashboard({ initialView = "orders" }: { initialView?: View }) {
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [authLoading, setAuthLoading] = useState(() => isSupabaseConfigured());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [raffles, setRaffles] = useState<Raffle[]>([]);
  const [selectedRaffleId, setSelectedRaffleId] = useState<string>(ALL_RAFFLES);
  const [ticketsByRaffle, setTicketsByRaffle] = useState<Record<string, RaffleTicket[]>>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<RaffleTicket[]>([]);
  const [view, setView] = useState<View>(initialView);

  useEffect(() => { setView(initialView); }, [initialView]);
  useEffect(() => {
    if (initialView === "clients") void refreshAllOrders();
  }, [initialView]);
  useEffect(() => {
    if (initialView !== "raffle" || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("nuevo") === "1") {
      setEditing(null);
      setDraft({ ...emptyRaffle });
      setPendingImageDeletes([]);
      setExpandedEventId(null);
      window.history.replaceState(null, "", "/admin/eventos");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialView]);
  const [editing, setEditing] = useState<Raffle | null>(null);
  const [draft, setDraft] = useState<RaffleDraft>({ ...emptyRaffle });
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingFinalize, setPendingFinalize] = useState<{ raffleId: string; draft: RaffleDraft; title: string; pendingOrders: number; reservedTickets: number } | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const [busyOrder, setBusyOrder] = useState("");
  const [uploading, setUploading] = useState<"logo_url" | "banner_agotado_url" | "">("");
  const [pendingImageDeletes, setPendingImageDeletes] = useState<string[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  useEffect(() => {
    if (!notice || notice.kind !== "success") return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);
  const [dayFilter, setDayFilter] = useState<DayFilter>("today");
  const [customDay, setCustomDay] = useState("");
  const [todayKey, setTodayKey] = useState("");
  const [buyerQuery, setBuyerQuery] = useState("");
  const [searchResult, setSearchResult] = useState<Order[] | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [eventSearch, setEventSearch] = useState("");
  const [eventStatusFilter, setEventStatusFilter] = useState<"all" | "activo" | "finalizado">("all");
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const searchRequestRef = useRef(0);

  useEffect(() => {
    const q = buyerQuery.trim();
    if (!q) { setSearchResult(null); setSearchLoading(false); return; }
    const requestId = ++searchRequestRef.current;
    setSearchLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        if (/^\d{1,2}$/.test(q)) {
          const normalized = String(Number(q)).padStart(2, "0");
          const scopeId = (!selectedRaffleId || selectedRaffleId === ALL_RAFFLES) ? null : selectedRaffleId;
          const rows = await searchOrdersByNumber(normalized, scopeId);
          if (searchRequestRef.current === requestId) setSearchResult(rows);
        } else {
          const rows = await searchOrdersByText(q);
          if (searchRequestRef.current === requestId) setSearchResult(rows);
        }
      } catch {
        if (searchRequestRef.current === requestId) setSearchResult([]);
      } finally {
        if (searchRequestRef.current === requestId) setSearchLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [buyerQuery, selectedRaffleId]);

  const searchActive = buyerQuery.trim().length > 0 && searchResult !== null;
  const [clientQuery, setClientQuery] = useState("");
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [nowMs, setNowMs] = useState(0);
  const didInitDayFilter = useRef(false);
  const seenEventsRef = useRef<Set<string>>(new Set());

  useEffect(() => { const key = dateKey(new Date().toISOString()); setTodayKey(key); setCustomDay((current) => current || key); }, []);
  useEffect(() => { setNowMs(Date.now()); const id = window.setInterval(() => setNowMs(Date.now()), 30000); return () => window.clearInterval(id); }, []);

  const selectedDay = dayFilter === "today" ? todayKey : dayFilter === "custom" ? customDay : "";
  const rafflesForDay = useMemo(() => selectedDay ? raffles.filter((r) => dateKey(r.created_at) === selectedDay) : raffles, [raffles, selectedDay]);
  const showAllRaffles = selectedRaffleId === ALL_RAFFLES;
  const currentRaffle = showAllRaffles ? null : (raffles.find((raffle) => raffle.id === selectedRaffleId) ?? null);
  const scopedRaffles = showAllRaffles ? rafflesForDay : (currentRaffle ? [currentRaffle] : rafflesForDay.slice(0, 1));

  function statsForTickets(rows: RaffleTicket[]) {
    const total = rows.length || 100;
    const libres = rows.filter((t) => t.estado === "libre").length;
    const reservadas = rows.filter((t) => t.estado === "reservado").length;
    const pagadas = rows.filter((t) => t.estado === "pagado").length;
    const occupied = pagadas + reservadas;
    return { total, libres, reservadas, pagadas, soldPercent: total > 0 ? Math.round((pagadas / total) * 100) : 0, occupiedPercent: total > 0 ? Math.round((occupied / total) * 100) : 0 };
  }


  const aggregateStats = useMemo(() => {
    const all = scopedRaffles.flatMap((r) => ticketsByRaffle[r.id] ?? (r.id === selectedRaffleId ? tickets : []));
    // when single raffle selected, tickets state is authoritative
    if (!showAllRaffles) return statsForTickets(tickets);
    return statsForTickets(all);
  }, [scopedRaffles, ticketsByRaffle, tickets, selectedRaffleId, showAllRaffles]);

  const pendingActiveOrders = useMemo(() => orders.filter((order) => order.estado === "pendiente" && !isReservationExpired(order.expira_en, nowMs)), [orders, nowMs]);
  const pendingExpiredOrders = useMemo(() => orders.filter((order) => order.estado === "pendiente" && isReservationExpired(order.expira_en, nowMs)), [orders, nowMs]);
  const paidOrders = useMemo(() => orders.filter((order) => order.estado === "pagado"), [orders]);
  const pendingCount = pendingActiveOrders.length;
  const pendingActiveTotal = useMemo(() => pendingActiveOrders.reduce((sum, order) => sum + Number(order.total_pagar || 0), 0), [pendingActiveOrders]);
  const pendingExpiredTotal = useMemo(() => pendingExpiredOrders.reduce((sum, order) => sum + Number(order.total_pagar || 0), 0), [pendingExpiredOrders]);
  const paidTotal = useMemo(() => paidOrders.reduce((sum, order) => sum + Number(order.total_pagar || 0), 0), [paidOrders]);
  const ticketCounts = useMemo(() => ({
    libres: aggregateStats.libres,
    reservadas: aggregateStats.reservadas,
    pagadas: aggregateStats.pagadas,
  }), [aggregateStats]);
  const soldPercent = aggregateStats.soldPercent;
  const occupiedPercent = aggregateStats.occupiedPercent;

  function pushActivity(text: string, tone: ActivityItem["tone"] = "info") {
    const item: ActivityItem = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: new Date().toISOString(), text, tone };
    setActivity((current) => [item, ...current].slice(0, 12));
  }

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    const unsubscribe = subscribeToAdminAuth((nextIdentity) => { if (active) setIdentity(nextIdentity); });
    void getAdminIdentity().then((nextIdentity) => {
      if (active) setIdentity(nextIdentity);
    }).catch((error: unknown) => {
      if (active) setNotice({ kind: "error", text: `No fue posible verificar la sesión: ${errorMessage(error)}` });
    }).finally(() => { if (active) setAuthLoading(false); });
    return () => { active = false; unsubscribe(); };
  }, []);

  async function loadRaffles() {
    const rows = await getRaffles();
    setRaffles(rows);
    if (!didInitDayFilter.current) {
      didInitDayFilter.current = true;
      const today = dateKey(new Date().toISOString());
      const hasToday = rows.some((r) => dateKey(r.created_at) === today);
      setDayFilter(hasToday ? "today" : "all");
    }
    setSelectedRaffleId((current) => {
      if (current === ALL_RAFFLES) return ALL_RAFFLES;
      if (rows.some((r) => r.id === current)) return current;
      return rows.length > 1 ? ALL_RAFFLES : (rows[0]?.id ?? "");
    });
    return rows;
  }

  useEffect(() => {
    if (!identity) return;
    let active = true;
    setLoadingData(true);
    void loadRaffles().then(() => { if (active) setNotice(null); }).catch((error: unknown) => {
      if (active) setNotice({ kind: "error", text: `No se pudieron cargar los eventos: ${errorMessage(error)}` });
    }).finally(() => { if (active) setLoadingData(false); });
    return () => { active = false; };
  }, [identity]);

  useEffect(() => {
    if (rafflesForDay.length === 0) {
      if (selectedRaffleId !== "") setSelectedRaffleId("");
      return;
    }
    if (selectedRaffleId === ALL_RAFFLES) return;
    if (!rafflesForDay.some((r) => r.id === selectedRaffleId)) {
      setSelectedRaffleId(rafflesForDay.length > 1 ? ALL_RAFFLES : rafflesForDay[0].id);
    }
  }, [rafflesForDay, selectedRaffleId]);

  async function refreshOrders(raffleId = selectedRaffleId, dayIds?: string[]) {
    if (!raffleId) { setOrders([]); setTickets([]); return; }
    if (raffleId === ALL_RAFFLES) {
      const ids = dayIds ?? rafflesForDay.map((r) => r.id);
      if (ids.length === 0) { setOrders([]); setTickets([]); setTicketsByRaffle({}); return; }
      setLoadingData(true);
      try {
        const [allOrderRows, ticketEntries] = await Promise.all([
          getAllOrders(),
          Promise.all(ids.map(async (id) => [id, await getRaffleTickets(id)] as const)),
        ]);
        const byRaffle = Object.fromEntries(ticketEntries);
        setTicketsByRaffle(byRaffle);
        setTickets(Object.values(byRaffle).flat());
        setOrders(allOrderRows.filter((o) => ids.includes(o.sorteo_id)));
      } catch (error) {
        setNotice({ kind: "error", text: `No se pudieron cargar los registros: ${errorMessage(error)}` });
      } finally { setLoadingData(false); }
      return;
    }
    setLoadingData(true);
    try {
      const [orderRows, ticketRows] = await Promise.all([getRaffleOrders(raffleId), getRaffleTickets(raffleId)]);
      setOrders(orderRows); setTickets(ticketRows);
      setTicketsByRaffle((prev) => ({ ...prev, [raffleId]: ticketRows }));
    } catch (error) {
      setNotice({ kind: "error", text: `No se pudieron cargar los registros: ${errorMessage(error)}` });
    } finally { setLoadingData(false); }
  }

  async function refreshAllOrders() {
    try { setAllOrders(await getAllOrders()); } catch { /* keep current */ }
  }

  const rafflesForDayIds = rafflesForDay.map((r) => r.id).join(",");
  useEffect(() => {
    if (!identity || !selectedRaffleId) return;
    const ids = rafflesForDay.map((r) => r.id);
    void refreshOrders(selectedRaffleId, ids);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, selectedRaffleId, rafflesForDayIds]);

  useEffect(() => {
    if (!identity) return;
    void refreshAllOrders();
  }, [identity]);

  // Real-time: selected raffle(s) (tickets + orders + raffle info)
  useEffect(() => {
    if (!identity || !selectedRaffleId) return;
    const ids = selectedRaffleId === ALL_RAFFLES ? rafflesForDay.map((r) => r.id) : [selectedRaffleId];
    if (ids.length === 0) return;

    const unsubs = ids.map((raffleId) => subscribeToRaffleAdmin(raffleId, {
      onTickets: () => {
        void getRaffleTickets(raffleId).then((rows) => {
          setTicketsByRaffle((prev) => {
            const prevRows = prev[raffleId] ?? [];
            const prevBy = new Map(prevRows.map((t) => [String(t.numero), t.estado]));
            for (const t of rows) {
              const before = prevBy.get(String(t.numero));
              if (before && before !== t.estado) {
                const key = `t-${raffleId}-${t.numero}-${before}-${t.estado}`;
                if (!seenEventsRef.current.has(key)) {
                  seenEventsRef.current.add(key);
                  const rName = raffles.find((x) => x.id === raffleId)?.titulo;
                  const prefix = ids.length > 1 && rName ? `[${rName}] ` : "";
                  pushActivity(`${prefix}Boleta ${t.numero} pasó de ${before} a ${t.estado}.`, t.estado === "pagado" ? "success" : t.estado === "reservado" ? "warn" : "info");
                }
              }
            }
            return { ...prev, [raffleId]: rows };
          });
          if (selectedRaffleId === ALL_RAFFLES) {
            setTickets((prevTickets) => {
              const others = prevTickets.filter((t) => t.sorteo_id !== raffleId);
              return [...others, ...rows];
            });
          } else if (raffleId === selectedRaffleId) {
            setTickets(rows);
          }
        }).catch(() => undefined);
      },
      onOrders: () => {
        const refreshOrdersForScope = async () => {
          if (selectedRaffleId === ALL_RAFFLES) {
            const all = await getAllOrders();
            const scopeIds = new Set(ids);
            setOrders((prev) => {
              const prevBy = new Map(prev.map((o) => [o.id, o.estado]));
              for (const o of all.filter((x) => scopeIds.has(x.sorteo_id))) {
                const before = prevBy.get(o.id);
                if (before && before !== o.estado) {
                  const key = `o-${o.id}-${before}-${o.estado}`;
                  if (!seenEventsRef.current.has(key)) {
                    seenEventsRef.current.add(key);
                    pushActivity(`Orden de ${o.comprador_nombre}: ${before} -> ${o.estado}.`, o.estado === "pagado" ? "success" : o.estado === "expirado" ? "warn" : "info");
                  }
                }
              }
              return all.filter((x) => scopeIds.has(x.sorteo_id));
            });
          } else {
            const rows = await getRaffleOrders(raffleId);
            setOrders((prev) => {
              const prevBy = new Map(prev.map((o) => [o.id, o.estado]));
              for (const o of rows) {
                const before = prevBy.get(o.id);
                if (before && before !== o.estado) {
                  const key = `o-${o.id}-${before}-${o.estado}`;
                  if (!seenEventsRef.current.has(key)) {
                    seenEventsRef.current.add(key);
                    pushActivity(`Orden de ${o.comprador_nombre}: ${before} -> ${o.estado}.`, o.estado === "pagado" ? "success" : o.estado === "expirado" ? "warn" : "info");
                  }
                }
              }
              return rows;
            });
          }
          void refreshAllOrders();
        };
        void refreshOrdersForScope().catch(() => undefined);
      },
      onRaffle: () => { void loadRaffles().catch(() => undefined); },
    }));

    return () => { for (const u of unsubs) u(); };
  }, [identity, selectedRaffleId, rafflesForDay.map((r) => r.id).join(",")]);

  // Real-time: raffles list/global
  useEffect(() => {
    if (!identity) return;
    const unsubscribe = subscribeToAllRaffles(() => { void loadRaffles().catch(() => undefined); void refreshAllOrders(); });
    return unsubscribe;
  }, [identity]);

  async function handleSignIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginLoading(true); setNotice(null);
    try { await signInAdmin({ email: email.trim(), password }); }
    catch (error) { setNotice({ kind: "error", text: `No fue posible iniciar sesión: ${errorMessage(error)}` }); }
    finally { setLoginLoading(false); }
  }

  async function handleSignOut() {
    try { await signOutAdmin(); }
    catch (error) { setNotice({ kind: "error", text: `No fue posible cerrar sesión: ${errorMessage(error)}` }); }
  }

  function startCreate() {
    setEditing(null);
    setDraft({ ...emptyRaffle });
    setPendingImageDeletes([]);
    setNotice(null);
    setExpandedEventId("new");
    setView("raffle");
  }

  async function submitRaffle(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = raffleDraftSchema.safeParse(draft);
    if (!validation.success) { setNotice({ kind: "error", text: validation.error.issues[0]?.message ?? "Revisa los datos del evento." }); return; }

    // Closing an event: confirm first (show pending/reserved impact) then run atomic finalize.
    const isFinalizing = validation.data.estado === "finalizado" && Boolean(editing?.id) && editing?.estado !== "finalizado";
    if (isFinalizing && editing) {
      setSaving(true); setNotice(null);
      try {
        const [orderRows, ticketRows] = editing.id === selectedRaffleId
          ? [orders, tickets]
          : await Promise.all([getRaffleOrders(editing.id), getRaffleTickets(editing.id)]);
        const pendingOrders = orderRows.filter((o) => o.estado === "pendiente").length;
        const reservedTickets = ticketRows.filter((t) => t.estado === "reservado").length;
        setPendingFinalize({ raffleId: editing.id, draft: validation.data, title: validation.data.titulo || editing.titulo, pendingOrders, reservedTickets });
      } catch (error) {
        setNotice({ kind: "error", text: `No se pudo verificar el estado del evento antes de finalizar: ${errorMessage(error)}` });
      } finally { setSaving(false); }
      return;
    }

    setSaving(true); setNotice(null);
    try {
      const saved = await saveRaffle(validation.data, editing?.id);
      setRaffles((current) => editing ? current.map((raffle) => raffle.id === saved.id ? saved : raffle) : [saved, ...current]);
      setSelectedRaffleId(saved.id);
      setEditing(saved);
      setDraft({ ...saved, fecha_sorteo: saved.fecha_sorteo ? String(saved.fecha_sorteo).slice(0, 10) : "", hora_inicio: saved.hora_inicio ?? "", hora_fin: saved.hora_fin ?? "" });
      setExpandedEventId(saved.id);
      const deleteResults = await Promise.allSettled(pendingImageDeletes.map((url) => deleteRaffleImageFile(url)));
      const deleteFailed = deleteResults.some((result) => result.status === "rejected");
      setPendingImageDeletes([]);
      setNotice({ kind: deleteFailed ? "error" : "success", text: deleteFailed ? "Evento guardado, pero algunas imágenes reemplazadas no pudieron borrarse del bucket." : (editing ? "Evento actualizado." : "Evento creado.") });
      void loadRaffles().catch(() => undefined);
    } catch (error) {
      setNotice({ kind: "error", text: `No se pudo guardar el evento: ${errorMessage(error)}` });
    } finally { setSaving(false); }
  }

  async function confirmFinalizeRaffle() {
    if (!pendingFinalize) return;
    setFinalizing(true); setNotice(null);
    try {
      // Persist field edits first, then run atomic finalize/cleanup RPC.
      const saved = await saveRaffle({ ...pendingFinalize.draft, estado: "activo" }, pendingFinalize.raffleId);
      await finalizeRaffleSecurely(pendingFinalize.raffleId);
      const finalized: Raffle = { ...saved, estado: "finalizado" };
      setRaffles((current) => current.map((raffle) => raffle.id === finalized.id ? finalized : raffle));
      setSelectedRaffleId(finalized.id);
      setEditing(finalized);
      setDraft({ ...finalized, fecha_sorteo: finalized.fecha_sorteo ? String(finalized.fecha_sorteo).slice(0, 10) : "", hora_inicio: finalized.hora_inicio ?? "", hora_fin: finalized.hora_fin ?? "" });
      setExpandedEventId(finalized.id);
      setPendingFinalize(null);
      // keep current view (events editor) so admin sees updated state
      const deleteResults = await Promise.allSettled(pendingImageDeletes.map((url) => deleteRaffleImageFile(url)));
      const deleteFailed = deleteResults.some((result) => result.status === "rejected");
      setPendingImageDeletes([]);
      setNotice({ kind: deleteFailed ? "error" : "success", text: deleteFailed ? "Evento finalizado y limpieza aplicada, pero algunas imágenes reemplazadas no pudieron borrarse del bucket." : "Evento finalizado. Las órdenes pendientes se liberaron y los números no pagados quedaron disponibles; los pagados se mantuvieron intactos." });
      await refreshOrders(finalized.id).catch(() => undefined);
      void refreshAllOrders();
      void loadRaffles().catch(() => undefined);
    } catch (error) {
      setNotice({ kind: "error", text: `No se pudo finalizar el evento de forma segura: ${errorMessage(error)}` });
      await refreshOrders(pendingFinalize.raffleId).catch(() => undefined);
    } finally { setFinalizing(false); }
  }

  async function handleImageUpload(field: "logo_url" | "banner_agotado_url", file?: File) {
    if (!file) return;
    setUploading(field); setNotice(null);
    try {
      const publicUrl = await uploadRaffleImageFile(file);
      const previous = draft[field];
      if (previous && previous !== publicUrl) setPendingImageDeletes((current) => [...current, previous]);
      setDraft((current) => ({ ...current, [field]: publicUrl }));
      setNotice({ kind: "success", text: "Imagen cargada." });
    } catch (error) {
      setNotice({ kind: "error", text: `No se pudo subir la imagen: ${errorMessage(error)}` });
    } finally { setUploading(""); }
  }

  function handleImageRemove(field: "logo_url" | "banner_agotado_url") {
    const previous = draft[field];
    if (previous) setPendingImageDeletes((current) => [...current, previous]);
    setDraft((current) => ({ ...current, [field]: null }));
  }

  async function handleOrderAction(order: Order, action: "confirmar_pago_orden" | "liberar_orden"): Promise<boolean> {
    if (order.estado !== "pendiente") {
      setNotice({ kind: "error", text: "Esta orden ya no está pendiente. Actualiza la lista." });
      return false;
    }
    setBusyOrder(order.id); setNotice(null);
    try {
      await confirmOrReleaseOrder(action, order.id);

      if (action === "confirmar_pago_orden") {
        void fetch("/api/whatsapp/order-paid", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: order.id }),
          keepalive: true,
        }).catch(() => undefined);
      }

      setNotice({
        kind: "success",
        text: action === "confirmar_pago_orden"
          ? "Pago confirmado. La orden quedó pagada y sus boletas pasaron a vendidas."
          : "Reserva liberada. Los números quedaron disponibles de inmediato.",
      });
      await refreshOrders(order.sorteo_id);
      void refreshAllOrders();
      return true;
    } catch (error) {
      setNotice({ kind: "error", text: `No se pudo actualizar la orden: ${errorMessage(error)}` });
      await refreshOrders(order.sorteo_id).catch(() => undefined);
      return false;
    } finally { setBusyOrder(""); }
  }

  const urgentPending = useMemo(() => [...pendingActiveOrders]
    .sort((a, b) => Date.parse(a.expira_en) - Date.parse(b.expira_en))
    .slice(0, 6), [pendingActiveOrders]);

  const clientRows = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    const normalizePhoneKey = (value: string) => {
      const digits = value.replace(/\D/g, "");
      if (digits.startsWith("57") && digits.length === 12) return digits; // 57 + 10 digits
      if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
      return digits;
    };
    const map = new Map<string, { key: string; name: string; phone: string; orders: Order[]; paid: number; pending: number }>();
    for (const order of allOrders) {
      const phone = normalizePhoneKey(order.comprador_telefono);
      const key = phone || `${order.comprador_nombre.toLowerCase().trim()}|${order.comprador_telefono}`;
      const row = map.get(key) ?? { key, name: order.comprador_nombre, phone: order.comprador_telefono, orders: [], paid: 0, pending: 0 };
      row.orders.push(order);
      if (order.estado === "pagado") row.paid += Number(order.total_pagar || 0);
      if (order.estado === "pendiente") row.pending += Number(order.total_pagar || 0);
      // prefer a canonical display phone
      if (!row.phone || (row.phone.replace(/\D/g, "").length < phone.length)) row.phone = order.comprador_telefono;
      map.set(key, row);
    }
    let rows = Array.from(map.values()).map((r) => {
      const byRaffle = new Map<string, { raffleId: string; raffleName: string; items: { numbers: string[]; estado: Order["estado"]; orderId: string; createdAt: string }[] }>();
      for (const o of r.orders) {
        const raffleName = raffles.find((rf) => rf.id === o.sorteo_id)?.titulo ?? "Evento";
        const entry = byRaffle.get(o.sorteo_id) ?? { raffleId: o.sorteo_id, raffleName, items: [] };
        entry.items.push({ numbers: (o.numeros ?? []).map((n) => String(n).padStart(2, "0")), estado: o.estado, orderId: o.id, createdAt: o.created_at });
        byRaffle.set(o.sorteo_id, entry);
      }
      const raffleGroups = Array.from(byRaffle.values()).map((g) => ({
        ...g,
        items: g.items.sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
      }));
      const numbersList = Array.from(new Set(r.orders.flatMap((o) => (o.numeros ?? []).map((n) => String(n).padStart(2, "0"))))).sort();
      return {
        ...r,
        ordersCount: r.orders.length,
        total: r.paid + r.pending,
        raffleNames: raffleGroups.map((g) => g.raffleName),
        raffleGroups,
        numbersList,
        lastAt: r.orders.reduce((max, o) => (Date.parse(o.created_at) > Date.parse(max) ? o.created_at : max), r.orders[0]?.created_at ?? new Date(0).toISOString()),
      };
    });
    if (q) {
      rows = rows.filter((r) => `${r.name} ${r.phone} ${r.numbersList.join(" ")} ${r.raffleNames.join(" ")} ${r.raffleGroups.map((g)=>g.items.map(i=>i.estado).join(" ")).join(" ")}`.toLowerCase().includes(q));
    }
    rows.sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt));
    return rows;
  }, [allOrders, clientQuery, raffles]);

  if (authLoading) return <main className="admin-loading"><LoaderCircle size={23} className="spin" />Cargando panel...</main>;
  if (!isSupabaseConfigured()) return <main className="admin-auth-page"><Link className="admin-back" href="/"><ArrowLeft size={15} /> Volver a la página</Link><section className="admin-auth-box"><span className="admin-brand-mark">AA</span><p className="admin-eyebrow">PANEL PRIVADO</p><h1>Conecta Supabase<span>.</span></h1><p>Agrega las variables públicas de Supabase para administrar los eventos de {BRAND_NAME}.</p><div className="admin-setup-note">NEXT_PUBLIC_SUPABASE_URL<br />NEXT_PUBLIC_SUPABASE_ANON_KEY</div></section></main>;
  if (!identity) return <AdminLogin email={email} password={password} loading={loginLoading} error={notice?.text ?? ""} onEmailChange={setEmail} onPasswordChange={setPassword} onSubmit={(event) => void handleSignIn(event)} />;

  return <main className="admin-shell auri-fondo-claro-3d">
            <aside className="admin-sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-logo auri-3d-logo shrink-0" aria-hidden="true">AA</span>
        <div className="sidebar-brand-copy min-w-0">
          <div className="sidebar-brand-name-row">
            <b className="sidebar-brand-name">{BRAND_NAME}</b>
            <span className="sidebar-admin-badge">ADMIN</span>
          </div>
          <small className="sidebar-brand-sub">GESTIÓN</small>
        </div>
      </div>
      <div className="sidebar-label">NAVEGACIÓN</div>
      <button className={`sidebar-link ${view === "orders" ? "active" : ""}`} type="button" onClick={() => { setView("orders"); window.history.replaceState(null, "", "/admin"); }}><TrendingUp size={17} /> Operación {pendingCount > 0 && <span className="sidebar-count">{pendingCount}</span>}</button>
      <button className={`sidebar-link ${view === "clients" ? "active" : ""}`} type="button" onClick={() => { setView("clients"); void refreshAllOrders(); window.history.replaceState(null, "", "/admin/clientes"); }}><UserRound size={17} /> Clientes</button>
      <button className={`sidebar-link ${view === "raffle" ? "active" : ""}`} type="button" onClick={() => { setView("raffle"); setExpandedEventId(null); setEditing(null); setDraft({ ...emptyRaffle }); setPendingImageDeletes([]); window.history.replaceState(null, "", "/admin/eventos"); }}><ShieldCheck size={17} /> Eventos</button>
      <button className={`sidebar-link ${view === "tickets" ? "active" : ""}`} type="button" onClick={() => { setView("tickets"); setEditing(null); window.history.replaceState(null, "", "/admin/boletas"); }}><Ticket size={17} /> Boletas</button>
      <button className="sidebar-link" type="button" onClick={() => { startCreate(); window.history.replaceState(null, "", "/admin/eventos?nuevo=1"); }}><Plus size={17} /> Nuevo evento</button>
      <div className="sidebar-bottom"><Link href="/"><ArrowLeft size={15} /> Ver sitio público</Link><button type="button" onClick={() => void handleSignOut()}><LogOut size={15} /> Cerrar sesión</button></div>
    </aside>
    <section className="admin-main">
      <header className="admin-topbar"><div className="admin-breadcrumb">{BRAND_NAME.toUpperCase()} <span>/</span> {view === "clients" ? "CLIENTES" : view === "orders" ? "OPERACIÓN" : view === "tickets" ? "BOLETAS" : "EVENTOS"}</div><div className="admin-user"><span className="admin-live-pill"><Radio size={13} /> En vivo</span><span className="admin-user-dot">{identity.email?.slice(0, 1).toUpperCase() ?? "A"}</span><span>{identity.email}</span><button aria-label="Cerrar sesión" title="Cerrar sesión" onClick={() => void handleSignOut()}><LogOut size={16} /></button></div></header>
      <div className="admin-workspace">
        {notice && <div className={`admin-toast admin-notice ${notice.kind}`} role="status" aria-live="polite">
          <span className="admin-toast-icon">{notice.kind === "success" ? <Check size={16} /> : <CircleAlert size={16} />}</span>
          <div className="admin-toast-body"><strong>{notice.kind === "success" ? "Listo" : "No se pudo completar"}</strong><p>{notice.text}</p></div>
          <button type="button" className="admin-toast-close" onClick={() => setNotice(null)} aria-label="Cerrar aviso"><X size={14} /></button>
        </div>}
        {view === "orders" ? <>
          <div className="admin-page-head"><div><p className="admin-eyebrow">OPERACIÓN DIARIA · TIEMPO REAL</p><h1>Dashboard de eventos<span>.</span></h1><p className="admin-page-sub">Controla ocupación, pagos y reservas del evento seleccionado con actualización en vivo.</p></div><button className="admin-outline-button auri-3d-btn" type="button" onClick={() => void refreshOrders()} disabled={(!selectedRaffleId || (showAllRaffles && rafflesForDay.length === 0)) || loadingData}><RefreshCw size={15} className={loadingData ? "spin" : ""} /> Actualizar</button></div>

          <div className="admin-metrics-grid">
            <article className="admin-metric-card"><span>EVENTOS (FILTRO)</span><b>{rafflesForDay.length}</b><small>{selectedDay ? `Día ${selectedDay}` : "Todos los días"}</small><div className="admin-progress auri-barra-track-3d"><i className="auri-barra-fill-3d" style={{ width: `${rafflesForDay.length > 0 ? 100 : 0}%` }} /></div></article>
            <article className="admin-metric-card"><span>OCUPACIÓN (00-99)</span><b>{soldPercent}%</b><small>{ticketCounts.pagadas} pagadas · {ticketCounts.reservadas} reservadas · {ticketCounts.libres} libres</small><div className="admin-progress auri-barra-track-3d"><i className="auri-barra-fill-3d" style={{ width: `${occupiedPercent}%` }} /></div></article>
            <article className="admin-metric-card"><span>CONFIRMADO</span><b>{formatCop(paidTotal)}</b><small>{paidOrders.length} órdenes pagadas</small><div className="admin-progress auri-barra-track-3d"><i className="auri-barra-fill-3d" style={{ width: `${(paidTotal + pendingActiveTotal + pendingExpiredTotal) > 0 ? Math.round((paidTotal / (paidTotal + pendingActiveTotal + pendingExpiredTotal)) * 100) : 0}%` }} /></div></article>
            <article className="admin-metric-card"><span>PENDIENTE (VIGENTE + VENCIDA)</span><b>{formatCop(pendingActiveTotal + pendingExpiredTotal)}</b><small>{pendingActiveOrders.length} vigente(s) por confirmar ({formatCop(pendingActiveTotal)}){pendingExpiredOrders.length > 0 ? ` · ${pendingExpiredOrders.length} vencida(s) pendiente(s) (${formatCop(pendingExpiredTotal)})` : ""}</small><div className="admin-progress auri-barra-track-3d"><i className="auri-barra-fill-3d" style={{ width: `${(paidTotal + pendingActiveTotal + pendingExpiredTotal) > 0 ? Math.round(((pendingActiveTotal + pendingExpiredTotal) / (paidTotal + pendingActiveTotal + pendingExpiredTotal)) * 100) : 0}%` }} /></div></article>
          </div>

          <div className="orders-toolbar admin-day-toolbar">
            <label className="draw-picker"><CalendarDays size={14} /> DÍA
              <select value={dayFilter} onChange={(event) => setDayFilter(event.target.value as DayFilter)}>
                <option value="today">Hoy</option>
                <option value="custom">Fecha específica</option>
                <option value="all">Todos</option>
              </select>
            </label>
            {dayFilter === "custom" && <label className="draw-picker">FECHA<input type="date" value={customDay} onChange={(event) => setCustomDay(event.target.value)} /></label>}
            <label className="draw-picker">EVENTO<select value={selectedRaffleId} onChange={(event) => setSelectedRaffleId(event.target.value)} disabled={!rafflesForDay.length}><option value="">{rafflesForDay.length ? "Selecciona un evento" : "Sin eventos en este día"}</option>{rafflesForDay.map((raffle) => <option value={raffle.id} key={raffle.id}>{raffle.titulo}</option>)}</select></label>
            <label className="draw-picker admin-search-picker"><Search size={14} /> BUSCAR<input value={buyerQuery} onChange={(event) => setBuyerQuery(event.target.value)} placeholder="Nombre, teléfono o número" /></label>
            <button className="admin-primary-button compact auri-3d-btn" type="button" onClick={startCreate}><Plus size={15} /> Nuevo evento</button>
          </div>



          <div className="admin-live-grid">
            <section className="admin-live-card">
              <div className="admin-live-card-head"><h3><Clock3 size={16} /> Prioridad: reservas por vencer</h3><span>{pendingActiveOrders.length} vigentes</span></div>
              {urgentPending.length === 0 ? <p className="admin-empty-inline">No hay reservas vigentes por confirmar.</p> : <div className="admin-urgent-list">
                {urgentPending.map((order) => {
                  const left = timeLeftLabel(order.expira_en, nowMs);
                  return <div className={`admin-urgent-item ${left.urgent ? "urgent" : ""}`} key={order.id}>
                    <div className="admin-urgent-main"><b>{order.comprador_nombre}</b><span>{order.numeros.join(", ")} · {formatCop(order.total_pagar)}</span></div>
                    <div className="admin-urgent-meta"><span className={`admin-urgent-time ${left.urgent ? "urgent" : ""}`}>{left.expired ? "Vencida" : `Vence en ${left.text}`}</span></div>
                  </div>;
                })}
              </div>}
            </section>
            <section className="admin-live-card">
              <div className="admin-live-card-head"><h3><Radio size={16} /> Actividad en vivo</h3><span>Actualización automática</span></div>
              {activity.length === 0 ? <p className="admin-empty-inline">Los cambios de boletas y órdenes aparecerán aquí en tiempo real.</p> : <ul className="admin-activity-list">
                {activity.map((item) => <li key={item.id} className={`tone-${item.tone}`}><span className="dot" /><div><p>{item.text}</p><small>{new Date(item.at).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</small></div></li>)}
              </ul>}
            </section>
          </div>

          <OrdersTable orders={searchActive ? (searchResult ?? []) : orders} raffle={currentRaffle} raffles={scopedRaffles} loading={loadingData || searchLoading} busyOrder={busyOrder} search={searchActive ? "" : buyerQuery} onAction={handleOrderAction} />
          <p className="admin-table-foot"><RefreshCw size={13} /> {BRAND_FULL}. Las reservas y boletas se actualizan en tiempo real desde Supabase.</p>
        </> : view === "clients" ? <>
          <div className="admin-page-head"><div><p className="admin-eyebrow">CLIENTES</p><h1>Compradores<span>.</span></h1><p className="admin-page-sub">Busca por nombre, teléfono o número de boleta y revisa el historial de cada cliente.</p></div><button className="admin-outline-button" type="button" onClick={() => void refreshAllOrders()}><RefreshCw size={15} /> Actualizar</button></div>
          <div className="orders-toolbar admin-day-toolbar">
            <label className="draw-picker admin-search-picker"><Search size={14} /> BUSCAR CLIENTE<input value={clientQuery} onChange={(event) => setClientQuery(event.target.value)} placeholder="Nombre, teléfono o número" /></label>
            <div className="order-summary"><span className="summary-dot" /> {clientRows.length} cliente(s)</div>
          </div>
          <div className="orders-table-wrap"><table className="orders-table admin-clients-table"><thead><tr><th>CLIENTE</th><th>EVENTOS / NÚMEROS POR ORDEN</th><th>ÓRDENES</th><th>TOTAL</th><th>ÚLTIMA ACTIVIDAD</th></tr></thead><tbody>
            {clientRows.length === 0 ? <tr><td colSpan={5} className="table-message">No hay clientes para este filtro.</td></tr> : clientRows.map((row) => <tr key={row.key}>
              <td><b className="auri-texto-negro-limpio">{row.name}</b><small className="auri-telefono-negro">{row.phone}</small></td>
              <td>
                <div className="admin-client-groups">
                  {row.raffleGroups.filter((g)=>g.items.length>0).map((g) => (
                    <div className="admin-client-group" key={g.raffleId}>
                      <span className="admin-client-group-title auri-etiqueta-evento-3d">{g.raffleName}</span>
                      <div className="admin-client-group-items">
                        {g.items.filter((item) => (item.numbers?.length ?? 0) > 0 || item.orderId).map((item) => (
                          <span key={item.orderId} className={`admin-client-order-chip auri-orden-item-3d status-${item.estado}`} title={`Orden ${item.orderId.slice(0,8)} - ${item.estado}`}>
                            <span className="admin-client-order-nums auri-numero-boleta-visible">{item.numbers.length ? item.numbers.join(", ") : "Sin números"}</span>
                            <small className="auri-texto-negro-limpio">{item.estado === "pagado" ? "PAGADA" : item.estado === "pendiente" ? "RESERVADA" : "EXPIRADA"}</small>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </td>
              <td>{row.ordersCount}<small className="admin-client-sub">{row.raffleGroups.length} evento(s)</small></td>
              <td className="amount-cell">{formatCop(row.total)}<small className="admin-client-sub">Pagado {formatCop(row.paid)}</small></td>
              <td className="date-cell">{new Date(row.lastAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}</td>
            </tr>)}
          </tbody></table></div>
        </> : view === "tickets" ? <AdminTicketInventory /> : (() => {
          const q = eventSearch.trim().toLowerCase();
          const filteredEvents = raffles.filter((r) => {
            if (eventStatusFilter !== "all" && r.estado !== eventStatusFilter) return false;
            if (!q) return true;
            return `${r.titulo} ${r.loteria_hora ?? ""} ${r.premio_descripcion ?? ""}`.toLowerCase().includes(q);
          });
          const totalCount = raffles.length;
          const activeCount = raffles.filter((r) => r.estado === "activo").length;
          const finishedCount = raffles.filter((r) => r.estado === "finalizado").length;
          return <>
            <div className="admin-page-head"><div><p className="admin-eyebrow">GESTIÓN DE EVENTOS</p><h1>Eventos<span>.</span></h1><p className="admin-page-sub">Todos los eventos (activos y finalizados) desde la base de datos. Busca, filtra y edita cada uno en su tarjeta.</p></div><button className="admin-primary-button compact" type="button" onClick={startCreate}><Plus size={15} /> Nuevo evento</button></div>

            <div className="admin-metrics-grid admin-event-counters">
              <article className="admin-metric-card"><span>TOTAL</span><b>{totalCount}</b><small>Eventos en base de datos</small></article>
              <article className="admin-metric-card"><span>ACTIVOS</span><b>{activeCount}</b><small>Visibles para venta</small></article>
              <article className="admin-metric-card"><span>FINALIZADOS</span><b>{finishedCount}</b><small>Cerrados</small></article>
            </div>

            <div className="orders-toolbar admin-day-toolbar admin-event-toolbar">
              <label className="draw-picker admin-search-picker"><Search size={14} /> BUSCAR<input value={eventSearch} onChange={(event) => setEventSearch(event.target.value)} placeholder="Nombre del evento o lotería..." /></label>
              <div className="admin-filter-chips">
                <button type="button" className={`admin-chip ${eventStatusFilter === "all" ? "active" : ""}`} onClick={() => setEventStatusFilter("all")}>Todos ({totalCount})</button>
                <button type="button" className={`admin-chip ${eventStatusFilter === "activo" ? "active" : ""}`} onClick={() => setEventStatusFilter("activo")}>Activos ({activeCount})</button>
                <button type="button" className={`admin-chip ${eventStatusFilter === "finalizado" ? "active" : ""}`} onClick={() => setEventStatusFilter("finalizado")}>Finalizados ({finishedCount})</button>
              </div>
            </div>

            {expandedEventId === "new" && <article className="event-card is-open is-new">
              <div className="event-card-head" role="button" tabIndex={0} onClick={() => { setExpandedEventId(null); setEditing(null); setDraft({ ...emptyRaffle }); setPendingImageDeletes([]); }} onKeyDown={(e)=>{ if(e.key==='Enter'||e.key===' ') { e.preventDefault(); setExpandedEventId(null); setEditing(null); setDraft({ ...emptyRaffle }); setPendingImageDeletes([]); } }}>
                <div className="event-card-main">
                  <div className="event-card-badges"><span className="event-pill is-new-pill">Nuevo evento</span></div>
                  <h3 className="event-card-title">Crear nuevo evento</h3>
                  <p className="event-card-meta">Completa la información y guarda para publicarlo.</p>
                </div>
                <button type="button" className="event-card-toggle" aria-label="Cerrar"><span>Plegar</span><ChevronDown size={16} className="event-chevron open" /></button>
              </div>
              <div className="event-card-body" style={{ maxHeight: 4000, opacity: 1 }}>
                <div className="event-card-body-inner">
                  <RaffleEditor key="new-raffle" editing={false} draft={draft} saving={saving} uploading={uploading} onDraftChange={setDraft} onSubmit={(event) => void submitRaffle(event)} onUpload={(field, file) => void handleImageUpload(field, file)} onRemoveImage={handleImageRemove} onBack={() => { setExpandedEventId(null); setEditing(null); setDraft({ ...emptyRaffle }); setPendingImageDeletes([]); }} embedded />
                </div>
              </div>
            </article>}

            <div className="admin-events-list">
              {filteredEvents.length === 0 ? <div className="admin-empty-inline">No hay eventos para este filtro.</div> : filteredEvents.map((r) => {
                const open = expandedEventId === r.id;
                const isActive = r.estado === "activo";
                return <article key={r.id} className={`event-card ${open ? "is-open" : ""} ${isActive ? "state-active" : "state-finalizado"}`}>
                  <div className="event-card-head" role="button" tabIndex={0} onClick={() => {
                    if (open) { setExpandedEventId(null); setEditing(null); return; }
                    setExpandedEventId(r.id); setEditing(r); setDraft({ ...r, fecha_sorteo: r.fecha_sorteo ? String(r.fecha_sorteo).slice(0, 10) : "", hora_inicio: r.hora_inicio ?? "", hora_fin: r.hora_fin ?? "" }); setPendingImageDeletes([]); setNotice(null);
                  }} onKeyDown={(e)=>{ if(e.key==='Enter'||e.key===' ') { e.preventDefault(); if (open) { setExpandedEventId(null); setEditing(null); return; } setExpandedEventId(r.id); setEditing(r); setDraft({ ...r, fecha_sorteo: r.fecha_sorteo ? String(r.fecha_sorteo).slice(0, 10) : "", hora_inicio: r.hora_inicio ?? "", hora_fin: r.hora_fin ?? "" }); setPendingImageDeletes([]); setNotice(null); } }}>
                    <div className="event-card-main">
                      <div className="event-card-badges">
                        <span className={`event-pill ${isActive ? "is-active" : "is-finished"}`}><span className="event-pill-dot" />{isActive ? "Activo" : "Finalizado"}</span>
                        <span className={`event-pill ${r.tipo_premio === "fisico" ? "is-physical" : "is-money"}`}>{r.tipo_premio === "fisico" ? "Premio físico" : "Dinero"}</span>
                      </div>
                      <h3 className="event-card-title">{r.titulo}</h3>
                      <p className="event-card-meta"><span>{formatScheduleLabel(r)}</span><span className="event-meta-sep">·</span><span>{formatCop(Number(r.precio_numero))} por número</span></p>
                    </div>
                    <button type="button" className="event-card-toggle" aria-label={open ? "Plegar" : "Editar"} onClick={(e)=>{ e.stopPropagation(); if (open) { setExpandedEventId(null); setEditing(null); return; } setExpandedEventId(r.id); setEditing(r); setDraft({ ...r, fecha_sorteo: r.fecha_sorteo ? String(r.fecha_sorteo).slice(0, 10) : "", hora_inicio: r.hora_inicio ?? "", hora_fin: r.hora_fin ?? "" }); setPendingImageDeletes([]); setNotice(null); }}>
                      <span>{open ? "Plegar" : "Editar"}</span>
                      <ChevronDown size={16} className={`event-chevron ${open ? "open" : ""}`} />
                    </button>
                  </div>
                  <div className={`event-card-body ${open ? "open" : ""}`} aria-hidden={!open} style={{ maxHeight: open ? 6000 : 0, opacity: open ? 1 : 0 }}>
                    <div className="event-card-body-inner">
                      {open && <RaffleEditor key={r.id} editing={true} draft={draft} saving={saving} uploading={uploading} onDraftChange={setDraft} onSubmit={(event) => void submitRaffle(event)} onUpload={(field, file) => void handleImageUpload(field, file)} onRemoveImage={handleImageRemove} onBack={() => { setExpandedEventId(null); setEditing(null); }} embedded />}
                    </div>
                  </div>
                </article>;
              })}
            </div>
          </>;
        })()}
      </div>
    </section>
    {pendingFinalize && <div className="admin-release-overlay" role="dialog" aria-modal="true" aria-label="Confirmar cierre de evento" onClick={() => { if (!finalizing) setPendingFinalize(null); }}>
      <section className="admin-release-modal admin-release-modal--confirm admin-finalize-modal" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="admin-modal-close admin-modal-close--floating" disabled={finalizing} onClick={() => { if (!finalizing) setPendingFinalize(null); }} aria-label="Cerrar"><X size={18} /></button>
        <div className="admin-confirm-emblem admin-confirm-emblem--finalize" aria-hidden="true"><ShieldCheck size={22} /></div>
        <p className="admin-eyebrow admin-confirm-eyebrow">FINALIZAR EVENTO</p>
        <h3 className="admin-confirm-title">Confirmar cierre seguro<span>.</span></h3>
        <p className="admin-confirm-copy">Solo los números con pago confirmado entrarán en juego. Los no pagados se liberarán automáticamente.</p>

        <div className="admin-finalize-summary">
          <div className="admin-finalize-summary-item">
            <span className="admin-finalize-summary-label">Evento</span>
            <strong className="admin-finalize-summary-value">{pendingFinalize.title}</strong>
          </div>
          <div className="admin-finalize-summary-item">
            <span className="admin-finalize-summary-label">Órdenes pendientes</span>
            <strong className="admin-finalize-summary-value is-number">{pendingFinalize.pendingOrders}</strong>
          </div>
          <div className="admin-finalize-summary-item">
            <span className="admin-finalize-summary-label">Boletas reservadas (sin pago)</span>
            <strong className="admin-finalize-summary-value is-number">{pendingFinalize.reservedTickets}</strong>
          </div>
        </div>

        <div className={`admin-finalize-note ${(pendingFinalize.pendingOrders > 0 || pendingFinalize.reservedTickets > 0) ? "is-warning" : "is-clean"}`}>
          {pendingFinalize.pendingOrders > 0 || pendingFinalize.reservedTickets > 0
            ? <p><b>Se aplicará limpieza automática:</b> {pendingFinalize.pendingOrders} orden(es) pendiente(s) pasarán a <b>expirada/liberada</b> y {pendingFinalize.reservedTickets} boleta(s) reservada(s) volverán a <b>libre</b>. Las boletas pagadas quedarán intactas.</p>
            : <p>No hay órdenes pendientes ni boletas reservadas sin pago. El evento se marcará como finalizado.</p>}
        </div>

        <div className="admin-release-actions admin-release-actions--center">
          <button type="button" className="admin-outline-button" disabled={finalizing} onClick={() => setPendingFinalize(null)}>Cancelar</button>
          <button type="button" className="admin-primary-button admin-finalize-confirm-btn" disabled={finalizing} onClick={() => void confirmFinalizeRaffle()}>{finalizing ? <><LoaderCircle size={15} className="spin" /> Finalizando...</> : "Sí, finalizar evento"}</button>
        </div>
      </section>
    </div>}
  </main>;
}

















