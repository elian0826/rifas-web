-- Security hardening + consistency (Aura Argumedo / Supabase)
-- Run manually in Supabase SQL Editor. Review before applying in production.

begin;

-- 1) Unique ticket per raffle/number (anti double-sell at DB level)
create unique index if not exists boletas_sorteo_numero_uidx
  on public.boletas (sorteo_id, numero);

-- 2) Enable RLS
alter table public.sorteos enable row level security;
alter table public.ordenes enable row level security;
alter table public.boletas enable row level security;
alter table public.whatsapp_notifications enable row level security;

-- 3) RLS policies (minimal compatible)
-- NOTE: adjust names if policies already exist with different names.

-- SORTEOS: public can read active raffles; authenticated (admin) can manage.
drop policy if exists "sorteos_select_public_active" on public.sorteos;
create policy "sorteos_select_public_active"
  on public.sorteos for select
  to anon, authenticated
  using (estado = 'activo' or auth.role() = 'authenticated');

drop policy if exists "sorteos_admin_insert" on public.sorteos;
create policy "sorteos_admin_insert"
  on public.sorteos for insert
  to authenticated
  with check (true);

drop policy if exists "sorteos_admin_update" on public.sorteos;
create policy "sorteos_admin_update"
  on public.sorteos for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "sorteos_admin_delete" on public.sorteos;
create policy "sorteos_admin_delete"
  on public.sorteos for delete
  to authenticated
  using (true);

-- BOLETAS: public can read (needed for availability board); only backend/admin should write.
drop policy if exists "boletas_select_public" on public.boletas;
create policy "boletas_select_public"
  on public.boletas for select
  to anon, authenticated
  using (true);

drop policy if exists "boletas_admin_insert" on public.boletas;
create policy "boletas_admin_insert"
  on public.boletas for insert
  to authenticated
  with check (true);

drop policy if exists "boletas_admin_update" on public.boletas;
create policy "boletas_admin_update"
  on public.boletas for update
  to authenticated
  using (true)
  with check (true);

-- ORDENES: no public select/insert/update/delete (use RPCs / server). Authenticated admin can read/manage.
drop policy if exists "ordenes_admin_select" on public.ordenes;
create policy "ordenes_admin_select"
  on public.ordenes for select
  to authenticated
  using (true);

drop policy if exists "ordenes_admin_insert" on public.ordenes;
create policy "ordenes_admin_insert"
  on public.ordenes for insert
  to authenticated
  with check (true);

drop policy if exists "ordenes_admin_update" on public.ordenes;
create policy "ordenes_admin_update"
  on public.ordenes for update
  to authenticated
  using (true)
  with check (true);

-- WHATSAPP_NOTIFICATIONS: backend only (service_role bypasses RLS; no anon/auth policies)
-- (RLS enabled above, no policies => denied for anon/authenticated)

-- 4) Harden functions (search_path). Keep SECURITY DEFINER but avoid search_path injection.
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

-- 5) Auto-release expired pending reservations (safe, idempotent)
-- Releases only orders that are still pendiente and expira_en < now().
create or replace function public.liberar_ordenes_vencidas(p_limit integer default 200)
returns table(order_id uuid, sorteo_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.role() not in ('service_role', 'authenticated') then
    raise exception 'No autorizado';
  end if;

  return query
  with candidatos as (
    select o.id
    from public.ordenes o
    where o.estado = 'pendiente'
      and o.expira_en < now()
    order by o.expira_en asc
    limit greatest(1, least(coalesce(p_limit, 200), 500))
    for update skip locked
  ),
  ordenes_actualizadas as (
    update public.ordenes o
    set estado = 'expirado'
    from candidatos c
    where o.id = c.id
      and o.estado = 'pendiente'
    returning o.id, o.sorteo_id
  ),
  boletas_liberadas as (
    update public.boletas b
    set estado = 'libre', orden_id = null
    from ordenes_actualizadas oa
    where b.orden_id = oa.id
      and b.estado = 'reservado'
    returning b.id
  )
  select oa.id, oa.sorteo_id from ordenes_actualizadas oa;
end;
$$;

-- Restrict function execution (review based on your needs)
revoke all on function public.liberar_orden(uuid) from public;
revoke all on function public.finalizar_sorteo_seguro(uuid) from public;
revoke all on function public.liberar_ordenes_vencidas(integer) from public;
grant execute on function public.liberar_orden(uuid) to authenticated, service_role;
grant execute on function public.finalizar_sorteo_seguro(uuid) to authenticated, service_role;
grant execute on function public.liberar_ordenes_vencidas(integer) to authenticated, service_role;

commit;
