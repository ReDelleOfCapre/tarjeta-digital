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

test.describe('VYNK Copilot — Asistente IA en Dashboard', () => {
  test('abre el panel flotante, consulta /api/intelligence/chat y cierra con Escape', async ({ page }) => {
    await loginDemo(page);

    let receivedMessage = null;
    await page.route('**/api/intelligence/chat', async (route) => {
      const payload = route.request().postDataJSON();
      receivedMessage = payload && payload.message;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'Coloca tu CTA de WhatsApp arriba y activa tu tarjeta NFC para duplicar clics.',
          provider: 'gemini',
          model: 'gemini-4-hydrogen'
        })
      });
    });

    await page.goto('/dashboard.html', { waitUntil: 'load' });

    const trigger = page.locator('#vynk-copilot-trigger');
    const panel = page.locator('#vynk-copilot-panel');
    await expect(trigger).toBeVisible({ timeout: 15000 });
    await expect(panel).toBeHidden();

    // Abrir Copilot
    await trigger.click();
    await expect(panel).toBeVisible();

    // Enviar pregunta vía chip rápido
    await page.locator('.vynk-copilot-chip').first().click();
    await expect(page.locator('#vynk-copilot-messages')).toContainText(
      'Coloca tu CTA de WhatsApp arriba y activa tu tarjeta NFC para duplicar clics.',
      { timeout: 10000 }
    );
    expect(receivedMessage).toBe('¿Cómo mejoro mi conversión?');

    // Cerrar con tecla Escape
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  });
});
