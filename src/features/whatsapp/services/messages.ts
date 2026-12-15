import type { Order, Raffle } from "@/domain/entities/raffle";
import { formatCop } from "@/lib/formatters";
import { BRAND_NAME, getPrizeLabel } from "@/lib/brand";

export const DEFAULT_AURA_WHATSAPP = "3122325549";
export const DEFAULT_AURA_TITULAR = "AURA ARGUMEDO";

export function normalizeWhatsappNumber(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("57") && digits.length === 12) return digits;
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  return digits;
}

export function buildWhatsappUrl(destination: string, message: string): string {
  return `https://wa.me/${normalizeWhatsappNumber(destination)}?text=${encodeURIComponent(message)}`;
}

export async function copyWhatsappMessage(message: string): Promise<void> {
  if (!navigator.clipboard?.writeText) throw new Error("El navegador no permite copiar automáticamente. Selecciona y copia el mensaje.");
  await navigator.clipboard.writeText(message);
}

export function formatReservationMessage(input: {
  raffle: Raffle;
  numbers: number[];
  total: number;
  buyerName: string;
  buyerPhone: string;
  orderId?: string;
  expiresAt?: string | null;
}): string {
  const { raffle, numbers, total, buyerName, buyerPhone, orderId, expiresAt } = input;
  const prize = getPrizeLabel(raffle);
  return [
    `Hola ${BRAND_NAME}, quiero confirmar mi reserva.`,
    `Evento: *${raffle.titulo}*`,
    `Tipo de premio: ${raffle.tipo_premio === "fisico" ? "Físico" : "Dinero"} (${prize})`,
    raffle.loteria_hora ? `Lotería en juego: ${raffle.loteria_hora}` : "",
    `Números: *${numbers.map((number) => String(number).padStart(2, "0")).join(", ")}*`,
    `Cantidad: ${numbers.length} ${numbers.length === 1 ? "boleta" : "boletas"}`,
    `Total a pagar: *${formatCop(total)}*`,
    `Nequi: ${raffle.nequi_numero} · Titular: ${raffle.nequi_titular}`,
    `Comprador: ${buyerName.trim()}`,
    `WhatsApp comprador: ${buyerPhone.replace(/\D/g, "")}`,
    orderId ? `Referencia de orden: ${orderId}` : "",
    expiresAt ? `Reserva válida hasta: ${new Date(expiresAt).toLocaleString("es-CO")}` : "",
    "Quedo atenta/o a la confirmación. ¡Gracias!",
  ].filter(Boolean).join("\n");
}

export function formatOrderFollowupMessage(order: Order, raffleTitle: string): string {
  const isPaid = order.estado === "pagado";
  return [
    `Hola ${order.comprador_nombre}, te contacto de ${BRAND_NAME} por tu reserva de *${raffleTitle}*.`,
    `Números: ${order.numeros.join(", ")}.`,
    `Total: ${formatCop(order.total_pagar)}.`,
    isPaid ? "Tu pago y tus números ya están confirmados. ¡Mucha suerte!" : "Cuando realices el pago por Nequi, envíame el comprobante para confirmar tus números.",
  ].join("\n");
}

export function formatOrderReleaseMessage(order: Order, raffleTitle: string): string {
  return [
    `Hola ${order.comprador_nombre}, te saluda ${BRAND_NAME}.`,
    `Con mucho respeto te informamos que tu reserva para el evento *${raffleTitle}* (números: ${order.numeros.join(", ")} | total: ${formatCop(order.total_pagar)}) fue liberada/rechazada porque no se alcanzó a registrar o confirmar el pago a tiempo.`,
    "Los números de esa reserva quedaron disponibles nuevamente para otros participantes.",
    "Si aún deseas participar, con gusto puedes ingresar otra vez a la página y realizar una nueva reserva con los números que estén disponibles en ese momento.",
    "Quedamos atentos si necesitas ayuda. ¡Gracias por tu comprensión!",
  ].join("\n");
}
export function formatPaymentProofMessage(input: { raffle: Raffle; numbers: number[]; total: number; buyerName: string; buyerPhone: string; orderId: string }): string {
  const prize = getPrizeLabel(input.raffle);
  return [
    `Hola ${BRAND_NAME}, ya realicé el pago de mi reserva.`,
    `Evento: *${input.raffle.titulo}*`,
    `Premio: ${prize}`,
    input.raffle.loteria_hora ? `Lotería en juego: ${input.raffle.loteria_hora}` : "",
    `Números: ${input.numbers.map((number) => String(number).padStart(2, "0")).join(", ")}.`,
    `Valor transferido: ${formatCop(input.total)}.`,
    `Comprador: ${input.buyerName}.`,
    `WhatsApp comprador: ${input.buyerPhone.replace(/\D/g, "")}.`,
    `Referencia: ${input.orderId}.`,
    "Adjunto el comprobante de Nequi. Quedo atento/a a la verificación y confirmación final.",
  ].join("\n");
}



export function formatPaymentConfirmedMessage(input: {
  raffle: Raffle;
  order: Pick<Order, "comprador_nombre" | "numeros" | "total_pagar" | "id">;
}): string {
  const prize = getPrizeLabel(input.raffle);
  const numbers = input.order.numeros.map((n) => String(n).padStart(2, "0")).join(", ");
  return [
    "🎉✨ *¡Pago confirmado!* ✨🎉",
    "",
    `Hola *${input.order.comprador_nombre}*, ya verificamos tu pago para *${input.raffle.titulo}*. 🍀🎟️`,
    "",
    "📌 *Detalles de tu orden:*",
    `• *Números:* ${numbers}`,
    `• *Total pagado:* ${formatCop(Number(input.order.total_pagar))}`,
    `• *Premio:* ${prize}`,
    input.raffle.loteria_hora ? `• *Lotería / horario:* ${input.raffle.loteria_hora}` : "",
    `• *Orden:* #${input.order.id}`,
    "",
    `¡Mucho éxito en el sorteo! Guarda este mensaje como comprobante. 🙌🏆`,
  ].filter(Boolean).join("\n");
}

export function formatReservationExpiredMessage(input: {
  raffle: Raffle;
  order: Pick<Order, "comprador_nombre" | "numeros" | "total_pagar" | "id">;
}): string {
  const prize = getPrizeLabel(input.raffle);
  const numbers = input.order.numeros.map((n) => String(n).padStart(2, "0")).join(", ");
  return [
    "⏰⚠️ *Tiempo de reserva agotado (15 min)* ⚠️⏰",
    "",
    `Hola *${input.order.comprador_nombre}*, el tiempo límite de *15 minutos* para completar el pago de tu reserva en *${input.raffle.titulo}* ha vencido. ⏳`,
    "",
    "📌 *Resumen de la reserva:*",
    `• *Números:* ${numbers}`,
    `• *Total:* ${formatCop(Number(input.order.total_pagar))}`,
    `• *Premio:* ${prize}`,
    input.raffle.loteria_hora ? `• *Lotería / horario:* ${input.raffle.loteria_hora}` : "",
    `• *Orden:* #${input.order.id}`,
    "",
    "Si aún deseas participar, ingresa nuevamente y realiza una nueva reserva mientras haya números disponibles. 🎟️✨",
  ].filter(Boolean).join("\n");
}
