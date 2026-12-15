# Arquitectura - Aura Argumedo

## Visión
Plataforma web mobile-first para **AURA ARGUMEDO · Sorteos Diarios**. Permite publicar eventos/rifas (dinero o premio físico), reservar números `00-99`, confirmar pago por Nequi y administrar operaciones desde `/admin`.

## Capas (4)

### 1) `src/domain/` (reglas puras)
- `entities/raffle.ts`: entidades `Raffle`, `Ticket`, `Order`, estados y tipos de premio.
- `rules/schemas.ts`: validación con Zod (comprador, reserva, borrador de sorteo, imagen, login, orderId).
- `rules/raffle-rules.ts`: reglas de negocio puras (formato `00-99`, validación de selección, total, expiración, selección aleatoria).

Sin dependencias de React/Supabase.

### 2) `src/application/` (casos de uso)
- `use-cases/raffles.ts`: orquesta lectura/guardado de sorteos, tickets, órdenes, reservas, acciones de orden e imágenes.
- `use-cases/admin-auth.ts`: sesión admin (login/logout/identidad).

Depende de `domain` y de puertos implementados por infraestructura.

### 3) `src/infrastructure/` (adaptadores)
- `supabase/client.ts`: cliente browser (SSR) con `NEXT_PUBLIC_SUPABASE_*`.
- `supabase/server.ts`: cliente server con cookies.
- `supabase/proxy.ts` + `src/proxy.ts`: refresco de sesión y protección de rutas `/admin/*`.
- `supabase/database.types.ts`: contrato tipado de tablas/RPC.
- `supabase/repositories/raffle.repository.ts`: consultas, RPC y Realtime.
- `supabase/storage/raffle-images.ts`: subida/eliminación en bucket `imagenes-rifas`.

### 4) `src/app/`, `src/components/`, `src/features/` (UI / entrega)
- `app/`: rutas App Router (pública y admin).
- `components/storefront/`: flujo público de 3 pasos.
- `components/admin/`: login, editor, tabla de órdenes.
- `features/`: hooks (`usePublicRaffleInventory`, `useReservationCountdown`), mensajes WhatsApp, páginas admin.
- `styles/`: tema visual (rosa cuarzo/champaña/dorado) y animaciones.

## Contrato Supabase (compatibilidad mantenida)
### Tablas
- `sorteos`: configuración del evento/sorteo (título, `loteria_hora`, precio, `max_por_persona`, premios, Nequi, WhatsApp admin, estado, imágenes, `created_at`).
- `boletas`: 100 números (`00`-`99`) por sorteo, estado `libre|reservado|pagado`, `orden_id`.
- `ordenes`: reserva/compra (comprador, teléfono, números, total, estado `pendiente|pagado|expirado`, `expira_en`, `created_at`).

### RPCs
- `reservar_numeros(p_sorteo_id, p_nombre, p_telefono, p_numeros, p_minutos_reserva?)` -> UUID de orden.
- `confirmar_pago_orden(p_orden_id)`.
- `liberar_orden(p_orden_id)`.

### Realtime
- Canal por sorteo escuchando `postgres_changes` en `boletas` (`*`) y `sorteos` (`UPDATE`).

### Storage
- Bucket público `imagenes-rifas` (logo/foto premio y banner agotado).

## Reglas de negocio (Aura Argumedo)
- Eventos diarios dinámicos: premio en **dinero** (con premios por cifras) o **premio físico** (ej. manillas/reloj/producto) con foto.
- Lotería/juego del momento visible (ej. Sinuano Día/Noche, Paisita Día/Noche u otro) con horario/jornada.
- 100 números (`00` a `99`), límite por persona configurable (`max_por_persona`).
- Flujo público 3 pasos: **1 Elige** -> **2 Tus datos** -> **3 Paga**.
- Al reservar: se guarda en Supabase (RPC) y se abre WhatsApp de Aura Argumedo con el detalle completo.
- Pago por Nequi con copia de número/valor y botón de comprobante por WhatsApp.
- Participación solo para adultos responsables; se muestran las 7 reglas de convivencia.
- Admin: historial por día, métricas por evento y registro de compradores con confirmar/liberar/contactar.

## Notas de compatibilidad
- No se renombraron tablas/RPCs existentes.
- Campos nuevos de negocio se manejan de forma retrocompatible en UI; si se desean persistir de forma explícita, pueden agregarse columnas opcionales en `sorteos` (ver README).
