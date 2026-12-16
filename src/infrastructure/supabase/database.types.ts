import type { Order, Raffle, Ticket } from "@/domain/entities/raffle";
import type { SupabaseClient } from "@supabase/supabase-js";

type Table<Row, Insert, Update> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type RaffleRow = Omit<Raffle, "tipo_premio" | "premio_descripcion" | "reglas_texto" | "fecha_sorteo" | "hora_inicio" | "hora_fin"> & {
  tipo_premio?: Raffle["tipo_premio"] | null;
  premio_descripcion?: string | null;
  reglas_texto?: string | null;
  fecha_sorteo?: string | null;
  hora_inicio?: string | null;
  hora_fin?: string | null;
};
type RaffleInsert = Omit<Raffle, "id" | "created_at" | "tipo_premio" | "premio_descripcion" | "reglas_texto" | "fecha_sorteo" | "hora_inicio" | "hora_fin"> & {
  id?: string;
  created_at?: string;
  tipo_premio?: Raffle["tipo_premio"] | null;
  premio_descripcion?: string | null;
  reglas_texto?: string | null;
  fecha_sorteo?: string | null;
  hora_inicio?: string | null;
  hora_fin?: string | null;
};
type RaffleUpdate = Partial<Omit<Raffle, "id" | "created_at">>;

export type Database = {
  public: {
    Tables: {
      sorteos: Table<RaffleRow, RaffleInsert, RaffleUpdate>;
      ordenes: Table<Order, Omit<Order, "id" | "created_at"> & { id?: string; created_at?: string; estado?: Order["estado"]; metodo_pago?: string }, Partial<Omit<Order, "id" | "created_at">>>;
      boletas: Table<Ticket, Omit<Ticket, "id"> & { id?: string; estado?: Ticket["estado"]; orden_id?: string | null }, Partial<Omit<Ticket, "id">>>;
    };
    Views: Record<string, never>;
    Functions: {
      reservar_numeros: {
        Args: { p_sorteo_id: string; p_nombre: string; p_telefono: string; p_numeros: string[]; p_minutos_reserva?: number };
        Returns: string;
      };
      confirmar_pago_orden: { Args: { p_orden_id: string }; Returns: undefined };
      liberar_orden: { Args: { p_orden_id: string }; Returns: undefined };
      finalizar_sorteo_seguro: { Args: { p_sorteo_id: string }; Returns: undefined };
      generar_boletas_sorteo: { Args: Record<string, never>; Returns: unknown };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type SupabaseDatabaseClient = SupabaseClient<Database, "public">;
