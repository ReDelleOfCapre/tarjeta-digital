const { test, expect } = require('@playwright/test');

test.describe('VYNK Public Card Viral Loop (WhatsApp Forward + Footer Ref)', () => {
  test('expone botón de reenvío por WhatsApp con UTM y enlace viral de referido en el footer', async ({ page, request }) => {
    const authRes = await request.post('http://localhost:3000/api/auth/demo');
    const auth = await authRes.json();
    const listRes = await request.get('http://localhost:3000/api/perfiles', {
      headers: { Authorization: 'Bearer ' + auth.token }
    });
    const listData = await listRes.json();
    const perfiles = Array.isArray(listData) ? listData : (listData.perfiles || []);
    const target = perfiles.find((p) => p && p.slug);
    expect(target).toBeTruthy();

    await page.goto('/u/' + target.slug, { waitUntil: 'domcontentloaded' });

    const waBtn = page.locator('#btn-share-whatsapp');
    await expect(waBtn).toBeVisible({ timeout: 15000 });
    const waHref = await waBtn.getAttribute('href');
    expect(waHref).toContain('https://wa.me/?text=');
    expect(waHref).toContain('/u/' + target.slug);
    expect(waHref).toContain('utm_source%3Dwhatsapp');
    expect(await waBtn.getAttribute('data-action')).toBe('compartir_whatsapp');

    const footerLink = page.locator('#vynk-viral-footer-link');
    await expect(footerLink).toBeVisible();
    const footerHref = await footerLink.getAttribute('href');
    expect(footerHref).toContain('ref=' + target.slug);
    expect(footerHref).toContain('utm_source=card_footer');
  });
});
