const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const db = require('../database/db');
const auth = require('../middleware/auth');

const subscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Intenta de nuevo en unos minutos.' }
});

const STRICT_INT_RE = /^[1-9]\d*$/;
const STRICT_EMAIL_RE = /^[^\s@?&#<>",;]+@[^\s@?&#<>",;]+\.[^\s@?&#<>",;]+$/;

function parseStrictPositiveInt(raw) {
  const s = String(raw || '').trim();
  if (!STRICT_INT_RE.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

router.post('/perfiles/:perfilId/suscribir', subscribeLimiter, async (req, res) => {
  const perfilId = parseStrictPositiveInt(req.params.perfilId);
  if (!perfilId) {
    return res.status(400).json({ error: 'ID de perfil inválido.' });
  }

  const rawEmail = String((req.body && req.body.email) || '').trim().toLowerCase();
  const rawNombre = String((req.body && req.body.nombre) || '').trim().slice(0, 140);

  if (!rawEmail || rawEmail.length > 254 || !STRICT_EMAIL_RE.test(rawEmail)) {
    return res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
  }

  try {
    const perfil = await db.prepare('SELECT id FROM perfiles WHERE id = ?').get(perfilId);
    if (!perfil) {
      return res.status(404).json({ error: 'Perfil no encontrado.' });
    }

    await db.prepare(
      'INSERT INTO suscriptores (perfil_id, email, nombre) VALUES (?, ?, ?)'
    ).run(perfilId, rawEmail, rawNombre || null);
    res.status(201).json({ ok: true });
  } catch (err) {
    if (err.message && (err.message.includes('UNIQUE') || err.message.includes('duplicate'))) {
      return res.status(400).json({ error: 'Ya compartiste tu contacto con este perfil.' });
    }
    console.error('Error al suscribir:', err);
    res.status(500).json({ error: 'Error del servidor al intentar suscribirse.' });
  }
});

router.get('/perfiles/:perfilId/suscriptores', auth, async (req, res) => {
  try {
    const perfilId = parseStrictPositiveInt(req.params.perfilId);
    if (!perfilId) return res.status(400).json({ error: 'ID de perfil inválido.' });

    const perfil = await db.prepare('SELECT usuario_id FROM perfiles WHERE id = ?').get(perfilId);

    if (!perfil) return res.status(404).json({ error: 'Perfil no encontrado.' });
    if (perfil.usuario_id !== req.user.id) return res.status(403).json({ error: 'Acceso denegado.' });

    const rows = await db.prepare(
      'SELECT id, perfil_id, email, nombre, fecha FROM suscriptores WHERE perfil_id = ? ORDER BY fecha DESC LIMIT 501'
    ).all(perfilId);

    if (rows.length > 500) {
      res.setHeader('X-Leads-Truncated', 'true');
      return res.json(rows.slice(0, 500));
    }

    res.json(rows);
  } catch (err) {
    console.error('Error listando suscriptores:', err);
    res.status(500).json({ error: 'Error al listar suscriptores' });
  }
});

router.delete('/suscriptores/:id', auth, async (req, res) => {
  try {
    const subId = parseStrictPositiveInt(req.params.id);
    if (!subId) return res.status(400).json({ error: 'ID de suscriptor inválido.' });

    const sub = await db.prepare(`
      SELECT s.id, p.usuario_id
      FROM suscriptores s
      JOIN perfiles p ON s.perfil_id = p.id
      WHERE s.id = ?
    `).get(subId);

    if (!sub) return res.status(404).json({ error: 'Suscriptor no encontrado.' });
    if (sub.usuario_id !== req.user.id) return res.status(403).json({ error: 'Acceso denegado.' });

    await db.prepare('DELETE FROM suscriptores WHERE id = ?').run(subId);
    res.json({ ok: true, mensaje: 'Suscriptor eliminado correctamente.' });
  } catch (err) {
    console.error('Error eliminando suscriptor:', err);
    res.status(500).json({ error: 'Error al eliminar suscriptor' });
  }
});

module.exports = router;
