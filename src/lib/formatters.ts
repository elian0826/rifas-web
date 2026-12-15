import type { Raffle } from "@/domain/entities/raffle";

export function formatCop(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function getRafflePrizes(raffle: Raffle): string[] {
  const prizes = [
    ["Premio mayor", raffle.premio_mayor],
    ["Premio medio", raffle.premio_medio],
    ["Premio a las primeras", raffle.premio_primeras],
  ] as const;
  return prizes
    .filter(([, amount]) => Number(amount) > 0)
    .map(([label, amount]) => `${label} · ${formatCop(Number(amount))}`);
}