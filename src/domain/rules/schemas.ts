import { z } from "zod";
import { DEFAULT_RULES_TEXT } from "@/domain/entities/raffle";
import { DEFAULT_AURA_TITULAR, DEFAULT_AURA_WHATSAPP } from "@/features/whatsapp/services/messages";

export const buyerSchema = z.object({
  name: z.string().trim().min(3, "Escribe tu nombre completo (minimo 3 caracteres)."),
  phone: z.string().trim().refine((value) => /^(?:\+?57)?\s?3[0-9 ()-]{8,14}$/.test(value), "Escribe un celular colombiano valido de 10 digitos."),
});

export const reservationSchema = z.object({
  raffleId: z.uuid("El sorteo seleccionado no es valido."),
  numbers: z.array(z.string().regex(/^\d{2}$/, "Cada numero debe tener dos digitos.")).min(1, "Elige al menos una boleta.").max(100),
  name: buyerSchema.shape.name,
  phone: buyerSchema.shape.phone,
}).superRefine((value, context) => {
  if (new Set(value.numbers).size !== value.numbers.length) {
    context.addIssue({ code: "custom", path: ["numbers"], message: "La seleccion no puede repetir numeros." });
  }
});

const horaSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Usa una hora valida (HH:MM).");
const fechaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usa una fecha valida (YYYY-MM-DD).");

export const raffleDraftSchema = z.object({
  titulo: z.string().trim().min(3, "El titulo debe tener al menos 3 caracteres."),
  tipo_premio: z.enum(["dinero", "fisico"]),
  premio_descripcion: z.string().trim(),
  loteria_hora: z.string().trim().min(1, "Indica la loteria/juego y horario del momento."),
  fecha_sorteo: z.union([fechaSchema, z.literal(""), z.null()]).optional().transform((v) => v || null),
  hora_inicio: z.union([horaSchema, z.literal(""), z.null()]).optional().transform((v) => v || null),
  hora_fin: z.union([horaSchema, z.literal(""), z.null()]).optional().transform((v) => v || null),
  precio_numero: z.coerce.number().int().positive("El valor por boleta debe ser mayor que cero."),
  max_por_persona: z.coerce.number().int().min(1).max(100),
  premio_total: z.coerce.number().int().nonnegative(),
  premio_mayor: z.coerce.number().int().nonnegative(),
  premio_medio: z.coerce.number().int().nonnegative(),
  premio_primeras: z.coerce.number().int().nonnegative(),
  nequi_numero: z.string().trim().min(7, "Indica el numero de Nequi."),
  nequi_titular: z.string().trim().min(2, "Indica el titular de Nequi.").default(DEFAULT_AURA_TITULAR),
  whatsapp_admin: z.string().trim().min(10, "Indica el WhatsApp de contacto de Aura Argumedo.").default(DEFAULT_AURA_WHATSAPP),
  estado: z.enum(["activo", "finalizado"]),
  logo_url: z.url().nullable(),
  banner_agotado_url: z.url().nullable(),
  reglas_texto: z.string().trim().default(DEFAULT_RULES_TEXT),
}).superRefine((value, context) => {
  if (value.hora_inicio && value.hora_fin && value.hora_fin <= value.hora_inicio) {
    context.addIssue({ code: "custom", path: ["hora_fin"], message: "La hora final debe ser posterior a la hora de inicio." });
  }
  if (value.tipo_premio === "dinero") {
    if (value.premio_total <= 0) context.addIssue({ code: "custom", path: ["premio_total"], message: "El premio total debe ser mayor que cero." });
    if (value.premio_mayor <= 0) context.addIssue({ code: "custom", path: ["premio_mayor"], message: "Indica el premio mayor." });
  }
  if (value.tipo_premio === "fisico") {
    if (value.premio_descripcion.length < 3) context.addIssue({ code: "custom", path: ["premio_descripcion"], message: "Describe el premio fisico (minimo 3 caracteres)." });
  }
});

export const orderIdSchema = z.uuid("El ID de la orden no es valido.");

export const imageFileSchema = z.file()
  .max(5 * 1024 * 1024, "La imagen debe pesar menos de 5 MB.")
  .mime(["image/jpeg", "image/png", "image/webp"], "Usa una imagen JPG, PNG o WebP.");

export const adminLoginSchema = z.object({
  email: z.email("Escribe un correo valido."),
  password: z.string().min(1, "La contrasena es obligatoria."),
});
