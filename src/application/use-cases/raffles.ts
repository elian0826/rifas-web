import type { BuyerDetails, Order, Raffle, RaffleDraft, Ticket } from "@/domain/entities/raffle";
import { getBrowserSupabase } from "@/infrastructure/supabase/client";
import * as raffleRepository from "@/infrastructure/supabase/repositories/raffle.repository";
import { removeRaffleImage, uploadRaffleImage } from "@/infrastructure/supabase/storage/raffle-images";
import { raffleDraftSchema, reservationSchema, orderIdSchema } from "@/domain/rules/schemas";

function requireClient() {
  const client = getBrowserSupabase();
  if (!client) throw new Error("Faltan las variables públicas de Supabase.");
  return client;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function getActiveRaffles(): Promise<Raffle[]> {
  return raffleRepository.listActiveRaffles(requireClient());
}

export function getRaffles(): Promise<Raffle[]> {
  return raffleRepository.listRaffles(requireClient());
}

export function getRaffleTickets(raffleId: string): Promise<Ticket[]> {
  return raffleRepository.listTickets(requireClient(), raffleId);
}

export function getRaffleOrders(raffleId: string): Promise<Order[]> {
  return raffleRepository.listOrders(requireClient(), raffleId);
}

export function getAllOrders(): Promise<Order[]> {
  return raffleRepository.listAllOrders(requireClient());
}

export function searchOrdersByText(text: string): Promise<Order[]> {
  return raffleRepository.searchOrdersByText(requireClient(), text);
}

export function searchOrdersByNumber(number: string, raffleId?: string | null): Promise<Order[]> {
  return raffleRepository.searchOrdersByNumber(requireClient(), number, raffleId ?? undefined);
}

export async function getReservationExpiry(orderId: string): Promise<string | null> {
  const parsed = orderIdSchema.safeParse(orderId);
  if (!parsed.success) return null;
  const { data, error } = await requireClient().from("ordenes").select("expira_en").eq("id", parsed.data).maybeSingle();
  if (error) throw error;
  return data?.expira_en ?? null;
}

export function subscribeToRaffle(raffleId: string, onTickets: () => void, onRaffle: () => void): () => void {
  return raffleRepository.watchRaffle(requireClient(), raffleId, onTickets, onRaffle);
}

export function subscribeToRaffleAdmin(raffleId: string, handlers: { onTickets?: () => void; onOrders?: () => void; onRaffle?: () => void }): () => void {
  return raffleRepository.watchRaffleAdmin(requireClient(), raffleId, handlers);
}

export function subscribeToAllRaffles(onChange: () => void): () => void {
  return raffleRepository.watchAllRaffles(requireClient(), onChange);
}

export function reserveRaffleNumbers(input: { raffleId: string; numbers: number[]; buyer: BuyerDetails }): Promise<{ orderId: string; expiresAt?: string }> {
  const parsed = reservationSchema.safeParse({
    raffleId: input.raffleId,
    numbers: input.numbers.map((number) => String(number).padStart(2, "0")),
    name: input.buyer.name,
    phone: input.buyer.phone,
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "La reserva no es válida.");
  return raffleRepository.createReservation(requireClient(), {
    raffleId: parsed.data.raffleId,
    numbers: parsed.data.numbers,
    buyerName: input.buyer.name,
    buyerPhone: input.buyer.phone,
  });
}

export function saveRaffle(draft: RaffleDraft, raffleId?: string): Promise<Raffle> {
  const parsed = raffleDraftSchema.safeParse(draft);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Los datos del sorteo no son válidos.");
  return raffleRepository.persistRaffle(requireClient(), parsed.data, raffleId);
}

export function confirmOrReleaseOrder(action: "confirmar_pago_orden" | "liberar_orden", orderId: string): Promise<void> {
  const parsed = orderIdSchema.safeParse(orderId);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "El ID de la orden no es válido.");
  return raffleRepository.executeOrderAction(requireClient(), action, parsed.data);
}

export function uploadRaffleImageFile(file: File): Promise<string> {
  return uploadRaffleImage(requireClient(), file);
}

export function deleteRaffleImageFile(publicUrl: string): Promise<void> {
  return removeRaffleImage(requireClient(), publicUrl);
}



export function finalizeRaffleSecurely(raffleId: string): Promise<void> {
  const parsed = orderIdSchema.safeParse(raffleId);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "El ID del sorteo no es válido.");
  return raffleRepository.finalizeRaffleSecurely(requireClient(), parsed.data);
}
