# Aura Argumedo · Sorteos Diarios

Aplicación web mobile-first para publicar eventos de sorteos de **Aura Argumedo**, reservar números `00-99`, confirmar pagos por Nequi y administrar operación diaria desde `/admin`.

## Qué incluye
- Landing pública con branding **AURA ARGUMEDO · Sorteos Diarios**.
- Eventos dinámicos: premio en **dinero** (con premios por cifras) o **premio físico** (manillas, reloj, producto, etc.) con foto.
- Lotería/juego del momento visible (Sinuano/Paisita/otra) con horario/jornada.
- Flujo de 3 pasos: **1 Elige** → **2 Tus datos** → **3 Paga**.
- Reserva real en Supabase + apertura automática de WhatsApp de Aura Argumedo con el detalle.
- Pago por Nequi (copiar número/valor, abrir Nequi, enviar comprobante por WhatsApp).
- Panel admin con historial por día, métricas por evento y registro de compradores (confirmar/liberar/contactar).
- Sección pública de participación adulta responsable + 7 reglas de convivencia.

## Stack
- Next.js 16 (App Router) + React 19 + TypeScript
- Supabase (`@supabase/ssr`, `@supabase/supabase-js`) para DB/Auth/Realtime/Storage
- Zod para validación
- CSS propio (tema rosa cuarzo / champaña / dorado) + lucide-react

## Estructura (4 capas)
- `src/domain/`: entidades y reglas puras (sin React/Supabase).
- `src/application/use-cases/`: casos de uso (sorteos, auth admin).
- `src/infrastructure/supabase/`: clientes, tipos DB, repositorios, RPC, Realtime, Storage, proxy sesión.
- `src/app/`, `src/components/`, `src/features/`, `src/styles/`: UI y composición.

Detalle ampliado en `docs/ARQUITECTURA.md`.

## Variables de entorno
Configura en `.env.local` (o variables del despliegue):

```env
NEXT_PUBLIC_SUPABASE_URL=https://<proyecto>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable-o-anon-key>
```

Usar solo clave pública (`anon`/publishable). **Nunca** exponer `service_role` en el navegador.

## Contrato Supabase (compatibilidad mantenida)
La app mantiene el esquema existente:

- `sorteos`: `id`, `titulo`, `loteria_hora`, `precio_numero`, `max_por_persona`, `premio_total`, `premio_mayor`, `premio_medio`, `premio_primeras`, `nequi_numero`, `nequi_titular`, `whatsapp_admin`, `estado`, `logo_url`, `banner_agotado_url`, `created_at`.
- `boletas`: `id`, `sorteo_id`, `numero` (`00`-`99`), `estado` (`libre|reservado|pagado`), `orden_id`.
- `ordenes`: `id`, `sorteo_id`, `comprador_nombre`, `comprador_telefono`, `numeros`, `total_pagar`, `metodo_pago`, `referencia_pasarela`, `estado`, `expira_en`, `created_at`.

RPCs usadas:
- `reservar_numeros(p_sorteo_id, p_nombre, p_telefono, p_numeros, p_minutos_reserva?)` → UUID de orden.
- `confirmar_pago_orden(p_orden_id)`.
- `liberar_orden(p_orden_id)`.

Realtime: `boletas` (cambios) y `sorteos` (updates) por sorteo.  
Storage: bucket público `imagenes-rifas`.

## Notas de seguridad / operación
- `src/proxy.ts` protege la UI `/admin`, pero **RLS y autorización en RPCs** son obligatorias en Supabase.
- Crear usuarios admin en Supabase Auth (no hay registro público).
- Antes de producción, revisar políticas RLS y funciones `SECURITY DEFINER` para validar rol admin.

## Columnas opcionales (solo si quieres persistir configuración extra)
No son obligatorias para funcionar con el esquema actual (la app usa compatibilidad/fallbacks):

```sql
alter table public.sorteos
  add column if not exists tipo_premio text default 'dinero',
  add column if not exists premio_descripcion text,
  add column if not exists reglas_texto text;
```

## Desarrollo y validación
```bash
npm run dev
npm run lint
npm run build
```

Prueba manual recomendada:
1. Crear/editar evento en `/admin` (foto premio, banner agotado, lotería del momento, Nequi/WhatsApp).
2. Reservar números en `/` y confirmar que se guarda en Supabase.
3. Verificar apertura de WhatsApp a Aura Argumedo y paso 3 Nequi.
4. Confirmar/liberar órdenes y revisar historial por día + registro de compradores en `/admin`.
