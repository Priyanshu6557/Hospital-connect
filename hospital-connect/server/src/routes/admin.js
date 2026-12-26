import express from 'express';
import { db, getDbMode } from '../db/index.js';
import { getTodayDateString } from '../config.js';
import { requireAuth, requireRole, sanitizeUser, writeAuditLog } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/overview', async (_req, res) => {
  try {
    const today = getTodayDateString();
    const [users, hospitals, doctors, todayAppts, emergencies, prescriptions, resources] =
      await Promise.all([
        db.find('users'),
        db.find('hospitals'),
        db.find('doctors'),
        db.find('appointments', { date: today }),
        db.find('emergencyRequests'),
        db.find('prescriptions'),
        db.find('resourceStatuses'),
      ]);

    const totalIcuAvailable = resources.reduce((sum, r) => sum + (r.icuBedsAvailable || 0), 0);
    const totalBedsAvailable = resources.reduce((sum, r) => sum + (r.generalBedsAvailable || 0), 0);
    const activeEmergencies = emergencies.filter((e) => e.status !== 'resolved').length;

    return res.json({
      dbMode: getDbMode(),
      stats: {
        users: users.length,
        hospitals: hospitals.length,
        doctors: doctors.length,
        todayAppointments: todayAppts.length,
        todayWaiting: todayAppts.filter((a) => a.status === 'waiting').length,
        todayCompleted: todayAppts.filter((a) => a.status === 'completed').length,
        prescriptions: prescriptions.length,
        activeEmergencies,
        totalBedsAvailable,
        totalIcuAvailable,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/users', async (_req, res) => {
  try {
    const users = await db.find('users', {}, { sort: { createdAt: -1 } });
    return res.json({ users: users.map(sanitizeUser) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/users/:id', async (req, res) => {
  try {
    const target = await db.findById('users', req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found' });

    const patch = {};
    if (typeof req.body.isActive === 'boolean') patch.isActive = req.body.isActive;
    if (['patient', 'receptionist', 'doctor', 'admin'].includes(req.body.role)) {
      patch.role = req.body.role;
    }

    const updated = await db.updateById('users', target._id, patch);

    await writeAuditLog({
      user: req.user,
      action: 'ADMIN_UPDATE_USER',
      targetType: 'user',
      targetId: target._id,
      details: `Updated user ${target.name}: ${JSON.stringify(patch)}`,
    });

    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/audit-logs', async (_req, res) => {
  try {
    const logs = await db.find('auditLogs', {}, { sort: { createdAt: -1 }, limit: 100 });
    return res.json({ logs });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
