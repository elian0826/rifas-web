export type RaffleStatus = "activo" | "finalizado";
export type TicketStatus = "libre" | "reservado" | "pagado";
export type OrderStatus = "pendiente" | "pagado" | "expirado";
export type PrizeType = "dinero" | "fisico";

export const DEFAULT_RULES_TEXT = `Este es un grupo abierto donde participan personas adultas responsables de sus actos. Es un espacio para divertirnos jugando y sobre todo ganando. ¡Bienvenidos!
1. No utilizar lenguaje obsceno.
2. Dirigirse con respeto a los otros integrantes del grupo.
3. No compartir pornografía, audios o fotos inapropiadas.
4. No se permite hablar de temas políticos.
5. Respetar las ideologías culturales, religiosas y sexuales de cada integrante.
6. No compartir contenido diferente.
7. Quien no cumpla con las anteriores mencionadas será expulsado del grupo.`;

export type Raffle = {
  id: string;
  titulo: string;
  tipo_premio: PrizeType;
  premio_descripcion: string;
  loteria_hora: string;
  fecha_sorteo?: string | null;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  precio_numero: number;
  max_por_persona: number;
  premio_total: number;
  premio_mayor: number;
  premio_medio: number;
  premio_primeras: number;
  nequi_numero: string;
  nequi_titular: string;
  whatsapp_admin: string;
  estado: RaffleStatus;
  logo_url: string | null;
  banner_agotado_url: string | null;
  reglas_texto: string;
  created_at: string;
};

export type RaffleDraft = Omit<Raffle, "id" | "created_at">;

export type Ticket = {
  id: string;
  sorteo_id: string;
  numero: string;
  estado: TicketStatus;
  orden_id: string | null;
};

export type Order = {
  id: string;
  sorteo_id: string;
  comprador_nombre: string;
  comprador_telefono: string;
  numeros: string[];
  total_pagar: number;
  metodo_pago: string;
  referencia_pasarela: string | null;
  estado: OrderStatus;
  expira_en: string;
  created_at: string;
};

export type ReserveOrderResult = string;

export type BuyerDetails = {
  name: string;
  phone: string;
};
