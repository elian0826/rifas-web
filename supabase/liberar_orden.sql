-- Fix / reference for Aura Argumedo raffle release flow.
-- Run this in Supabase SQL Editor.
-- Releases a pending order and frees its tickets immediately.

create or replace function public.liberar_orden(p_orden_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_estado text;
  v_rows integer;
begin
  if auth.role() not in ('authenticated', 'service_role') then
    raise exception 'No autorizado';
  end if;

  select estado into v_estado
  from public.ordenes
  where id = p_orden_id
  for update;

  if not found then
    raise exception 'Orden no encontrada';
  end if;

  if v_estado <> 'pendiente' then
    raise exception 'La orden ya no está pendiente (estado actual: %).', v_estado;
  end if;

  update public.boletas
  set estado = 'libre',
      orden_id = null
  where orden_id = p_orden_id;

  update public.ordenes
  set estado = 'expirado'
  where id = p_orden_id
    and estado = 'pendiente';

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'No se pudo liberar la orden (posible cambio concurrente).';
  end if;
end;
$$;

revoke all on function public.liberar_orden(uuid) from public;
grant execute on function public.liberar_orden(uuid) to authenticated, service_role;
