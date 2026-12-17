const express = require('express');
const router = express.Router();
const db = require('../database/db');
const auth = require('../middleware/auth');
const requireQuota = require('../middleware/quota');
const { getEmbed } = require('../utils/embeds');

const DANGEROUS_SCHEME_RE = /^\s*(javascript|vbscript|data):/i;

const parsePositiveInt = (val) => {
  const n = parseInt(val, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
};

const hasDangerousUrl = (obj) => {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of ['url', 'href', 'link', 'enlace', 'cta_url']) {
    if (typeof obj[key] === 'string' && DANGEROUS_SCHEME_RE.test(obj[key])) {
      return true;
    }
  }
  return false;
};

const parseBlockContent = (contenido) => {
  if (contenido === undefined || contenido === null) return {};
  if (typeof contenido === 'string') {
    try {
      const parsed = JSON.parse(contenido);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  if (typeof contenido === 'object') return { ...contenido };
  return null;
};

// Marca el perfil como modificado (§28) para "última modificación" en el dashboard.
const touchPerfil = async (perfilId) => {
  if (!perfilId) return;
  try {
    await db.prepare('UPDATE perfiles SET updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(perfilId);
  } catch (e) {}
};

router.get('/perfiles/:perfilId/bloques', auth, async (req, res) => {
  try {
    const perfilId = parsePositiveInt(req.params.perfilId);
    if (!perfilId) return res.status(400).json({ error: 'ID de perfil inválido.' });

    const perfil = await db.prepare('SELECT usuario_id FROM perfiles WHERE id = ?').get(perfilId);

    if (!perfil) return res.status(404).json({ error: 'Perfil no encontrado.' });
    if (perfil.usuario_id !== req.user.id) return res.status(403).json({ error: 'Acceso denegado.' });

    const bloques = await db.prepare('SELECT * FROM bloques WHERE perfil_id = ? ORDER BY orden ASC').all(perfilId);
    res.json(bloques);
  } catch (err) {
    console.error('Error listando bloques:', err);
    res.status(500).json({ error: 'Error al listar bloques' });
  }
});

router.post('/perfiles/:perfilId/bloques', auth, requireQuota, async (req, res) => {
  try {
    const perfilId = parsePositiveInt(req.params.perfilId);
    if (!perfilId) return res.status(400).json({ error: 'ID de perfil inválido.' });

    const perfil = await db.prepare('SELECT usuario_id FROM perfiles WHERE id = ?').get(perfilId);

    if (!perfil) return res.status(404).json({ error: 'Perfil no encontrado.' });
    if (perfil.usuario_id !== req.user.id) return res.status(403).json({ error: 'Acceso denegado.' });

    const countRow = await db.prepare('SELECT COUNT(*) as total FROM bloques WHERE perfil_id = ?').get(perfilId);
    const count = countRow ? Number(countRow.total) : 0;

    if (req.user.plan !== 'paid' && count >= 6) {
      return res.status(403).json({ error: 'Límite de bloques alcanzado en plan gratuito. Actualiza a premium.' });
    }

    const { tipo, contenido } = req.body;
    if (typeof tipo !== 'string' || !tipo.trim() || tipo.trim().length > 50) {
      return res.status(400).json({ error: 'Tipo de bloque inválido.' });
    }

    const parsedContent = parseBlockContent(contenido);
    if (!parsedContent) {
      return res.status(400).json({ error: 'Contenido JSON de bloque inválido.' });
    }
    if (hasDangerousUrl(parsedContent)) {
      return res.status(400).json({ error: 'URL no permitida en el bloque.' });
    }

    // Nunca aceptar embed_html arbitrario del cliente (previene Stored XSS)
    delete parsedContent.embed_html;

    const cleanTipo = tipo.trim();
    if (['spotify', 'youtube', 'tweet', 'tiktok'].includes(cleanTipo) && typeof parsedContent.url === 'string') {
      const embedInfo = getEmbed(parsedContent.url);
      if (embedInfo.html) {
        parsedContent.embed_html = embedInfo.html;
      }
    }

    const maxRow = await db.prepare('SELECT MAX(orden) as max FROM bloques WHERE perfil_id = ?').get(perfilId);
    const maxOrden = (maxRow && maxRow.max) ? Number(maxRow.max) : 0;
    const ordenFinal = Number.isInteger(req.body.orden) ? req.body.orden : maxOrden + 1;

    const result = await db.prepare(
      'INSERT INTO bloques (perfil_id, tipo, contenido, orden) VALUES (?, ?, ?, ?)'
    ).run(perfilId, cleanTipo, JSON.stringify(parsedContent), ordenFinal);

    const newBloque = await db.prepare('SELECT * FROM bloques WHERE id = ?').get(result.lastInsertRowid);
    await touchPerfil(perfilId);
    res.status(201).json(newBloque);
  } catch (err) {
    console.error('Error creando bloque:', err);
    res.status(500).json({ error: 'Error al crear bloque' });
  }
});

router.put('/bloques/:id', auth, requireQuota, async (req, res) => {
  try {
    const bloqueId = parsePositiveInt(req.params.id);
    if (!bloqueId) return res.status(400).json({ error: 'ID de bloque inválido.' });

    const bloque = await db.prepare(`
      SELECT b.*, p.usuario_id
      FROM bloques b
      JOIN perfiles p ON b.perfil_id = p.id
      WHERE b.id = ?
    `).get(bloqueId);

    if (!bloque) return res.status(404).json({ error: 'Bloque no encontrado.' });
    if (bloque.usuario_id !== req.user.id) return res.status(403).json({ error: 'Acceso denegado.' });

    const { contenido, visible, orden } = req.body;
    let contentToSave = bloque.contenido;

    if (contenido !== undefined && contenido !== null) {
      const parsedContent = parseBlockContent(contenido);
      if (!parsedContent) {
        return res.status(400).json({ error: 'Contenido JSON de bloque inválido.' });
      }
      if (hasDangerousUrl(parsedContent)) {
        return res.status(400).json({ error: 'URL no permitida en el bloque.' });
      }

      delete parsedContent.embed_html;
      if (['spotify', 'youtube', 'tweet', 'tiktok'].includes(bloque.tipo) && typeof parsedContent.url === 'string') {
        const embedInfo = getEmbed(parsedContent.url);
        if (embedInfo.html) {
          parsedContent.embed_html = embedInfo.html;
        }
      }
      contentToSave = JSON.stringify(parsedContent);
    }

    const visibleToSave = visible !== undefined ? (visible ? 1 : 0) : bloque.visible;
    const ordenToSave = Number.isInteger(orden) ? orden : bloque.orden;

    await db.prepare(
      'UPDATE bloques SET contenido = ?, visible = ?, orden = ? WHERE id = ?'
    ).run(contentToSave, visibleToSave, ordenToSave, bloqueId);

    const updatedBloque = await db.prepare('SELECT * FROM bloques WHERE id = ?').get(bloqueId);
    await touchPerfil(bloque.perfil_id);
    res.json(updatedBloque);
  } catch (err) {
    console.error('Error actualizando bloque:', err);
    res.status(500).json({ error: 'Error al actualizar bloque' });
  }
});

router.post('/bloques/:id/duplicar', auth, requireQuota, async (req, res) => {
  try {
    const bloqueId = parsePositiveInt(req.params.id);
    if (!bloqueId) return res.status(400).json({ error: 'ID de bloque inválido.' });

    const bloque = await db.prepare(`
      SELECT b.*, p.usuario_id
      FROM bloques b
      JOIN perfiles p ON b.perfil_id = p.id
      WHERE b.id = ?
    `).get(bloqueId);

    if (!bloque) return res.status(404).json({ error: 'Bloque no encontrado.' });
    if (bloque.usuario_id !== req.user.id) return res.status(403).json({ error: 'Acceso denegado.' });

    const countRow = await db.prepare('SELECT COUNT(*) as total FROM bloques WHERE perfil_id = ?').get(bloque.perfil_id);
    const count = countRow ? Number(countRow.total) : 0;
    if (req.user.plan !== 'paid' && count >= 6) {
      return res.status(403).json({ error: 'Límite de bloques alcanzado en plan gratuito. Actualiza a premium.' });
    }

    const maxRow = await db.prepare('SELECT MAX(orden) as max FROM bloques WHERE perfil_id = ?').get(bloque.perfil_id);
    const maxOrden = (maxRow && maxRow.max) ? Number(maxRow.max) : 0;

    const result = await db.prepare(
      'INSERT INTO bloques (perfil_id, tipo, contenido, visible, orden) VALUES (?, ?, ?, ?, ?)'
    ).run(bloque.perfil_id, bloque.tipo, bloque.contenido, bloque.visible, maxOrden + 1);

    const newBloque = await db.prepare('SELECT * FROM bloques WHERE id = ?').get(result.lastInsertRowid);
    await touchPerfil(bloque.perfil_id);
    res.status(201).json(newBloque);
  } catch (err) {
    console.error('Error duplicando bloque:', err);
    res.status(500).json({ error: 'Error al duplicar bloque' });
  }
});

router.delete('/bloques/:id', auth, requireQuota, async (req, res) => {
  try {
    const bloqueId = parsePositiveInt(req.params.id);
    if (!bloqueId) return res.status(400).json({ error: 'ID de bloque inválido.' });

    const bloque = await db.prepare(`
      SELECT b.id, b.perfil_id, p.usuario_id
      FROM bloques b
      JOIN perfiles p ON b.perfil_id = p.id
      WHERE b.id = ?
    `).get(bloqueId);

    if (!bloque) return res.status(404).json({ error: 'Bloque no encontrado.' });
    if (bloque.usuario_id !== req.user.id) return res.status(403).json({ error: 'Acceso denegado.' });

    await db.prepare('DELETE FROM bloques WHERE id = ?').run(bloqueId);
    await touchPerfil(bloque.perfil_id);
    res.json({ ok: true, mensaje: 'Bloque eliminado correctamente' });
  } catch (err) {
    console.error('Error eliminando bloque:', err);
    res.status(500).json({ error: 'Error al eliminar bloque' });
  }
});

router.put('/perfiles/:perfilId/bloques/reorder', auth, requireQuota, async (req, res) => {
  try {
    const perfilId = parsePositiveInt(req.params.perfilId);
    if (!perfilId) return res.status(400).json({ error: 'ID de perfil inválido.' });

    const perfil = await db.prepare('SELECT usuario_id FROM perfiles WHERE id = ?').get(perfilId);

    if (!perfil) return res.status(404).json({ error: 'Perfil no encontrado.' });
    if (perfil.usuario_id !== req.user.id) return res.status(403).json({ error: 'Acceso denegado.' });

    const { orden } = req.body;
    if (!Array.isArray(orden) || orden.length > 200) {
      return res.status(400).json({ error: 'Formato de orden inválido.' });
    }

    for (let i = 0; i < orden.length; i++) {
      const id = parsePositiveInt(orden[i]);
      if (!id) continue;
      await db.prepare('UPDATE bloques SET orden = ? WHERE id = ? AND perfil_id = ?').run(i, id, perfilId);
    }

    await touchPerfil(perfilId);
    res.json({ ok: true, mensaje: 'Orden actualizado' });
  } catch (err) {
    console.error('Error reordenando bloques:', err);
    res.status(500).json({ error: 'Error al reordenar bloques' });
  }
});

module.exports = router;
