const { test, expect } = require('@playwright/test');

test.describe('VYNK GEO / SEO — llms.txt & Dynamic sitemap.xml', () => {
  test('/llms.txt responde 200 y describe la plataforma para buscadores IA', async ({ request }) => {
    const res = await request.get('/llms.txt');
    expect(res.status()).toBe(200);
    const txt = await res.text();
    expect(txt).toContain('# VYNK');
    expect(txt).toContain('/sitemap.xml');
    expect(txt).toContain('Gemini 4');
  });

  test('/sitemap.xml responde 200 con XML válido e incluye rutas públicas', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/xml');
    const xml = await res.text();
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain('/planes.html');
  });
});
