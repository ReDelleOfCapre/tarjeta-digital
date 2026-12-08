const { test, expect } = require('@playwright/test');

test.describe('VYNK 2-Way Lead Capture (Dejar mi contacto en Tarjeta Pública)', () => {
  test('abre el modal, envía contacto a /api/perfiles/:id/suscribir y cierra con Escape', async ({ page, request }) => {
    const authRes = await request.post('http://localhost:3000/api/auth/demo');
    const auth = await authRes.json();
    const listRes = await request.get('http://localhost:3000/api/perfiles', {
      headers: { Authorization: 'Bearer ' + auth.token }
    });
    const listData = await listRes.json();
    const perfiles = Array.isArray(listData) ? listData : (listData.perfiles || []);
    const target = perfiles.find((p) => p && p.slug);
    expect(target).toBeTruthy();

    let capturedBody = null;
    await page.route('**/api/perfiles/*/suscribir', async (route) => {
      capturedBody = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true })
      });
    });

    await page.goto('/u/' + target.slug, { waitUntil: 'domcontentloaded' });

    const btn = page.locator('#btn-exchange-contact');
    const modal = page.locator('#exchange-contact-modal');
    await expect(btn).toBeVisible({ timeout: 15000 });
    await expect(modal).toBeHidden();

    await btn.click();
    await expect(modal).toBeVisible();

    await page.locator('#exchange-name').fill('Andrea Morales');
    await page.locator('#exchange-email').fill('andrea@empresa.mx');
    await page.locator('#exchange-phone').fill('2311002233');
    await page.locator('#btn-submit-exchange').click();

    await expect(page.locator('#exchange-status')).toContainText('¡Contacto enviado!', { timeout: 10000 });
    expect(capturedBody).toEqual({
      nombre: 'Andrea Morales · 2311002233',
      email: 'andrea@empresa.mx'
    });

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  });
});
