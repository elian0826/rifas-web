-- WhatsApp automation support (retrocompatible).
-- Run manually in Supabase SQL editor.

alter table public.ordenes
  add column if not exists notificado_pagado_at timestamptz null,
  add column if not exists notificado_vencimiento_at timestamptz null;

create table if not exists public.whatsapp_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.ordenes(id) on delete cascade,
  sorteo_id uuid not null references public.sorteos(id) on delete cascade,
  tipo text not null check (tipo in ('pago_confirmado', 'reserva_vencida')),
  telefono text not null,
  payload jsonb not null default '{}'::jsonb,
  estado text not null check (estado in ('sent', 'skipped', 'error')),
  provider text null,
  detalle text null,
  created_at timestamptz not null default now(),
  sent_at timestamptz null
);

-- Prevent duplicate SENT notifications for the same order+type.
create unique index if not exists whatsapp_notifications_order_tipo_sent_uidx
  on public.whatsapp_notifications (order_id, tipo)
  where estado = 'sent';

create index if not exists whatsapp_notifications_order_idx on public.whatsapp_notifications (order_id, created_at desc);
create index if not exists whatsapp_notifications_sorteo_idx on public.whatsapp_notifications (sorteo_id, created_at desc);
