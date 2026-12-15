import type { Ticket } from "@/domain/entities/raffle";

export function formatTicketNumber(value: number): string {
  return String(value).padStart(2, "0");
}

export function parseTicketNumber(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 99 ? parsed : null;
}

export function validateTicketSelection(numbers: number[], maxPerPerson: number, tickets: Ticket[]): string | null {
  if (!numbers.length) return "Elige al menos un número.";
  if (new Set(numbers).size !== numbers.length || numbers.some((number) => parseTicketNumber(number) === null)) {
    return "La selección contiene números inválidos o repetidos.";
  }
  if (numbers.length > maxPerPerson) return `Puedes elegir máximo ${maxPerPerson} números por persona.`;
  const available = new Set(tickets.filter((ticket) => ticket.estado === "libre").map((ticket) => Number(ticket.numero)));
  if (numbers.some((number) => !available.has(number))) return "Uno de tus números acaba de ser reservado. Actualiza tu selección.";
  return null;
}

export function calculateRaffleTotal(numbers: number[], pricePerTicket: number): number {
  if (!Number.isFinite(pricePerTicket) || pricePerTicket <= 0) return 0;
  if (!Number.isInteger(numbers.length) || numbers.length < 0 || numbers.length > 100) return 0;
  return numbers.length * pricePerTicket;
}

export function isReservationExpired(expiresAt: string, now = Date.now()): boolean {
  const timestamp = Date.parse(expiresAt);
  return Number.isFinite(timestamp) && timestamp <= now;
}

export function chooseLuckyNumbers(availableNumbers: number[], count: number): number[] {
  const shuffled = [...new Set(availableNumbers)].filter((number) => parseTicketNumber(number) !== null);
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, Math.max(0, Math.min(Math.floor(count), shuffled.length))).sort((left, right) => left - right);
}