const { test, expect } = require('@playwright/test');

test.describe('VYNK Lead Inbox (Mini-CRM de Contactos Capturados)', () => {
  test('captura lead, muestra en analytics.html, filtra, exporta CSV y elimina con 2 clics', async ({ page, request }) => {
    // 1. Autenticación demo y obtener perfil real
    const authRes = await request.post('/api/auth/demo');
    expect(authRes.ok()).toBeTruthy();
    const auth = await authRes.json();
    const headers = { Authorization: 'Bearer ' + auth.token };

    const perfilesRes = await request.get('/api/perfiles', { headers });
    const perfiles = await perfilesRes.json();
    expect(Array.isArray(perfiles) && perfiles.length > 0).toBeTruthy();
    const perfilId = perfiles[0].id;

    // 2. Validar hardening de routes/suscriptores.js (IDs no numéricos y email con ? para mailto injection)
    const badIdRes = await request.get('/api/perfiles/12abc/suscriptores', { headers });
    expect(badIdRes.status()).toBe(400);

    const badEmailRes = await request.post(`/api/perfiles/${perfilId}/suscribir`, {
      data: { nombre: 'Atacante', email: 'evil@test.com?bcc=spy@evil.com' }
    });
    expect(badEmailRes.status()).toBe(400);

    // 3. Capturar lead válido con correo único
    const uniqueEmail = `lead.inbox.${Date.now()}@vynk-test.mx`;
    const leadNombre = 'Sofía Méndez <CRM>';
    const subRes = await request.post(`/api/perfiles/${perfilId}/suscribir`, {
      data: { nombre: leadNombre, email: uniqueEmail }
    });
    expect(subRes.status()).toBe(201);

    // 4. Sembrar sesión demo en localStorage y abrir analytics.html?id=perfilId
    await page.addInitScript(({ token, usuario }) => {
      localStorage.setItem('token', token);
      localStorage.setItem('usuario', JSON.stringify({ ...usuario, terms_accepted: true }));
    }, { token: auth.token, usuario: auth.usuario });

    await page.goto(`/analytics.html?id=${perfilId}`);

    // Verificar que el lead aparece escapado (sin HTML injection) y con enlace mailto seguro
    const leadItem = page.locator('#leads-list .lead-item', { hasText: uniqueEmail });
    await expect(leadItem).toBeVisible({ timeout: 15000 });
    await expect(leadItem.locator('.lead-name')).toHaveText(leadNombre);

    const mailHref = await leadItem.locator('a[href^="mailto:"]').getAttribute('href');
    expect(mailHref).toBe('mailto:' + uniqueEmail.split('@').map(encodeURIComponent).join('@'));

    // 5. Filtrar en tiempo real por correo
    await page.fill('#leads-search-input', uniqueEmail);
    await expect(page.locator('#leads-list .lead-item')).toHaveCount(1);

    await page.fill('#leads-search-input', 'no-existe-esta-busqueda-xyz');
    await expect(page.locator('#leads-list')).toContainText('No se encontraron contactos');

    // Limpiar filtro
    await page.fill('#leads-search-input', '');
    await expect(leadItem).toBeVisible();

    // 6. Verificar descarga CSV
    const downloadPromise = page.waitForEvent('download');
    await page.click('#btn-export-leads-csv');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('vynk-leads-');

    // 7. Eliminar con confirmación de 2 clics
    const delBtn = leadItem.locator('[data-lead-delete-id]');
    await delBtn.click();
    await expect(delBtn).toHaveText('¿Confirmar?');
    await delBtn.click();

    await expect(page.locator('#leads-list .lead-item', { hasText: uniqueEmail })).toHaveCount(0, { timeout: 10000 });
  });
});
