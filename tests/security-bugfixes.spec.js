const { test, expect } = require('@playwright/test');
const { isSafePublicUrl, fetchUrlMetadata } = require('../services/metadataService');
const { getEmbed } = require('../utils/embeds');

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

  test('utils/embeds sanitiza URLs contra Stored XSS y tolera entradas no-string sin crashear', async () => {
    expect(() => getEmbed(null)).not.toThrow();
    expect(() => getEmbed(undefined)).not.toThrow();
    expect(getEmbed(null).html).toBeNull();

    const xssTikTok = getEmbed('https://www.tiktok.com/@user/video/7123456789012345678"><img src=x onerror=alert(1)>');
    expect(xssTikTok.html).toBeTruthy();
    expect(xssTikTok.html).not.toContain('onerror');
    expect(xssTikTok.html).not.toContain('<img');
    expect(xssTikTok.html).toContain('cite="https://www.tiktok.com/@user/video/7123456789012345678"');

    const xssTweet = getEmbed('https://x.com/user/status/1234567890"><script>alert(1)</script>');
    expect(xssTweet.html).toBeTruthy();
    expect(xssTweet.html).not.toContain('alert(1)');
    expect(xssTweet.html).toContain('href="https://x.com/i/status/1234567890"');

    const badYt = getEmbed('https://youtube.com/watch?v="><script>x');
    expect(badYt.html).toBeNull();
  });

  test('campos, bloques y estadisticas rechazan javascript: URLs, JSON inválido e IDs no numéricos con 400', async ({ request }) => {
    const authRes = await request.post('/api/auth/demo');
    const auth = await authRes.json();
    const headers = { Authorization: 'Bearer ' + auth.token };

    const perfilesRes = await request.get('/api/perfiles', { headers });
    const perfiles = await perfilesRes.json();
    const perfilId = Array.isArray(perfiles) && perfiles[0] ? perfiles[0].id : 1;

    // campos: rechaza javascript: y NaN ID
    const badCampo = await request.post(`/api/perfiles/${perfilId}/campos`, {
      headers,
      data: { tipo: 'web', valor: 'javascript:alert(1)', etiqueta: 'XSS' }
    });
    expect(badCampo.status()).toBe(400);

    const nanCampo = await request.get('/api/perfiles/abc/campos', { headers });
    expect(nanCampo.status()).toBe(400);

    // bloques: rechaza javascript: URL, JSON malformado y NaN ID
    const badBloqueUrl = await request.post(`/api/perfiles/${perfilId}/bloques`, {
      headers,
      data: { tipo: 'link', contenido: { url: 'javascript:alert(1)', titulo: 'Mal' } }
    });
    expect(badBloqueUrl.status()).toBe(400);

    const badBloqueJson = await request.post(`/api/perfiles/${perfilId}/bloques`, {
      headers,
      data: { tipo: 'texto', contenido: '{json-roto' }
    });
    expect(badBloqueJson.status()).toBe(400);

    const nanBloque = await request.get('/api/perfiles/abc/bloques', { headers });
    expect(nanBloque.status()).toBe(400);

    // estadisticas: rechaza NaN ID y perfil_id negativo
    const nanStats = await request.get('/api/estadisticas/perfiles/abc/estadisticas', { headers });
    expect(nanStats.status()).toBe(400);

    const negStats = await request.post('/api/estadisticas', {
      data: { perfil_id: -5, evento: 'visita' }
    });
    expect(negStats.status()).toBe(400);
  });

  test('frontend renderer neutraliza javascript: URLs y marca el día correcto en horario (Hoy)', async ({ page }) => {
    await page.goto('/index.html');
    await page.addScriptTag({ url: '/js/vynk-renderer.js' });

    const result = await page.evaluate(() => {
      const container = document.createElement('div');
      container.id = 'vynk-sec-test';
      document.body.appendChild(container);
      window.renderVynkProfile({
        nombre: 'Test <img src=x onerror=alert(1)>',
        bio: 'Bio segura',
        foto_url: 'javascript:alert(1)',
        blocks: [
          { type: 'link', content: { titulo: 'Sitio malicioso', url: 'javascript:alert(1)' } },
          { type: 'social_icons', content: { redes: [{ tipo: 'instagram', url: 'javascript:alert(2)' }] } },
          { type: 'horario', content: { titulo: 'Horario', dias: [
            { dia: 'Lunes', horario: '9-18' },
            { dia: 'Martes', horario: '9-18' },
            { dia: 'Miercoles', horario: '9-18' },
            { dia: 'Jueves', horario: '9-18' },
            { dia: 'Viernes', horario: '9-18' },
            { dia: 'Sabado', horario: '10-14' },
            { dia: 'Domingo', horario: 'Cerrado' }
          ] } }
        ]
      }, 'vynk-sec-test');

      const html = container.innerHTML;
      const todayRow = container.querySelector('.schedule-row.is-today .s-day');
      const dias = ['Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado', 'Domingo'];
      const expectedToday = dias[(new Date().getDay() + 6) % 7];
      return {
        hasJsScheme: /javascript:/i.test(html),
        todayText: todayRow ? todayRow.textContent : '',
        expectedToday
      };
    });

    expect(result.hasJsScheme).toBe(false);
    expect(result.todayText).toContain(result.expectedToday);
  });
});
