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

test.describe('VYNK Analytics Export & Executive Report', () => {
  test('expone barra de exportación, genera CSV seguro (anti-formula injection) y resumen ejecutivo', async ({ page }) => {
    await loginDemo(page);
    await page.goto('/analytics.html', { waitUntil: 'load' });

    await expect(page.locator('#btn-export-csv')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#btn-copy-summary')).toBeVisible();
    await expect(page.locator('#btn-print-report')).toBeVisible();

    const result = await page.evaluate(() => ({
      csv: window.buildVynkAnalyticsCsv(),
      summary: window.buildVynkExecutiveSummary(),
      sanitized: window.vynkCsvCell('=CMD|"/C calc"!A0')
    }));

    expect(result.csv).toContain('Seccion,Metrica,Valor,Fecha');
    expect(result.csv).toContain('Visitas Totales');
    expect(result.csv).toContain('Tasa de Conversion');
    expect(result.summary).toContain('Reporte Ejecutivo VYNK');
    expect(result.sanitized.startsWith('"\'=') || result.sanitized.startsWith("'=CMD")).toBe(true);
  });
});
