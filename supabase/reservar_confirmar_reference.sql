-- REFERENCE / CHECKLIST for reservar_numeros and confirmar_pago_orden (atomic anti-double-sell)
-- IMPORTANT: verify/adapt to your real schema before running. This is a safe reference.

-- Required DB constraints:
-- 1) UNIQUE (sorteo_id, numero) on boletas
--    create unique index if not exists boletas_sorteo_numero_uidx on public.boletas (sorteo_id, numero);
-- 2) boletas.estado in ('libre','reservado','pagado')
-- 3) ordenes.estado in ('pendiente','pagado','expirado')

-- reservar_numeros MUST:
-- - validate inputs (raffle active, numbers list not empty, max_por_persona, numbers in 00-99)
-- - run in a transaction (function body is transactional)
-- - lock candidate ticket rows: SELECT ... FROM boletas WHERE sorteo_id=p_sorteo_id AND numero = ANY(p_numeros) FOR UPDATE
-- - verify ALL requested rows exist and are estado='libre' (and belong to same sorteo)
-- - create orden (pendiente, expira_en = now() + interval '15 minutes')
-- - update boletas set estado='reservado', orden_id=new_order WHERE same rows AND estado='libre'
-- - check affected row count == requested count; otherwise raise exception
-- - return order id

-- confirmar_pago_orden MUST:
-- - lock order row FOR UPDATE
-- - allow only when orden.estado='pendiente' (decide policy for expired-but-paid: either allow if still pending and tickets still reserved by same order)
-- - verify tickets linked to order are still estado='reservado' and orden_id = p_orden_id (all of them)
-- - update orden -> 'pagado'
-- - update boletas -> 'pagado' WHERE orden_id=p_orden_id AND estado='reservado'
-- - verify counts match; raise on mismatch

-- liberar_orden MUST (already versioned in repo):
-- - lock order FOR UPDATE, only pendiente -> expirado
-- - free only boletas where orden_id=order and estado in ('reservado')/linked safely

-- liberar_ordenes_vencidas (versioned) should:
-- - select pending expired orders FOR UPDATE SKIP LOCKED
-- - mark ordenes expirado and free only reservadas linked to those orders
-- - be idempotent
