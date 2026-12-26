import express from 'express';
import { db } from '../db/index.js';
import { optionalAuth, requireAuth, requireRole, writeAuditLog } from '../middleware/auth.js';
import { emitEmergencyUpdate } from '../socket/index.js';

const router = express.Router();

router.get('/', optionalAuth, async (_req, res) => {
  try {
    const requests = await db.find('emergencyRequests', {}, { sort: { createdAt: -1 }, limit: 30 });
    return res.json({ emergencies: requests });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Public or signed-in emergency/ambulance SOS submission
router.post('/', optionalAuth, async (req, res) => {
  try {
    const patientName = String(req.body.patientName || '').trim();
    const phone = String(req.body.phone || '').trim();
    const location = String(req.body.location || '').trim();

    if (!patientName || !phone || !location) {
      return res.status(400).json({ error: 'Patient name, phone, and pickup location are required' });
    }

    let hospitalName = '';
    if (req.body.hospitalId) {
      const h = await db.findById('hospitals', req.body.hospitalId);
      hospitalName = h?.name || '';
    }

    const request = await db.create('emergencyRequests', {
      requesterId: req.user?._id || null,
      patientName,
      phone,
      type: ['ambulance', 'icu_bed', 'blood_urgent', 'trauma'].includes(req.body.type)
        ? req.body.type
        : 'ambulance',
      bloodGroupNeeded: String(req.body.bloodGroupNeeded || '').trim(),
      location,
      notes: String(req.body.notes || '').trim(),
      hospitalId: req.body.hospitalId || null,
      hospitalName,
      severity: ['critical', 'urgent', 'moderate'].includes(req.body.severity)
        ? req.body.severity
        : 'critical',
      status: 'requested',
      assignedUnit: '',
      etaMinutes: null,
    });

    await writeAuditLog({
      user: req.user,
      action: 'EMERGENCY_REQUEST_CREATED',
      targetType: 'emergencyRequest',
      targetId: request._id,
      details: `${request.type.toUpperCase()} request for ${patientName} at ${location}`,
    });

    emitEmergencyUpdate({ action: 'created', emergency: request });
    return res.status(201).json({ emergency: request });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch(
  '/:id',
  requireAuth,
  requireRole('admin', 'receptionist', 'doctor'),
  async (req, res) => {
    try {
      const existing = await db.findById('emergencyRequests', req.params.id);
      if (!existing) return res.status(404).json({ error: 'Emergency request not found' });

      const patch = {};
      if (['requested', 'dispatched', 'arrived', 'resolved'].includes(req.body.status)) {
        patch.status = req.body.status;
      }
      if (typeof req.body.assignedUnit === 'string') {
        patch.assignedUnit = req.body.assignedUnit.trim();
      }
      if (req.body.etaMinutes !== undefined) {
        patch.etaMinutes = req.body.etaMinutes ? Number(req.body.etaMinutes) : null;
      }

      const updated = await db.updateById('emergencyRequests', existing._id, patch);

      await writeAuditLog({
        user: req.user,
        action: 'EMERGENCY_STATUS_UPDATED',
        targetType: 'emergencyRequest',
        targetId: updated._id,
        details: `Updated emergency #${updated._id.slice(0, 6)} to ${updated.status}`,
      });

      emitEmergencyUpdate({ action: 'updated', emergency: updated });
      return res.json({ emergency: updated });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
);

export default router;
