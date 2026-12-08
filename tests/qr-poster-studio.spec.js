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

test.describe('VYNK QR Print Poster Studio (1080x1520 PNG)', () => {
  test('renderiza el póster en alta resolución, cambia de tema y exporta PNG válido', async ({ page }) => {
    await loginDemo(page);

    await page.goto('/compartir.html?id=20&slug=demo-vynk', { waitUntil: 'load' });

    const canvas = page.locator('#qr-poster-canvas');
    await expect(canvas).toBeVisible({ timeout: 15000 });
    await expect(canvas).toHaveAttribute('data-poster-rendered', 'true', { timeout: 10000 });
    await expect(canvas).toHaveAttribute('data-poster-theme', 'obsidian');

    // Cambiar tema a Noir Wine y actualizar CTA
    await page.locator('#qr-poster-themes [data-theme-id="wine"]').click();
    await expect(canvas).toHaveAttribute('data-poster-theme', 'wine');

    await page.locator('#qr-poster-cta').fill('Escanea para reservar tu mesa');
    const dataUrl = await page.evaluate(() => {
      window.renderVynkQrPoster();
      return document.getElementById('qr-poster-canvas').toDataURL('image/png');
    });
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(dataUrl.length).toBeGreaterThan(5000);
  });
});
