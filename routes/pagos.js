const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const db = require('../database/db');
const auth = require('../middleware/auth');

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes de pago. Intenta de nuevo en unos minutos.' }
});

function isValidReceiptUrl(url) {
  const s = String(url || '').trim();
  if (!s || s.length > 500) return false;
  if (s.startsWith('/uploads/')) return !s.includes('..');
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch (_) {
    return false;
  }
}

router.use(auth);

router.post('/solicitar', paymentLimiter, async (req, res) => {
  try {
    const { plan, comprobante_url } = req.body || {};

    if (!plan || !['mensual', 'anual'].includes(plan)) {
      return res.status(400).json({ error: 'Plan inválido' });
    }
    if (!comprobante_url || !isValidReceiptUrl(comprobante_url)) {
      return res.status(400).json({ error: 'Se requiere una URL válida de comprobante (http/https o /uploads/).' });
    }

    const monto = plan === 'mensual' ? 149 : 1499;

    await db.prepare(`
      INSERT INTO pagos (usuario_id, plan, monto, comprobante_url, estado)
      VALUES (?, ?, ?, ?, 'pendiente')
    `).run(req.user.id, plan, monto, comprobante_url.trim());

    res.json({ ok: true, mensaje: 'Solicitud recibida' });
  } catch (err) {
    console.error('Error al solicitar pago:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

router.get('/mis-pagos', async (req, res) => {
  try {
    const pagos = await db.prepare(`
      SELECT id, plan, monto, comprobante_url, estado, motivo_rechazo, fecha_solicitud, fecha_resolucion
      FROM pagos
      WHERE usuario_id = ?
      ORDER BY fecha_solicitud DESC
    `).all(req.user.id);

    res.json({ pagos });
  } catch (err) {
    console.error('Error al obtener pagos:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});

module.exports = router;
