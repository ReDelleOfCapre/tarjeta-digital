const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const db = require('../database/db');
const auth = require('../middleware/auth');

const leadsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes de contacto. Intenta de nuevo en unos minutos.' }
});

async function checkWorkspaceAccess(workspaceId, userId, requireAdmin) {
  if (!Number.isInteger(workspaceId) || workspaceId <= 0) return { ok: false, status: 400, error: 'Workspace inválido' };
  const ws = await db.prepare('SELECT id, owner_id FROM workspaces WHERE id = ?').get(workspaceId);
  if (!ws) return { ok: false, status: 404, error: 'Workspace no encontrado' };
  if (ws.owner_id === userId) return { ok: true, role: 'Admin' };
  const member = await db.prepare(
    'SELECT role FROM workspace_members WHERE workspace_id = ? AND usuario_id = ?'
  ).get(workspaceId, userId);
  if (!member) return { ok: false, status: 403, error: 'No tienes permiso para acceder a este workspace' };
  if (requireAdmin && member.role !== 'Admin') {
    return { ok: false, status: 403, error: 'Se requiere rol Admin para invitar miembros' };
  }
  return { ok: true, role: member.role };
}

router.get('/', auth, async (req, res) => {
  try {
    let workspaces = await db.prepare('SELECT * FROM workspaces WHERE owner_id = ? ORDER BY id ASC').all(req.user.id);

    if (!workspaces || workspaces.length === 0) {
      await db.prepare("INSERT INTO workspaces (nombre, owner_id, tipo) VALUES (?, ?, 'personal')").run(`Personal Workspace (${req.user.nombre})`, req.user.id);
      workspaces = await db.prepare('SELECT * FROM workspaces WHERE owner_id = ? ORDER BY id ASC').all(req.user.id);
    }

    res.json({ success: true, workspaces });
  } catch (err) {
    console.error('Error listando workspaces:', err);
    res.status(500).json({ error: 'Error al obtener espacios de trabajo' });
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const { nombre, tipo } = req.body;
    if (!nombre || !nombre.trim()) {
      return res.status(400).json({ error: 'El nombre del Workspace es obligatorio' });
    }

    const result = await db.prepare("INSERT INTO workspaces (nombre, owner_id, tipo) VALUES (?, ?, ?)").run(nombre.trim(), req.user.id, tipo || 'company');

    await db.prepare("INSERT INTO workspace_members (workspace_id, usuario_id, role) VALUES (?, ?, 'Admin')").run(result.lastInsertRowid, req.user.id);

    const workspace = await db.prepare('SELECT * FROM workspaces WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ success: true, workspace });
  } catch (err) {
    console.error('Error creando workspace:', err);
    res.status(500).json({ error: 'Error al crear espacio de trabajo' });
  }
});

router.get('/:id/members', auth, async (req, res) => {
  try {
    const workspaceId = parseInt(req.params.id, 10);
    const access = await checkWorkspaceAccess(workspaceId, req.user.id, false);
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const members = await db.prepare(`
      SELECT wm.id, wm.workspace_id, wm.usuario_id, wm.role, u.nombre, u.email, u.telefono
      FROM workspace_members wm
      JOIN usuarios u ON u.id = wm.usuario_id
      WHERE wm.workspace_id = ?
    `).all(workspaceId);

    res.json({ success: true, members });
  } catch (err) {
    console.error('Error listando miembros de equipo:', err);
    res.status(500).json({ error: 'Error al obtener miembros del equipo' });
  }
});

router.post('/:id/members', auth, async (req, res) => {
  try {
    const workspaceId = parseInt(req.params.id, 10);
    const access = await checkWorkspaceAccess(workspaceId, req.user.id, true);
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const { email, role } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: 'Correo electrónico obligatorio para invitar miembro' });
    }

    const targetUser = await db.prepare('SELECT id FROM usuarios WHERE email = ?').get(email.trim());
    if (!targetUser) {
      return res.status(404).json({ error: 'Usuario no encontrado con ese correo' });
    }

    const validRole = ['Admin', 'Editor', 'Viewer'].includes(role) ? role : 'Editor';
    await db.prepare("INSERT INTO workspace_members (workspace_id, usuario_id, role) VALUES (?, ?, ?)").run(workspaceId, targetUser.id, validRole);

    res.status(201).json({ success: true, mensaje: `Usuario invitado con rol ${validRole}` });
  } catch (err) {
    console.error('Error invitando miembro:', err);
    res.status(500).json({ error: 'Error al asignar miembro en el workspace' });
  }
});

router.post('/leads', leadsLimiter, async (req, res) => {
  try {
    const { perfil_id, nombre, email, telefono, mensaje } = req.body || {};
    if (!perfil_id || !nombre || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      return res.status(400).json({ error: 'Nombre y Email válidos son obligatorios' });
    }

    const result = await db.prepare(`
      INSERT INTO lead_captures (perfil_id, nombre, email, telefono, mensaje, webhook_status)
      VALUES (?, ?, ?, ?, ?, 'ready_for_crm')
    `).run(perfil_id, nombre.trim(), email.trim(), telefono || null, mensaje || null);

    res.status(201).json({ success: true, lead_id: result.lastInsertRowid, mensaje: 'Lead capturado con éxito y listo para sincronización CRM' });
  } catch (err) {
    console.error('Error capturando lead:', err);
    res.status(500).json({ error: 'Error al registrar prospecto' });
  }
});

module.exports = router;
