import { imageFileSchema } from "@/domain/rules/schemas";
import type { SupabaseDatabaseClient } from "@/infrastructure/supabase/database.types";

const BUCKET = "imagenes-rifas";

function extensionFor(file: File): string {
  const byName = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (byName === "jpg" || byName === "jpeg" || byName === "png" || byName === "webp") return byName === "jpeg" ? "jpg" : byName;
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  return "jpg";
}

function friendlyStorageError(error: { message?: string; statusCode?: string | number }): string {
  const msg = `${error.message ?? ""}`.toLowerCase();
  if (msg.includes("bucket") && (msg.includes("not found") || msg.includes("does not exist"))) {
    return `No se encontró el bucket "${BUCKET}" en Supabase Storage. Créalo y configura permisos de lectura pública/subida para admin.`;
  }
  if (msg.includes("row-level security") || msg.includes("permission") || msg.includes("not authorized") || msg.includes("jwt")) {
    return "Supabase Storage rechazó la subida por permisos (RLS/policies). Verifica que el usuario admin tenga permiso de subir al bucket.";
  }
  if (msg.includes("payload too large") || msg.includes("size")) {
    return "La imagen supera el tamaño permitido por Storage. Usa una imagen de máximo 5 MB.";
  }
  return error.message || "No se pudo subir la imagen.";
}

export async function uploadRaffleImage(client: SupabaseDatabaseClient, file: File): Promise<string> {
  const validation = imageFileSchema.safeParse(file);
  if (!validation.success) throw new Error(validation.error.issues[0]?.message ?? "La imagen no es válida.");
  const path = `sorteos/${Date.now()}-${crypto.randomUUID()}.${extensionFor(file)}`;
  const { data, error } = await client.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type,
  });
  if (error) throw new Error(friendlyStorageError(error));
  const publicUrl = client.storage.from(BUCKET).getPublicUrl(data.path).data.publicUrl;
  if (!/^https?:\/\//i.test(publicUrl)) throw new Error("No se pudo obtener la URL pública de la imagen.");
  return publicUrl;
}

export async function removeRaffleImage(client: SupabaseDatabaseClient, publicUrl: string): Promise<void> {
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const markerIndex = publicUrl.indexOf(marker);
  if (markerIndex < 0) return; // not our bucket URL (legacy/external) — nothing to delete
  const path = decodeURIComponent(publicUrl.slice(markerIndex + marker.length));
  if (!path) return;
  const { error } = await client.storage.from(BUCKET).remove([path]);
  if (error) throw new Error(error.message || "No se pudo eliminar la imagen anterior del bucket.");
}
