// ============================================
// VYNK GEO / SEO — Schema.org JSON-LD Builder
// Genera datos estructurados para Google Search
// y buscadores de IA (ChatGPT, Perplexity, Gemini).
// Escapa <, >, & para prevenir breakout XSS.
// ============================================

function resolveSchemaType(tipo) {
  const t = String(tipo || '').toLowerCase().trim();
  if (t.includes('restaur') || t.includes('food') || t.includes('taquer') || t.includes('cafe')) {
    return 'Restaurant';
  }
  if (t.includes('negocio') || t.includes('business') || t.includes('corporat') || t.includes('empresa') || t.includes('tienda')) {
    return 'LocalBusiness';
  }
  if (t.includes('event')) {
    return 'Event';
  }
  return 'Person';
}

function extractSameAs(bloques) {
  const seen = new Set();
  const list = [];
  (bloques || []).forEach((b) => {
    let c = b && (b.contenido || b.content);
    if (typeof c === 'string') {
      try { c = JSON.parse(c); } catch (_) { c = null; }
    }
    if (!c || typeof c !== 'object') return;
    if (Array.isArray(c.redes)) {
      c.redes.forEach((r) => {
        const u = r && typeof r.url === 'string' ? r.url.trim() : '';
        if (/^https?:\/\//i.test(u) && !seen.has(u)) {
          seen.add(u);
          list.push(u);
        }
      });
    }
    if (typeof c.url === 'string' && /^https?:\/\//i.test(c.url.trim()) && !seen.has(c.url.trim())) {
      seen.add(c.url.trim());
      list.push(c.url.trim());
    }
  });
  return list.slice(0, 10);
}

function safeJsonLd(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function buildProfileJsonLd(perfil, bloques, baseUrl, ogImage) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const slug = String((perfil && perfil.slug) || '').trim();
  const data = {
    '@context': 'https://schema.org',
    '@type': resolveSchemaType(perfil && perfil.tipo),
    name: String((perfil && perfil.nombre_perfil) || 'Perfil VYNK').trim(),
    description: String((perfil && perfil.bio) || 'Tarjeta digital de contacto creada en VYNK.').trim(),
    url: cleanBase + '/u/' + encodeURIComponent(slug)
  };
  if (ogImage && /^https?:\/\//i.test(ogImage)) {
    data.image = ogImage;
  }
  const sameAs = extractSameAs(bloques);
  if (sameAs.length) {
    data.sameAs = sameAs;
  }
  return `<script type="application/ld+json">${safeJsonLd(data)}</script>`;
}

module.exports = { buildProfileJsonLd, resolveSchemaType, extractSameAs };
