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

export function formatScheduleLabel(input: { loteria_hora?: string | null; hora_inicio?: string | null; hora_fin?: string | null }): string {
  const name = (input.loteria_hora ?? "").trim();
  const start = formatTime12h(input.hora_inicio);
  const end = formatTime12h(input.hora_fin);
  const range = start && end ? `${start} a ${end}` : start || end;
  if (name && range) return `${name} · ${range}`;
  return name || range || "Horario por confirmar";
}

export type ScheduleState = "sin_horario" | "proximo" | "activo" | "finalizado";

export function getScheduleState(input: { hora_inicio?: string | null; hora_fin?: string | null }, now = new Date()): ScheduleState {
  const parse = (v?: string | null) => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((v ?? "").trim());
    if (!m) return null;
    const d = new Date(now);
    d.setHours(Number(m[1]), Number(m[2]), 0, 0);
    return d;
  };
  const start = parse(input.hora_inicio);
  const end = parse(input.hora_fin);
  if (!start || !end) return "sin_horario";
  if (now < start) return "proximo";
  if (now > end) return "finalizado";
  return "activo";
}

export function scheduleStateLabel(state: ScheduleState): string {
  switch (state) {
    case "proximo": return "Proximo a iniciar";
    case "activo": return "En horario";
    case "finalizado": return "Horario finalizado";
    default: return "Horario por confirmar";
  }
}
