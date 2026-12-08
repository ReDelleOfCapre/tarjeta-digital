const { test, expect } = require('@playwright/test');

test.describe('VYNK GEO / SEO — Schema.org JSON-LD & robots.txt', () => {
  test('/robots.txt responde 200 y protege /api/ y /admin permitiendo /u/', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const txt = await res.text();
    expect(txt).toContain('Allow: /u/');
    expect(txt).toContain('Disallow: /api/');
    expect(txt).toContain('Disallow: /admin');
  });

  test('la tarjeta pública inyecta Schema.org JSON-LD válido en <head>', async ({ page, request }) => {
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
    const rawJson = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(rawJson).toBeTruthy();

    const parsed = JSON.parse(rawJson);
    expect(parsed['@context']).toBe('https://schema.org');
    expect(['Person', 'LocalBusiness', 'Restaurant', 'Event']).toContain(parsed['@type']);
    expect(parsed.name).toBeTruthy();
    expect(parsed.url).toContain('/u/' + target.slug);
  });
});
