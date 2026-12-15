-- Atomic raffle finalization for Aura Argumedo.
-- Run this in Supabase SQL Editor.
-- Finalizes raffle, expires pending orders, frees reserved (unpaid) tickets, keeps paid tickets intact.

create or replace function public.finalizar_sorteo_seguro(p_sorteo_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_estado text;
begin
  if auth.role() not in ('authenticated', 'service_role') then
    raise exception 'No autorizado';
  end if;

  select estado into v_estado
  from public.sorteos
  where id = p_sorteo_id
  for update;

  if not found then
    raise exception 'Sorteo no encontrado';
  end if;

  update public.ordenes
  set estado = 'expirado'
  where sorteo_id = p_sorteo_id
    and estado = 'pendiente';

  update public.boletas
  set estado = 'libre',
      orden_id = null
  where sorteo_id = p_sorteo_id
    and estado = 'reservado';

  update public.sorteos
  set estado = 'finalizado'
  where id = p_sorteo_id;
end;
$$;

revoke all on function public.finalizar_sorteo_seguro(uuid) from public;
grant execute on function public.finalizar_sorteo_seguro(uuid) to authenticated, service_role;
