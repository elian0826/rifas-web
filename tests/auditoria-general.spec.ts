import { test, expect, type Page } from '@playwright/test';

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => {
    const el = document.documentElement;
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, diff: el.scrollWidth - el.clientWidth };
  });
  expect(overflow.scrollWidth, `${label}: scrollWidth=${overflow.scrollWidth} clientWidth=${overflow.clientWidth}`).toBeLessThanOrEqual(overflow.clientWidth + 2);
}

function trackErrors(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      const text = msg.text();
      if (/favicon|third-party|Failed to load resource.*favicon/i.test(text)) return;
      if (msg.type() === 'warning') return;
      consoleErrors.push(text);
    }
  });
  return { pageErrors, consoleErrors };
}

test.describe('Auditoria general', () => {
  test('cliente: carga, header/footer, sin desborde y validacion basica sin enviar reserva', async ({ page }) => {
    const { pageErrors, consoleErrors } = trackErrors(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'Home inicial');

    const freeTicket = page.locator('button.ticket-number.libre:not([disabled])').first();
    if (await freeTicket.count()) {
      await freeTicket.click();
      await expect(page.locator('button.ticket-number.selected')).toHaveCount(1);
      await assertNoHorizontalOverflow(page, 'Home con numero seleccionado');

      const continueBtn = page.getByRole('button', { name: /Reservar n(ú|u)meros/i }).first();
      if (await continueBtn.isEnabled()) {
        await continueBtn.click();
        await expect(page.getByRole('heading', { name: /Tus datos/i })).toBeVisible();
        const name = page.locator('#buyer-name');
        const phone = page.locator('#buyer-phone');
        await name.fill('A');
        await phone.fill('123');
        await expect(page.getByText(/m(í|i)nimo 3 letras/i)).toBeVisible();
        await expect(page.getByText(/exactamente 10 d(í|i)gitos/i)).toBeVisible();
        const submit = page.getByRole('button', { name: /Reservar mis n(ú|u)meros/i });
        await expect(submit).toBeDisabled();
        await assertNoHorizontalOverflow(page, 'Home formulario con validacion');
      }
    } else {
      test.info().annotations.push({ type: 'note', description: 'No se encontro boleto libre; se valido layout sin interaccion de reserva.' });
    }

    expect(pageErrors, `Errores de pagina: ${pageErrors.join(' | ')}`).toEqual([]);
    const critical = consoleErrors.filter((t) => !/supabase|failed to fetch|network|ERR_|NEXT_PUBLIC/i.test(t));
    expect(critical, `Errores criticos de consola: ${critical.join(' | ')}`).toEqual([]);
  });

  test('admin: carga /admin sin desborde, sin errores graves y con menu lateral visible cuando exista', async ({ page }) => {
    const { pageErrors, consoleErrors } = trackErrors(page);
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    await expect(page.locator('body')).toBeVisible();
    const adminShell = page.locator('.admin-shell, .admin-auth-page, .admin-auth-box, .admin-loading').first();
    await expect(adminShell).toBeVisible();
    await assertNoHorizontalOverflow(page, 'Admin inicial');

    // Si el sidebar existe (sesion admin/dashboard), debe estar visible y dentro del viewport sin desbordar.
    const sidebar = page.locator('.admin-sidebar').first();
    if (await sidebar.count()) {
      await expect(sidebar).toBeVisible();
      const box = await sidebar.boundingBox();
      const viewport = page.viewportSize();
      expect(box, 'Sidebar sin bounding box').not.toBeNull();
      if (box && viewport) {
        expect(box.x, 'Sidebar se sale por la izquierda').toBeGreaterThanOrEqual(-1);
        expect(box.y, 'Sidebar se sale por arriba').toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width, 'Sidebar se sale por la derecha').toBeLessThanOrEqual(viewport.width + 2);
        expect(box.y + box.height, 'Sidebar se sale por abajo').toBeLessThanOrEqual(viewport.height + 2);
      }

      // Links/acciones visibles del menú (solo verificación de presencia, sin clicks destructivos)
      const navLabels = ['Operación', 'Clientes', 'Eventos', 'Boletas', 'Nuevo evento'];
      for (const label of navLabels) {
        const item = sidebar.getByText(label, { exact: false }).first();
        if (await item.count()) await expect(item).toBeVisible();
      }
      await assertNoHorizontalOverflow(page, 'Admin con sidebar visible');
    } else {
      test.info().annotations.push({ type: 'note', description: 'No hay sidebar (probable login/auth); se validó carga y layout seguro.' });
    }

    expect(pageErrors, `Errores de pagina en /admin: ${pageErrors.join(' | ')}`).toEqual([]);
    const critical = consoleErrors.filter((t) => !/supabase|failed to fetch|network|ERR_|NEXT_PUBLIC/i.test(t));
    expect(critical, `Errores criticos de consola en /admin: ${critical.join(' | ')}`).toEqual([]);
  });
});
