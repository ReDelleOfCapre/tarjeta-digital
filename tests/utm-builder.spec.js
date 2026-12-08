const { test, expect } = require('@playwright/test');

async function loginDemo(page) {
  const res = await page.request.post('http://localhost:3000/api/auth/demo');
  const data = await res.json();
  expect(data.token).toBeTruthy();
  const userObj = Object.assign({ id: 1, nombre: 'Demo', terms_accepted: true }, data.usuario || {}, { terms_accepted: true });
  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('token', token);
    localStorage.setItem('usuario', JSON.stringify(user));
  }, { token: data.token, user: userObj });
}

test.describe('VYNK UTM Campaign Link Builder', () => {
  test('genera enlaces con parámetros UTM por canal y sanitiza el nombre de campaña', async ({ page }) => {
    await loginDemo(page);
    await page.goto('/compartir.html?id=20&slug=demo-vynk', { waitUntil: 'load' });

    const preview = page.locator('#utm-preview-url');
    await expect(preview).toBeVisible({ timeout: 15000 });
    await expect(preview).toContainText('utm_source=instagram');
    await expect(preview).toContainText('utm_medium=bio');

    // Cambiar canal a QR Mostrador y agregar campaña con acentos/espacios
    await page.locator('#utm-channel-pills [data-channel="qr_mesa"]').click();
    await page.locator('#utm-campaign-input').fill('Menú Especial Día 1!');

    await expect(preview).toContainText('utm_source=qr_stand');
    await expect(preview).toContainText('utm_medium=print');
    await expect(preview).toContainText('utm_campaign=menu-especial-dia-1');
  });
});
