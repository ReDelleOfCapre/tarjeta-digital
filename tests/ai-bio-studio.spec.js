const { test, expect } = require('@playwright/test');

async function loginDemo(page) {
  const res = await page.request.post('http://localhost:3000/api/auth/demo');
  const data = await res.json();
  expect(data.token).toBeTruthy();
  await page.addInitScript((token) => {
    localStorage.setItem('token', token);
    localStorage.setItem('usuario', JSON.stringify({ id: 1, nombre: 'Demo' }));
  }, data.token);
}

test.describe('VYNK AI Bio Studio (Editor + Gemini 4 + Deshacer)', () => {
  test('permite elegir tono, generar bio vía /api/intelligence/bio y deshacer al texto anterior', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    await loginDemo(page);

    let capturedPayload = null;
    await page.route('**/api/intelligence/bio', async (route) => {
      capturedPayload = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          bio: 'Soluciones claras y resultados medibles en un solo toque.',
          tone: capturedPayload && capturedPayload.tone,
          provider: 'gemini',
          model: 'gemini-4-hydrogen',
          deterministic: false
        })
      });
    });

    await page.goto('/editor.html', { waitUntil: 'load' });
    await page.waitForFunction(() => typeof window.generateAiBio === 'function' && typeof window.selectAiBioTone === 'function');

    const nameInput = page.locator('#nombre_perfil');
    const bioInput = page.locator('#bio_perfil');
    await expect(bioInput).toBeVisible({ timeout: 15000 });

    await nameInput.fill('Estudio Sierra');
    await bioInput.fill('Bio original de prueba');

    // Seleccionar tono "Directo"
    const directoChip = page.locator('#ai-bio-tones [data-tone="directo"]');
    await directoChip.click();
    await expect(directoChip).toHaveClass(/active/);

    // Generar bio con IA VYNK
    await page.locator('#btn-generate-ai-bio').click();
    await expect(bioInput).toHaveValue('Soluciones claras y resultados medibles en un solo toque.', { timeout: 10000 });
    expect(capturedPayload).toBeTruthy();
    expect(capturedPayload.tone).toBe('directo');
    expect(capturedPayload.profile.nombre_perfil).toBe('Estudio Sierra');

    // Botón Deshacer visible y funcional
    const undoBtn = page.locator('#btn-undo-ai-bio');
    await expect(undoBtn).toBeVisible();
    await undoBtn.click();
    await expect(bioInput).toHaveValue('Bio original de prueba');
    await expect(undoBtn).toBeHidden();
  });
});
