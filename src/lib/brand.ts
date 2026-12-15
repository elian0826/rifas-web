import type { Raffle } from "@/domain/entities/raffle";
import { formatCop } from "@/lib/formatters";

export const BRAND_NAME = "Aura Argumedo";
export const BRAND_TAGLINE = "Sorteos Diarios";
export const BRAND_FULL = `${BRAND_NAME} · ${BRAND_TAGLINE}`;

export function getPrizeLabel(raffle: Pick<Raffle, "tipo_premio" | "premio_descripcion" | "titulo">): string {
  if (raffle.tipo_premio === "fisico") return raffle.premio_descripcion?.trim() || "Premio físico";
  return raffle.premio_descripcion?.trim() || "Premio en dinero";
}

export function getRafflePrizes(raffle: Raffle): string[] {
  if (raffle.tipo_premio === "fisico") {
    const label = getPrizeLabel(raffle);
    return [label, raffle.premio_total > 0 ? `Valor referencia · ${formatCop(Number(raffle.premio_total))}` : "Premio especial para el ganador"].filter(Boolean);
  }
  const prizes = [
    ["Premio mayor", raffle.premio_mayor],
    ["Premio medio", raffle.premio_medio],
    ["Premio a las primeras", raffle.premio_primeras],
  ] as const;
  const mapped = prizes
    .filter(([, amount]) => Number(amount) > 0)
    .map(([label, amount]) => `${label} · ${formatCop(Number(amount))}`);
  if (mapped.length === 0 && Number(raffle.premio_total) > 0) return [`Premio total · ${formatCop(Number(raffle.premio_total))}`];
  return mapped;
}

export function parseRulesText(text: string): { intro: string; items: string[] } {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const items: string[] = [];
  const introParts: string[] = [];
  for (const line of lines) {
    const match = line.match(/^\d+[\.\)\-]\s*(.+)$/);
    if (match?.[1]) items.push(match[1].trim());
    else introParts.push(line);
  }
  return { intro: introParts.join(" "), items };
}
