import express from 'express';
import { db } from '../db/index.js';
import { getTodayDateString } from '../config.js';
import { requireAuth, requireRole, writeAuditLog } from '../middleware/auth.js';
import { emitQueueUpdate } from '../socket/index.js';
import { buildQueueSnapshot, getOrCreateQueue } from './queues.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const { role, _id } = req.user;
    const filter = {};

    if (role === 'patient') {
      filter.patientId = _id;
    } else if (role === 'doctor') {
      const doctor = await db.findOne('doctors', { userId: _id });
      if (!doctor) return res.json({ appointments: [] });
      filter.doctorId = doctor._id;
    } else if (req.query.doctorId) {
      filter.doctorId = req.query.doctorId;
    }

    if (req.query.date) {
      filter.date = req.query.date;
    }

    const [appointments, doctors, hospitals, queues] = await Promise.all([
      db.find('appointments', filter, { sort: { date: -1, tokenNumber: 1 } }),
      db.find('doctors'),
      db.find('hospitals'),
      db.find('queues'),
    ]);

    const docMap = new Map(doctors.map((d) => [d._id, d]));
    const hospMap = new Map(hospitals.map((h) => [h._id, h]));
    const queueMap = new Map(queues.map((q) => [`${q.doctorId}:${q.date}`, q]));

    const enriched = appointments.map((a) => {
      const doctor = docMap.get(a.doctorId) || null;
      const hospital = hospMap.get(a.hospitalId) || null;
      const queue = queueMap.get(`${a.doctorId}:${a.date}`) || null;
      const ahead =
        a.status === 'waiting' && queue
          ? Math.max(0, a.tokenNumber - queue.currentToken - 1)
          : 0;
      const estWaitMinutes = ahead * (doctor?.avgMinutesPerPatient || 8);

      return {
        ...a,
        doctorName: doctor?.name || 'Doctor',
        doctorNameHi: doctor?.nameHi || '',
        department: doctor?.department || '',
        departmentHi: doctor?.departmentHi || '',
        roomNumber: doctor?.roomNumber || 'OPD',
        hospitalName: hospital?.name || '',
        hospitalNameHi: hospital?.nameHi || '',
        currentToken: queue?.currentToken ?? 0,
        queueStatus: queue?.status || 'active',
        tokensAhead: ahead,
        estWaitMinutes,
      };
    });

    return res.json({ appointments: enriched });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const doctorId = String(req.body.doctorId || '').trim();
    const date = String(req.body.date || getTodayDateString()).trim();
    const isStaffBooking = ['receptionist', 'admin', 'doctor'].includes(req.user.role);
    const source = isStaffBooking && req.body.source === 'walkin' ? 'walkin' : 'online';

    if (!doctorId) return res.status(400).json({ error: 'Please select a doctor' });

    const doctor = await db.findById('doctors', doctorId);
    if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

    const hospital = await db.findById('hospitals', doctor.hospitalId);
    const queue = await getOrCreateQueue(doctor._id, doctor.hospitalId, date);
    const existingAppts = await db.find('appointments', { doctorId: doctor._id, date });

    const maxToken = Math.max(queue.lastIssuedToken || 0, ...existingAppts.map((a) => a.tokenNumber), 0);
    const tokenNumber = maxToken + 1;

    const patientName = isStaffBooking
      ? String(req.body.patientName || '').trim()
      : req.user.name;
    const patientPhone = isStaffBooking
      ? String(req.body.patientPhone || '').trim()
      : req.user.phone;
    const patientAge =
      req.body.patientAge !== undefined && req.body.patientAge !== ''
        ? Number(req.body.patientAge)
        : req.user.age || null;

    if (!patientName) {
      return res.status(400).json({ error: 'Patient name is required' });
    }

    const appointment = await db.create('appointments', {
      patientId: isStaffBooking ? req.body.patientId || null : req.user._id,
      patientName,
      patientPhone,
      patientAge,
      doctorId: doctor._id,
      hospitalId: doctor.hospitalId,
      date,
      tokenNumber,
      status: 'waiting',
      source,
      reason: String(req.body.reason || '').trim(),
      bookedByUserId: req.user._id,
    });

    await db.updateById('queues', queue._id, {
      lastIssuedToken: tokenNumber,
      updatedByName: req.user.name,
    });

    if (date === getTodayDateString()) {
      emitQueueUpdate(await buildQueueSnapshot(doctor._id, date, false));
    }

    await writeAuditLog({
      user: req.user,
      action: source === 'walkin' ? 'WALKIN_TOKEN_ISSUED' : 'APPOINTMENT_BOOKED',
      targetType: 'appointment',
      targetId: appointment._id,
      patientId: appointment.patientId,
      details: `Issued Token #${tokenNumber} for ${patientName} with ${doctor.name} (${date})`,
    });

    return res.status(201).json({
      appointment: {
        ...appointment,
        doctorName: doctor.name,
        doctorNameHi: doctor.nameHi,
        department: doctor.department,
        hospitalName: hospital?.name || '',
        roomNumber: doctor.roomNumber,
        currentToken: queue.currentToken,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/status', requireAuth, async (req, res) => {
  try {
    const appt = await db.findById('appointments', req.params.id);
    if (!appt) return res.status(404).json({ error: 'Appointment not found' });

    const newStatus = req.body.status;
    if (!['waiting', 'serving', 'completed', 'skipped', 'cancelled'].includes(newStatus)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    if (req.user.role === 'patient') {
      if (appt.patientId !== req.user._id || newStatus !== 'cancelled') {
        return res.status(403).json({ error: 'Patients can only cancel their own appointments' });
      }
    }

    const patch = { status: newStatus };
    if (newStatus === 'completed') patch.completedAt = new Date().toISOString();
    if (newStatus === 'serving') patch.calledAt = new Date().toISOString();

    const updated = await db.updateById('appointments', appt._id, patch);

    if (appt.date === getTodayDateString()) {
      emitQueueUpdate(await buildQueueSnapshot(appt.doctorId, appt.date, false));
    }

    return res.json({ appointment: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
