import type { Order, Raffle, RaffleDraft, Ticket } from "@/domain/entities/raffle";
import { DEFAULT_RULES_TEXT } from "@/domain/entities/raffle";
import type { SupabaseDatabaseClient } from "@/infrastructure/supabase/database.types";
import { formatTicketNumber, parseTicketNumber } from "@/domain/rules/raffle-rules";

function normalizeRaffle(row: Record<string, unknown>): Raffle {
  const rawTipo = row.tipo_premio;
  const tipo_premio = rawTipo === "fisico" ? "fisico" : "dinero";
  const premio_descripcion = typeof row.premio_descripcion === "string" ? row.premio_descripcion : "";
  const reglas_texto = typeof row.reglas_texto === "string" && row.reglas_texto.trim() ? row.reglas_texto : DEFAULT_RULES_TEXT;
  const rawFecha = row.fecha_sorteo;
  const fecha_sorteo = typeof rawFecha === "string" && /^\d{4}-\d{2}-\d{2}/.test(rawFecha)
    ? rawFecha.slice(0, 10)
    : null;
  return {
    id: String(row.id),
    titulo: String(row.titulo ?? ""),
    tipo_premio,
    premio_descripcion,
    loteria_hora: String(row.loteria_hora ?? ""),
    fecha_sorteo,
    hora_inicio: typeof row.hora_inicio === "string" ? row.hora_inicio : null,
    hora_fin: typeof row.hora_fin === "string" ? row.hora_fin : null,
    precio_numero: Number(row.precio_numero ?? 0),
    max_por_persona: Number(row.max_por_persona ?? 20),
    premio_total: Number(row.premio_total ?? 0),
    premio_mayor: Number(row.premio_mayor ?? 0),
    premio_medio: Number(row.premio_medio ?? 0),
    premio_primeras: Number(row.premio_primeras ?? 0),
    nequi_numero: String(row.nequi_numero ?? ""),
    nequi_titular: String(row.nequi_titular ?? ""),
    whatsapp_admin: String(row.whatsapp_admin ?? ""),
    estado: row.estado === "finalizado" ? "finalizado" : "activo",
    logo_url: typeof row.logo_url === "string" ? row.logo_url : null,
    banner_agotado_url: typeof row.banner_agotado_url === "string" ? row.banner_agotado_url : null,
    reglas_texto,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

async function insertOrUpdateRaffle(
  client: SupabaseDatabaseClient,
  payload: Record<string, unknown>,
  raffleId?: string,
): Promise<Raffle> {
  const run = (body: Record<string, unknown>) => raffleId
    ? client.from("sorteos").update(body as never).eq("id", raffleId).select("*").single()
    : client.from("sorteos").insert(body as never).select("*").single();

  let result = await run(payload);
  if (result.error) {
    const message = `${result.error.message} ${result.error.details ?? ""}`.toLowerCase();
    const optionalMissing = ["tipo_premio", "premio_descripcion", "reglas_texto", "fecha_sorteo", "hora_inicio", "hora_fin"].filter((key) => key in payload && message.includes(key));
    if (optionalMissing.length > 0) {
      const fallback = { ...payload };
      for (const key of optionalMissing) delete fallback[key];
      result = await run(fallback);
    }
  }
  if (result.error) throw result.error;
  return normalizeRaffle(result.data as unknown as Record<string, unknown>);
}

export async function listActiveRaffles(client: SupabaseDatabaseClient): Promise<Raffle[]> {
  const { data, error } = await client.from("sorteos").select("*").eq("estado", "activo");
  if (error) throw error;
  return (data ?? []).map((row) => normalizeRaffle(row as unknown as Record<string, unknown>));
}

export async function listRaffles(client: SupabaseDatabaseClient): Promise<Raffle[]> {
  const { data, error } = await client.from("sorteos").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => normalizeRaffle(row as unknown as Record<string, unknown>));
}

export async function listTickets(client: SupabaseDatabaseClient, raffleId: string): Promise<Ticket[]> {
  const { data, error } = await client.from("boletas").select("*").eq("sorteo_id", raffleId);
  if (error) throw error;
  return (data ?? []).flatMap((row) => {
    const number = parseTicketNumber(row.numero);
    if (number === null) return [];
    return [{ ...row, numero: formatTicketNumber(number) }];
  });
}

export async function listOrders(client: SupabaseDatabaseClient, raffleId: string): Promise<Order[]> {
  const { data, error } = await client.from("ordenes").select("*").eq("sorteo_id", raffleId).order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
export async function listAllOrders(client: SupabaseDatabaseClient): Promise<Order[]> {
  const { data, error } = await client.from("ordenes").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function searchOrdersByText(client: SupabaseDatabaseClient, text: string): Promise<Order[]> {
  const pattern = text.trim().replace(/[(),*%]/g, "");
  if (!pattern) return [];
  // PostgREST `or` syntax: ilike wildcards are `*` in this form.
  const { data, error } = await client.from("ordenes").select("*").or(`comprador_nombre.ilike.*${pattern}*,comprador_telefono.ilike.*${pattern}*`).order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function searchOrdersByNumber(client: SupabaseDatabaseClient, number: string, raffleId?: string | null): Promise<Order[]> {
  let ticketQuery = client.from("boletas").select("*");
  if (raffleId) ticketQuery = ticketQuery.eq("sorteo_id", raffleId);
  const { data: ticketData, error: ticketError } = await ticketQuery;
  if (ticketError) throw ticketError;
  const tickets = (ticketData ?? []).filter((row) => parseTicketNumber(row.numero) === Number(number));
  if (tickets.length === 0) return [];
  const orderIds = tickets.map((row) => row.orden_id).filter((id): id is string => typeof id === "string" && id.length > 0);
  if (orderIds.length === 0) return [];
  const { data: orderData, error: orderError } = await client.from("ordenes").select("*").in("id", orderIds);
  if (orderError) throw orderError;
  return orderData ?? [];
}

export function watchRaffle(client: SupabaseDatabaseClient, raffleId: string, onTickets: () => void, onRaffle: () => void): () => void {
  const channel = client
    .channel(`raffle-${raffleId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "boletas", filter: `sorteo_id=eq.${raffleId}` }, onTickets)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "sorteos", filter: `id=eq.${raffleId}` }, onRaffle)
    .subscribe();
  return () => { void client.removeChannel(channel); };
}

export function watchRaffleAdmin(client: SupabaseDatabaseClient, raffleId: string, handlers: { onTickets?: () => void; onOrders?: () => void; onRaffle?: () => void }): () => void {
  const channel = client.channel(`admin-raffle-${raffleId}`);
  channel.on("postgres_changes", { event: "*", schema: "public", table: "boletas", filter: `sorteo_id=eq.${raffleId}` }, () => handlers.onTickets?.());
  channel.on("postgres_changes", { event: "*", schema: "public", table: "ordenes", filter: `sorteo_id=eq.${raffleId}` }, () => handlers.onOrders?.());
  channel.on("postgres_changes", { event: "*", schema: "public", table: "sorteos", filter: `id=eq.${raffleId}` }, () => handlers.onRaffle?.());
  channel.subscribe();
  return () => { void client.removeChannel(channel); };
}

export function watchAllRaffles(client: SupabaseDatabaseClient, onChange: () => void): () => void {
  const channel = client
    .channel("admin-all-raffles")
    .on("postgres_changes", { event: "*", schema: "public", table: "sorteos" }, onChange)
    .subscribe();
  return () => { void client.removeChannel(channel); };
}

export async function createReservation(client: SupabaseDatabaseClient, input: {
  raffleId: string;
  numbers: string[];
  buyerName: string;
  buyerPhone: string;
}): Promise<{ orderId: string; expiresAt?: string }> {
  const { data, error } = await client.rpc("reservar_numeros", {
    p_sorteo_id: input.raffleId,
    p_nombre: input.buyerName.trim(),
    p_telefono: input.buyerPhone.replace(/\D/g, ""),
    p_numeros: input.numbers,
  });
  if (error) throw error;
  const { data: order } = await client.from("ordenes").select("expira_en").eq("id", data).maybeSingle();
  return { orderId: data, expiresAt: order?.expira_en };
}

export async function persistRaffle(client: SupabaseDatabaseClient, draft: RaffleDraft, raffleId?: string): Promise<Raffle> {
  const payload = {
    titulo: draft.titulo.trim(),
    tipo_premio: draft.tipo_premio,
    premio_descripcion: draft.premio_descripcion.trim(),
    loteria_hora: draft.loteria_hora.trim(),
    fecha_sorteo: draft.fecha_sorteo || null,
    hora_inicio: draft.hora_inicio || null,
    hora_fin: draft.hora_fin || null,
    precio_numero: Number(draft.precio_numero),
    max_por_persona: Number(draft.max_por_persona),
    premio_total: Number(draft.premio_total),
    premio_mayor: Number(draft.premio_mayor),
    premio_medio: Number(draft.premio_medio),
    premio_primeras: Number(draft.premio_primeras),
    nequi_numero: draft.nequi_numero.trim(),
    nequi_titular: draft.nequi_titular.trim(),
    whatsapp_admin: draft.whatsapp_admin.trim(),
    estado: draft.estado,
    logo_url: draft.logo_url,
    banner_agotado_url: draft.banner_agotado_url,
    reglas_texto: draft.reglas_texto.trim() || DEFAULT_RULES_TEXT,
  };
  return insertOrUpdateRaffle(client, payload, raffleId);
}

export async function executeOrderAction(client: SupabaseDatabaseClient, action: "confirmar_pago_orden" | "liberar_orden", orderId: string): Promise<void> {
  const { error } = await client.rpc(action, { p_orden_id: orderId });
  if (error) throw error;
}




export async function finalizeRaffleSecurely(client: SupabaseDatabaseClient, raffleId: string): Promise<void> {
  const { error } = await client.rpc("finalizar_sorteo_seguro", { p_sorteo_id: raffleId });
  if (error) throw error;
}
