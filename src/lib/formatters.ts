export function formatCop(value: number): string {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(value || 0));
}

export function formatTime12h(value?: string | null): string {
  if (!value) return "";
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!m) return value;
  const h = Number(m[1]);
  const min = m[2];
  const suffix = h >= 12 ? "p. m." : "a. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${min} ${suffix}`;
}

export function formatDateCO(value?: string | null): string {
  const raw = (value ?? "").trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return "";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatScheduleLabel(input: { loteria_hora?: string | null; fecha_sorteo?: string | null; hora_inicio?: string | null; hora_fin?: string | null }): string {
  const name = (input.loteria_hora ?? "").trim();
  const date = formatDateCO(input.fecha_sorteo);
  const start = formatTime12h(input.hora_inicio);
  const end = formatTime12h(input.hora_fin);
  const range = start && end ? `${start} a ${end}` : start || end;
  const when = [date, range].filter(Boolean).join(" · ");
  if (name && when) return `${name} · ${when}`;
  return name || when || "Horario por confirmar";
}

export type ScheduleState = "sin_horario" | "proximo" | "activo" | "finalizado";

function bogotaNowParts(base = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const parts = Object.fromEntries(fmt.formatToParts(base).filter(p => p.type !== "literal").map(p => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hm: `${parts.hour}:${parts.minute}`,
  };
}

export function getScheduleState(input: { fecha_sorteo?: string | null; hora_inicio?: string | null; hora_fin?: string | null }, now = new Date()): ScheduleState {
  const startHm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((input.hora_inicio ?? "").trim());
  const endHm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((input.hora_fin ?? "").trim());
  if (!startHm || !endHm) return "sin_horario";
  const today = bogotaNowParts(now);
  const hasDate = /^\d{4}-\d{2}-\d{2}$/.test((input.fecha_sorteo ?? "").trim());
  if (!hasDate) {
    // Fallback seguro: sin fecha no asumimos que ya cerró antes de tiempo.
    return "sin_horario";
  }
  const date = (input.fecha_sorteo as string).trim();
  const nowKey = `${today.date}T${today.hm}`;
  const startKey = `${date}T${startHm[0]}`;
  const endKey = `${date}T${endHm[0]}`;
  if (nowKey < startKey) return "proximo";
  if (nowKey > endKey) return "finalizado";
  return "activo";
}

export function scheduleStateLabel(state: ScheduleState): string {
  switch (state) {
    case "proximo": return "Próximo a iniciar";
    case "activo": return "En horario";
    case "finalizado": return "Horario finalizado";
    default: return "Horario por confirmar";
  }
}

export function formatClosingLabel(input: { fecha_sorteo?: string | null; hora_fin?: string | null }, now = new Date()): string {
  const end = formatTime12h(input.hora_fin);
  if (!end) return "Cierre por confirmar";
  const today = bogotaNowParts(now).date;
  const hasDate = /^\d{4}-\d{2}-\d{2}$/.test((input.fecha_sorteo ?? "").trim());
  if (!hasDate) return `Cierra · ${end}`;
  const date = (input.fecha_sorteo as string).trim();
  if (date === today) return `Cierra hoy · ${end}`;
  // mañana (Bogota)
  const [y, m, d] = today.split("-").map(Number);
  const tomorrow = new Date(y, m - 1, d + 1);
  const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,"0")}-${String(tomorrow.getDate()).padStart(2,"0")}`;
  if (date === tomorrowStr) return `Cierra mañana · ${end}`;
  const label = formatDateCO(date);
  return label ? `Cierra ${label} · ${end}` : `Cierra · ${end}`;
}
