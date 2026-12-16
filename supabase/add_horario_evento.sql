-- Add start/end time fields for raffles (safe / retrocompatible)
alter table public.sorteos
  add column if not exists hora_inicio text null,
  add column if not exists hora_fin text null;

-- Optional: backfill comment
-- hora_inicio/hora_fin store HH:MM (24h). loteria_hora remains as display label/name.
