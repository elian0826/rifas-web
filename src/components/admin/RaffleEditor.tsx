import { ArrowLeft, LoaderCircle, Save } from "lucide-react";
import { useState } from "react";
import type { Raffle, RaffleDraft } from "@/domain/entities/raffle";
import ImageUpload from "@/components/admin/ImageUpload";
import { DEFAULT_RULES_TEXT } from "@/domain/entities/raffle";

type NumField = "precio_numero" | "max_por_persona" | "premio_total" | "premio_mayor" | "premio_medio" | "premio_primeras";

function toDisplay(value: number | undefined): string {
  if (value === undefined || value === null) return "";
  return String(value);
}
function sanitizeDigits(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "");
  return digits.replace(/^0+(?=\d)/, "");
}

export default function RaffleEditor({
  editing,
  draft,
  saving,
  uploading,
  onDraftChange,
  onSubmit,
  onUpload,
  onRemoveImage,
  onBack,
  embedded = false,
}: {
  editing: boolean;
  draft: RaffleDraft;
  saving: boolean;
  uploading: "logo_url" | "banner_agotado_url" | "";
  onDraftChange: (draft: RaffleDraft) => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onUpload: (field: "logo_url" | "banner_agotado_url", file?: File) => void;
  onRemoveImage: (field: "logo_url" | "banner_agotado_url") => void;
  onBack: () => void;
  embedded?: boolean;
}) {
  const isPhysical = draft.tipo_premio === "fisico";
  const todayStr = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();
  const [numDisplay, setNumDisplay] = useState<Record<NumField, string>>(() => ({
    precio_numero: toDisplay(draft.precio_numero),
    max_por_persona: toDisplay(draft.max_por_persona),
    premio_total: toDisplay(draft.premio_total),
    premio_mayor: toDisplay(draft.premio_mayor),
    premio_medio: toDisplay(draft.premio_medio),
    premio_primeras: toDisplay(draft.premio_primeras),
  }));

  function setNumField(field: NumField, raw: string) {
    const clean = sanitizeDigits(raw);
    setNumDisplay((prev) => ({ ...prev, [field]: clean }));
    onDraftChange({ ...draft, [field]: clean === "" ? 0 : Number(clean) });
  }
  function normalizeNumField(field: NumField) {
    const clean = sanitizeDigits(numDisplay[field] ?? "");
    const normalized = clean === "" ? "0" : clean;
    setNumDisplay((prev) => ({ ...prev, [field]: normalized }));
    onDraftChange({ ...draft, [field]: Number(normalized) });
  }

  const numProps = (field: NumField) => ({
    type: "text" as const,
    inputMode: "numeric" as const,
    pattern: "[0-9]*",
    value: numDisplay[field] ?? "",
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setNumField(field, event.target.value),
    onBlur: () => normalizeNumField(field),
    onWheel: (e: React.WheelEvent<HTMLInputElement>) => e.currentTarget.blur(),
  });

  return <>
    {!embedded && <div className="admin-page-head"><div><p className="admin-eyebrow">CONFIGURACIÓN</p><h1>{editing ? "Editar evento" : "Nuevo evento"}<span>.</span></h1><p className="admin-page-sub">Configura el evento diario de Aura Argumedo. La información se mostrará en la página pública.</p></div><button className="admin-outline-button" type="button" onClick={onBack}><ArrowLeft size={15} /> Volver</button></div>}
    <form className="raffle-form" onSubmit={onSubmit}>
      <div className="form-section-title"><span>01</span><div><b>Información del evento</b><small>Nombre, lotería del momento y estado</small></div></div>
      <div className="form-grid">
        <label className="span-2">Título del evento<input required minLength={3} value={draft.titulo} onChange={(event) => onDraftChange({ ...draft, titulo: event.target.value })} placeholder="Ej. Manilla especial del día / Sorteo diario" /></label>
        <label>Tipo de premio<select value={draft.tipo_premio} onChange={(event) => onDraftChange({ ...draft, tipo_premio: event.target.value as Raffle["tipo_premio"] })}><option value="dinero">Dinero</option><option value="fisico">Premio físico (manilla, reloj, producto)</option></select></label>
        <label>Estado<select value={draft.estado} onChange={(event) => onDraftChange({ ...draft, estado: event.target.value as Raffle["estado"] })}><option value="activo">Activo</option><option value="finalizado">Finalizado</option></select></label>
        <label className="span-2">Lotería / juego del momento<input required value={draft.loteria_hora ?? ""} onChange={(event) => onDraftChange({ ...draft, loteria_hora: event.target.value })} placeholder="Ej. Sinuano Día / Paisita Noche" /><small className="field-help">Nombre del juego/lotería que se muestra al público, en la reserva y en WhatsApp.</small></label>
        <label>Fecha del sorteo<input type="date" min={editing ? undefined : todayStr} value={draft.fecha_sorteo ? String(draft.fecha_sorteo).slice(0, 10) : ""} onChange={(event) => onDraftChange({ ...draft, fecha_sorteo: event.target.value })} /><small className="field-help">Puedes elegir hoy o una fecha futura.</small></label>
        <label>Hora de inicio<input data-tip="Hora en que inicia el evento (formato 24h)" title="Hora inicial del evento" type="time" value={draft.hora_inicio ?? ""} onChange={(event) => onDraftChange({ ...draft, hora_inicio: event.target.value })} /></label>
        <label>Hora final<input data-tip="Debe ser posterior a la hora de inicio" title="Hora final del evento" type="time" value={draft.hora_fin ?? ""} onChange={(event) => onDraftChange({ ...draft, hora_fin: event.target.value })} /><small className="field-help">La hora final debe ser posterior a la hora de inicio.</small>{draft.hora_inicio && draft.hora_fin && draft.hora_fin <= draft.hora_inicio && <small className="field-error">La hora final debe ser mayor que la hora inicial.</small>}</label>
        <label>Valor por número (COP)<input required {...numProps("precio_numero")} placeholder="7000" /></label>
        <label>Máximo por persona<input required {...numProps("max_por_persona")} placeholder="20" /></label>
        <label className="span-2">Descripción del premio<input required={isPhysical} value={draft.premio_descripcion ?? ""} onChange={(event) => onDraftChange({ ...draft, premio_descripcion: event.target.value })} placeholder={isPhysical ? "Ej. Manilla tejida dorada / Reloj / Perfume" : "Ej. Premio en efectivo según cifras"} /><small className="field-help">{isPhysical ? "Obligatorio para premio físico." : "Opcional para dinero (puedes detallar el incentivo)."}</small></label>
      </div>

      <div className="form-section-title"><span>02</span><div><b>Premios y pagos</b><small>Configura premios por cifras (dinero) y datos de pago</small></div></div>
      <div className="form-grid">
        <label>Premio mayor (COP)<input {...numProps("premio_mayor")} disabled={isPhysical} placeholder="0" /></label>
        <label>Premio medio (COP)<input {...numProps("premio_medio")} disabled={isPhysical} placeholder="0" /></label>
        <label>Premio primeras (COP)<input {...numProps("premio_primeras")} disabled={isPhysical} placeholder="0" /></label>
        <label>Premio total / valor referencia (COP)<input {...numProps("premio_total")} placeholder="0" /></label>
        <label>Nequi<input inputMode="tel" value={draft.nequi_numero ?? ""} onChange={(event) => onDraftChange({ ...draft, nequi_numero: event.target.value })} placeholder="300 123 4567" /></label>
        <label>Titular de la cuenta<input value={draft.nequi_titular ?? ""} onChange={(event) => onDraftChange({ ...draft, nequi_titular: event.target.value })} placeholder="Nombre del titular" /></label>
        <label className="span-2">WhatsApp de Aura Argumedo<input inputMode="tel" value={draft.whatsapp_admin ?? ""} onChange={(event) => onDraftChange({ ...draft, whatsapp_admin: event.target.value })} placeholder="573001234567" /><small className="field-help">Incluye indicativo de país (57) y solo dígitos. Aquí llegarán las reservas.</small></label>
      </div>

      <div className="form-section-title"><span>03</span><div><b>Imágenes y reglas</b><small>Foto del premio/producto, banner de agotado y reglas visibles</small></div></div>
      <div className="upload-grid">
        <ImageUpload label="Foto principal del premio / producto" value={draft.logo_url ?? ""} busy={uploading === "logo_url"} onFile={(file) => onUpload("logo_url", file)} onRemove={() => onRemoveImage("logo_url")} />
        <ImageUpload label="Banner de evento agotado" value={draft.banner_agotado_url ?? ""} busy={uploading === "banner_agotado_url"} onFile={(file) => onUpload("banner_agotado_url", file)} onRemove={() => onRemoveImage("banner_agotado_url")} />
      </div>
      <div className="form-grid" style={{ marginTop: 14 }}>
        <label className="span-2">Reglas de convivencia (texto visible en la web)
          <textarea value={draft.reglas_texto ?? ""} onChange={(event) => onDraftChange({ ...draft, reglas_texto: event.target.value })} placeholder={DEFAULT_RULES_TEXT} />
          <small className="field-help">Mantén una regla por línea con número (1. 2. 3...) para que se muestren ordenadas.</small>
        </label>
      </div>

      <div className="form-actions"><button type="button" className="admin-outline-button" onClick={onBack} data-tip="Cerrar sin guardar">Cancelar</button><button type="submit" className="admin-primary-button" disabled={saving || Boolean(uploading)}>{saving ? <><LoaderCircle size={16} className="spin" /> Guardando...</> : <><Save size={16} /> {editing ? "Guardar cambios" : "Crear evento"}</>}</button></div>
    </form>
  </>;
}
