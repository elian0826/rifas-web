-- Add draw date for raffles (safe / retrocompatible)
alter table public.sorteos
  add column if not exists fecha_sorteo date null;

-- fecha_sorteo stores the raffle date (YYYY-MM-DD). hora_inicio/hora_fin store HH:MM (24h).
