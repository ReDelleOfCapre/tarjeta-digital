const { test, expect } = require('@playwright/test');

test.describe('VYNK Platform Hardening, Observability & Accessibility', () => {
  test('/api/health expone versión, proveedor IA y headers de observabilidad', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.ok()).toBeTruthy();

    const headers = res.headers();
    expect(headers['x-request-id']).toBeTruthy();
    expect(headers['server-timing']).toMatch(/app;dur=/);
    expect(headers['x-powered-by']).toBeUndefined();

    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.version).toBeTruthy();
    expect(['deterministic', 'gemini', 'openai']).toContain(body.aiProvider);
  });

  test('/css/vynk-motion.css responde 200 con Cache-Control y tokens MotionSites/Curated', async ({ request }) => {
    const res = await request.get('/css/vynk-motion.css');
    expect(res.status()).toBe(200);
    expect(res.headers()['cache-control']).toContain('max-age=');
    const css = await res.text();
    expect(css).toContain('--ms-bevel-top');
    expect(css).toContain('ms-sheen');
    expect(css).toContain('ms-gradient-shift');
  });

  test('la landing page respeta accesibilidad WCAG en viewport (sin user-scalable=no)', async ({ page }) => {
    await page.goto('/');
    const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewport).toContain('width=device-width');
    expect(viewport).not.toContain('user-scalable=no');
  });
});
