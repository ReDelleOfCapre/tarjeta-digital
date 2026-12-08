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

test.describe('VYNK Email Signature Generator (Gmail / Outlook)', () => {
  test('renderiza vista previa, cambia estilo y escapa XSS en firma HTML', async ({ page }) => {
    await loginDemo(page);
    await page.goto('/compartir.html?id=20&slug=demo-vynk', { waitUntil: 'load' });

    const preview = page.locator('#sig-preview-box');
    await expect(preview).toBeVisible({ timeout: 15000 });
    await expect(preview).toHaveAttribute('data-sig-style', 'corporate');

    await page.locator('#sig-role-input').fill('CEO <script>alert(1)</script> Sierra');
    await page.locator('#sig-phone-input').fill('+52 231 155 6138');
    await page.locator('#sig-style-pills [data-sig-style="minimal"]').click();

    await expect(preview).toHaveAttribute('data-sig-style', 'minimal');
    const html = await page.evaluate(() => window.buildVynkEmailSignature('minimal'));
    expect(html).toContain('<table');
    expect(html).toContain('utm_source=email&amp;utm_medium=signature');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
  });
});
