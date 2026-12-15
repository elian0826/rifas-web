import { getSupabaseAdminClient } from "@/infrastructure/supabase/admin-client";
import { sendWhatsAppMessage } from "@/infrastructure/whatsapp/client";
import { formatPaymentConfirmedMessage, formatReservationExpiredMessage } from "@/features/whatsapp/services/messages";

type OrderRow = {
  id: string;
  sorteo_id: string;
  comprador_nombre: string;
  comprador_telefono: string;
  numeros: string[];
  total_pagar: number;
  estado: "pendiente" | "pagado" | "expirado";
  expira_en: string;
  notificado_pagado_at: string | null;
  notificado_vencimiento_at: string | null;
  created_at: string;
};

type RaffleRow = {
  id: string;
  titulo: string;
  tipo_premio: "dinero" | "fisico";
  premio_mayor: number | null;
  premio_medio: number | null;
  premio_primeras: number | null;
  premio_descripcion: string | null;
  premio_total: number | null;
  loteria_hora: string | null;
  precio_numero: number;
};

type NotificationType = "pago_confirmado" | "reserva_vencida";

const ORDER_SELECT = "id,sorteo_id,comprador_nombre,comprador_telefono,numeros,total_pagar,estado,expira_en,notificado_pagado_at,notificado_vencimiento_at,created_at";
const RAFFLE_SELECT = "id,titulo,tipo_premio,premio_mayor,premio_medio,premio_primeras,premio_descripcion,premio_total,loteria_hora,precio_numero";

function asOrder(row: any): OrderRow {
  return {
    ...row,
    numeros: Array.isArray(row?.numeros) ? row.numeros.map((n: unknown) => String(n).padStart(2, "0")) : [],
    total_pagar: Number(row?.total_pagar ?? 0),
  } as OrderRow;
}

async function logNotification(params: {
  admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>;
  order: OrderRow;
  tipo: NotificationType;
  estado: "sent" | "skipped" | "error";
  provider?: string;
  detalle?: string;
  payload?: Record<string, unknown>;
}) {
  const { admin, order, tipo, estado, provider, detalle, payload } = params;
  await (admin as any).from("whatsapp_notifications").insert({
    order_id: order.id,
    sorteo_id: order.sorteo_id,
    tipo,
    telefono: order.comprador_telefono,
    payload: payload ?? {},
    estado,
    provider: provider ?? null,
    detalle: detalle ?? null,
    sent_at: estado === "sent" ? new Date().toISOString() : null,
  });
}

async function markFlag(admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>, orderId: string, field: "notificado_pagado_at" | "notificado_vencimiento_at") {
  await (admin as any).from("ordenes").update({ [field]: new Date().toISOString() }).eq("id", orderId).is(field, null);
}

async function getOrderAndRaffle(admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>, orderId: string) {
  const { data: orderData, error: orderError } = await (admin as any).from("ordenes").select(ORDER_SELECT).eq("id", orderId).maybeSingle();
  if (orderError) throw orderError;
  if (!orderData) return null;
  const order = asOrder(orderData);
  const { data: raffleData, error: raffleError } = await (admin as any).from("sorteos").select(RAFFLE_SELECT).eq("id", order.sorteo_id).maybeSingle();
  if (raffleError) throw raffleError;
  if (!raffleData) return null;
  return { order, raffle: raffleData as RaffleRow };
}

export async function notifyOrderPaid(orderId: string) {
  const admin = getSupabaseAdminClient();
  if (!admin) return { ok: false as const, skipped: true, reason: "SUPABASE_SERVICE_ROLE_KEY no configurada en el servidor." };

  const found = await getOrderAndRaffle(admin, orderId);
  if (!found) return { ok: false as const, skipped: true, reason: "Orden o sorteo no encontrado." };
  const { order, raffle } = found;

  if (order.estado !== "pagado") return { ok: true as const, skipped: true, reason: "La orden no está pagada." };
  if (order.notificado_pagado_at) return { ok: true as const, skipped: true, reason: "Ya se notificó el pago." };

  // Dedupe guard: if a sent log exists, mark flag and skip.
  const { data: existing } = await (admin as any).from("whatsapp_notifications").select("id").eq("order_id", order.id).eq("tipo", "pago_confirmado").eq("estado", "sent").maybeSingle();
  if (existing) {
    await markFlag(admin, order.id, "notificado_pagado_at");
    return { ok: true as const, skipped: true, reason: "Ya existía notificación enviada." };
  }

  const message = formatPaymentConfirmedMessage({ raffle: raffle as any, order });
  const result = await sendWhatsAppMessage({ to: order.comprador_telefono, message, dedupeKey: `pago_confirmado:${order.id}` });

  await logNotification({
    admin,
    order,
    tipo: "pago_confirmado",
    estado: result.status,
    provider: result.provider,
    detalle: result.detail,
    payload: { raffle: raffle.titulo, numeros: order.numeros, total: order.total_pagar, loteria_hora: raffle.loteria_hora },
  });

  if (result.ok && result.status === "sent") {
    await markFlag(admin, order.id, "notificado_pagado_at");
  }

  return { ok: result.ok, skipped: result.status === "skipped", status: result.status, provider: result.provider, detail: result.detail };
}

export async function notifyExpiredReservations(options?: { limit?: number }) {
  const admin = getSupabaseAdminClient();
  if (!admin) return { ok: false as const, skipped: true, reason: "SUPABASE_SERVICE_ROLE_KEY no configurada en el servidor.", processed: 0, released: 0 };

  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);
  const nowIso = new Date().toISOString();

  // 1) Notify pending orders that already expired (before releasing them).
  const { data: rows, error } = await (admin as any)
    .from("ordenes")
    .select(ORDER_SELECT)
    .eq("estado", "pendiente")
    .lt("expira_en", nowIso)
    .is("notificado_vencimiento_at", null)
    .order("expira_en", { ascending: true })
    .limit(limit);

  if (error) throw error;
  const orders = (rows ?? []).map(asOrder);
  const results: Array<{ orderId: string; status: string; detail?: string }> = [];

  for (const order of orders) {
    // double-check: skip if sent log exists
    const { data: existing } = await (admin as any).from("whatsapp_notifications").select("id").eq("order_id", order.id).eq("tipo", "reserva_vencida").eq("estado", "sent").maybeSingle();
    if (existing) {
      await markFlag(admin, order.id, "notificado_vencimiento_at");
      results.push({ orderId: order.id, status: "skipped", detail: "Ya existía notificación enviada." });
      continue;
    }

    const { data: raffleData } = await (admin as any).from("sorteos").select(RAFFLE_SELECT).eq("id", order.sorteo_id).maybeSingle();
    if (!raffleData) {
      results.push({ orderId: order.id, status: "error", detail: "Sorteo no encontrado." });
      continue;
    }
    const raffle = raffleData as RaffleRow;
    const message = formatReservationExpiredMessage({ raffle: raffle as any, order });
    const result = await sendWhatsAppMessage({ to: order.comprador_telefono, message, dedupeKey: `reserva_vencida:${order.id}` });

    await logNotification({
      admin,
      order,
      tipo: "reserva_vencida",
      estado: result.status,
      provider: result.provider,
      detalle: result.detail,
      payload: { raffle: raffle.titulo, numeros: order.numeros, total: order.total_pagar, loteria_hora: raffle.loteria_hora, expira_en: order.expira_en },
    });

    if (result.ok && result.status === "sent") {
      await markFlag(admin, order.id, "notificado_vencimiento_at");
    }
    results.push({ orderId: order.id, status: result.status, detail: result.detail });
  }

  // 2) Release expired pending orders so numbers become available (idempotent DB function).
  // This also releases any expired pending orders that were already notified.
  let released = 0;
  const { data: releasedRows, error: releaseError } = await (admin as any).rpc("liberar_ordenes_vencidas", { p_limit: limit });
  if (!releaseError) {
    released = Array.isArray(releasedRows) ? releasedRows.length : 0;
  }
  // If RPC doesn't exist yet, keep notification result (non-breaking); caller sees releaseError in detail.
  const releaseDetail = releaseError ? (releaseError.message || "No se pudo ejecutar liberar_ordenes_vencidas") : undefined;

  return { ok: true as const, skipped: false, processed: orders.length, released, results, ...(releaseDetail ? { releaseWarning: releaseDetail } : {}) };
}
