const { test, expect } = require('@playwright/test');
const { isSafePublicUrl, fetchUrlMetadata } = require('../services/metadataService');

test.describe('VYNK Security Regression — SSRF Guard & Safe Metadata Scraper', () => {
  test('bloquea URLs internas, loopback, RFC1918 y cloud metadata (169.254.169.254)', async () => {
    const dangerous = [
      'http://127.0.0.1:3000/api/health',
      'http://localhost:3000/admin',
      'http://169.254.169.254/latest/meta-data/',
      'http://10.0.0.1/secret',
      'http://192.168.1.1/router',
      'http://172.16.0.5/internal',
      'http://[::1]:3000/',
      'file:///etc/passwd',
      'javascript:alert(1)'
    ];
    for (const u of dangerous) {
      expect(isSafePublicUrl(u), `Debió bloquear ${u}`).toBe(false);
    }
    expect(isSafePublicUrl('https://github.com')).toBe(true);

    const res = await fetchUrlMetadata('http://169.254.169.254/latest/meta-data/');
    expect(res.blocked).toBe(true);
    expect(res.success).toBe(false);
  });

  test('POST /api/metadata rechaza silenciosamente destinos SSRF sin filtrar datos internos', async ({ request }) => {
    const res = await request.post('/api/metadata', {
      data: { url: 'http://127.0.0.1:3000/api/health' }
    });
    expect(res.ok()).toBeTruthy();
    const data = await res.json();
    expect(data.blocked).toBe(true);
    expect(data.success).toBe(false);
  });

  test('POST /api/pagos/solicitar rechaza comprobante_url con javascript: (Stored XSS)', async ({ request }) => {
    const authRes = await request.post('/api/auth/demo');
    const auth = await authRes.json();
    const res = await request.post('/api/pagos/solicitar', {
      headers: { Authorization: 'Bearer ' + auth.token },
      data: { plan: 'mensual', comprobante_url: 'javascript:alert(document.cookie)' }
    });
    expect(res.status()).toBe(400);
  });

  test('GET y POST /api/workspaces/:id/members bloquean acceso IDOR a workspaces ajenos o inexistentes', async ({ request }) => {
    const authRes = await request.post('/api/auth/demo');
    const auth = await authRes.json();
    const headers = { Authorization: 'Bearer ' + auth.token };

    const getRes = await request.get('/api/workspaces/999999/members', { headers });
    expect([403, 404]).toContain(getRes.status());

    const postRes = await request.post('/api/workspaces/999999/members', {
      headers,
      data: { email: 'demo@vynk.app', role: 'Admin' }
    });
    expect([403, 404]).toContain(postRes.status());
  });

  test('POST /api/admin/login rechaza llave incorrecta con 401', async ({ request }) => {
    const res = await request.post('/api/admin/login', {
      data: { key: 'llave-invalida-de-prueba' }
    });
    expect(res.status()).toBe(401);
  });
});
