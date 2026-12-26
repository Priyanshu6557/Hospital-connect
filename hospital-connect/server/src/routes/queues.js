import express from 'express';
import { db } from '../db/index.js';
import { getTodayDateString } from '../config.js';
import { optionalAuth, requireAuth, requireRole, writeAuditLog } from '../middleware/auth.js';
import { emitQueueUpdate, emitTokenCalled } from '../socket/index.js';

const router = express.Router();

export async function getOrCreateQueue(doctorId, hospitalId, date = getTodayDateString()) {
  let queue = await db.findOne('queues', { doctorId, date });
  if (!queue) {
    queue = await db.create('queues', {
      doctorId,
      hospitalId,
      date,
      currentToken: 0,
      lastIssuedToken: 0,
      status: 'active',
      manualNote: '',
      updatedByName: 'System',
    });
  }
  return queue;
}

export async function buildQueueSnapshot(doctorId, date = getTodayDateString(), includePatientDetails = false) {
  const doctor = await db.findById('doctors', doctorId);
  if (!doctor) return null;

  const hospital = await db.findById('hospitals', doctor.hospitalId);
  const queue = await getOrCreateQueue(doctorId, doctor.hospitalId, date);
  const appointments = await db.find('appointments', { doctorId, date }, { sort: { tokenNumber: 1 } });

  const waiting = appointments.filter((a) => a.status === 'waiting');
  const serving = appointments.find((a) => a.status === 'serving') || null;
  const completed = appointments.filter((a) => a.status === 'completed');
  const skipped = appointments.filter((a) => a.status === 'skipped');

  const safeAppts = includePatientDetails
    ? appointments
    : appointments.map((a) => ({
        _id: a._id,
        tokenNumber: a.tokenNumber,
        status: a.status,
        source: a.source,
        date: a.date,
        // Mask full personal details on public display
        initials: (a.patientName || 'P')
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
      }));

  return {
    doctorId: doctor._id,
    doctorName: doctor.name,
    doctorNameHi: doctor.nameHi,
    department: doctor.department,
    departmentHi: doctor.departmentHi,
    roomNumber: doctor.roomNumber,
    timing: doctor.timing,
    avgMinutesPerPatient: doctor.avgMinutesPerPatient || 8,
    hospitalId: hospital?._id || doctor.hospitalId,
    hospitalName: hospital?.name || '',
    hospitalNameHi: hospital?.nameHi || '',
    date,
    currentToken: queue.currentToken,
    lastIssuedToken: Math.max(queue.lastIssuedToken, ...appointments.map((a) => a.tokenNumber), 0),
    status: queue.status,
    manualNote: queue.manualNote || '',
    updatedByName: queue.updatedByName || 'System',
    updatedAt: queue.updatedAt,
    servingToken: serving?.tokenNumber || queue.currentToken || 0,
    nextToken: waiting[0]?.tokenNumber || null,
    waitingCount: waiting.length,
    completedCount: completed.length,
    skippedCount: skipped.length,
    totalCount: appointments.length,
    estWaitPerNewPatient: waiting.length * (doctor.avgMinutesPerPatient || 8),
    appointments: safeAppts,
  };
}

router.get('/', optionalAuth, async (req, res) => {
  try {
    const date = req.query.date || getTodayDateString();
    const doctors = await db.find('doctors');
    const isStaff = req.user && ['receptionist', 'doctor', 'admin'].includes(req.user.role);

    const snapshots = await Promise.all(
      doctors.map((d) => buildQueueSnapshot(d._id, date, Boolean(isStaff)))
    );

    const filtered = req.query.hospitalId
      ? snapshots.filter((s) => s.hospitalId === req.query.hospitalId)
      : snapshots;

    return res.json({ queues: filtered, date });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:doctorId', optionalAuth, async (req, res) => {
  try {
    const date = req.query.date || getTodayDateString();
    const isStaff = req.user && ['receptionist', 'doctor', 'admin'].includes(req.user.role);
    const snapshot = await buildQueueSnapshot(req.params.doctorId, date, Boolean(isStaff));
    if (!snapshot) return res.status(404).json({ error: 'Doctor queue not found' });
    return res.json({ queue: snapshot });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// One-tap Next token (Receptionist / Doctor / Admin)
router.post(
  '/:doctorId/next',
  requireAuth,
  requireRole('receptionist', 'doctor', 'admin'),
  async (req, res) => {
    try {
      const date = req.body.date || getTodayDateString();
      const doctor = await db.findById('doctors', req.params.doctorId);
      if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

      const queue = await getOrCreateQueue(doctor._id, doctor.hospitalId, date);
      const appointments = await db.find('appointments', { doctorId: doctor._id, date }, { sort: { tokenNumber: 1 } });

      // Mark current serving appointment as completed
      const currentServing = appointments.find((a) => a.status === 'serving');
      if (currentServing) {
        await db.updateById('appointments', currentServing._id, {
          status: 'completed',
          completedAt: new Date().toISOString(),
        });
      }

      // Find next waiting appointment
      const nextWaiting = appointments.find((a) => a.status === 'waiting');
      let newCurrentToken = queue.currentToken;

      if (nextWaiting) {
        await db.updateById('appointments', nextWaiting._id, {
          status: 'serving',
          calledAt: new Date().toISOString(),
        });
        newCurrentToken = nextWaiting.tokenNumber;
      } else {
        newCurrentToken = queue.currentToken + 1;
      }

      await db.updateById('queues', queue._id, {
        currentToken: newCurrentToken,
        lastIssuedToken: Math.max(queue.lastIssuedToken, newCurrentToken),
        status: 'active',
        updatedByName: req.user.name,
      });

      const snapshot = await buildQueueSnapshot(doctor._id, date, true);
      const publicSnapshot = await buildQueueSnapshot(doctor._id, date, false);

      emitQueueUpdate(publicSnapshot);
      emitTokenCalled({
        doctorId: doctor._id,
        doctorName: doctor.name,
        doctorNameHi: doctor.nameHi,
        roomNumber: doctor.roomNumber,
        tokenNumber: newCurrentToken,
        patientName: nextWaiting?.patientName || null,
        calledAt: new Date().toISOString(),
      });

      await writeAuditLog({
        user: req.user,
        action: 'QUEUE_NEXT_TOKEN',
        targetType: 'queue',
        targetId: queue._id,
        details: `Advanced ${doctor.name}'s queue to Token #${newCurrentToken}`,
      });

      return res.json({ queue: snapshot });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
);

router.post(
  '/:doctorId/skip',
  requireAuth,
  requireRole('receptionist', 'doctor', 'admin'),
  async (req, res) => {
    try {
      const date = req.body.date || getTodayDateString();
      const doctor = await db.findById('doctors', req.params.doctorId);
      if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

      const queue = await getOrCreateQueue(doctor._id, doctor.hospitalId, date);
      const appointments = await db.find('appointments', { doctorId: doctor._id, date }, { sort: { tokenNumber: 1 } });

      const currentServing = appointments.find((a) => a.status === 'serving');
      if (currentServing) {
        await db.updateById('appointments', currentServing._id, { status: 'skipped' });
      }

      const nextWaiting = appointments.find((a) => a.status === 'waiting');
      let nextTokenNum = queue.currentToken;
      if (nextWaiting) {
        await db.updateById('appointments', nextWaiting._id, {
          status: 'serving',
          calledAt: new Date().toISOString(),
        });
        nextTokenNum = nextWaiting.tokenNumber;
      }

      await db.updateById('queues', queue._id, {
        currentToken: nextTokenNum,
        updatedByName: req.user.name,
      });

      const snapshot = await buildQueueSnapshot(doctor._id, date, true);
      emitQueueUpdate(await buildQueueSnapshot(doctor._id, date, false));
      return res.json({ queue: snapshot });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
);

router.post(
  '/:doctorId/recall',
  requireAuth,
  requireRole('receptionist', 'doctor', 'admin'),
  async (req, res) => {
    try {
      const date = req.body.date || getTodayDateString();
      const appointmentId = req.body.appointmentId;
      const doctor = await db.findById('doctors', req.params.doctorId);
      if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

      const queue = await getOrCreateQueue(doctor._id, doctor.hospitalId, date);

      if (appointmentId) {
        const appt = await db.findById('appointments', appointmentId);
        if (!appt) return res.status(404).json({ error: 'Appointment not found' });
        await db.updateById('appointments', appt._id, {
          status: 'serving',
          calledAt: new Date().toISOString(),
        });
        await db.updateById('queues', queue._id, {
          currentToken: appt.tokenNumber,
          updatedByName: req.user.name,
        });
        emitTokenCalled({
          doctorId: doctor._id,
          doctorName: doctor.name,
          doctorNameHi: doctor.nameHi,
          roomNumber: doctor.roomNumber,
          tokenNumber: appt.tokenNumber,
          recall: true,
          calledAt: new Date().toISOString(),
        });
      } else {
        emitTokenCalled({
          doctorId: doctor._id,
          doctorName: doctor.name,
          doctorNameHi: doctor.nameHi,
          roomNumber: doctor.roomNumber,
          tokenNumber: queue.currentToken,
          recall: true,
          calledAt: new Date().toISOString(),
        });
      }

      const snapshot = await buildQueueSnapshot(doctor._id, date, true);
      emitQueueUpdate(await buildQueueSnapshot(doctor._id, date, false));
      return res.json({ queue: snapshot });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
);

// Manual token override & status (supports offline/low-internet fallback mentioned in report risks)
router.patch(
  '/:doctorId',
  requireAuth,
  requireRole('receptionist', 'doctor', 'admin'),
  async (req, res) => {
    try {
      const date = req.body.date || getTodayDateString();
      const doctor = await db.findById('doctors', req.params.doctorId);
      if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

      const queue = await getOrCreateQueue(doctor._id, doctor.hospitalId, date);
      const patch = { updatedByName: req.user.name };

      if (req.body.currentToken !== undefined) {
        patch.currentToken = Math.max(0, Number(req.body.currentToken) || 0);
        patch.lastIssuedToken = Math.max(queue.lastIssuedToken, patch.currentToken);
      }
      if (['active', 'paused', 'closed'].includes(req.body.status)) {
        patch.status = req.body.status;
      }
      if (typeof req.body.manualNote === 'string') {
        patch.manualNote = req.body.manualNote.trim();
      }

      await db.updateById('queues', queue._id, patch);

      if (req.body.currentToken !== undefined) {
        emitTokenCalled({
          doctorId: doctor._id,
          doctorName: doctor.name,
          doctorNameHi: doctor.nameHi,
          roomNumber: doctor.roomNumber,
          tokenNumber: patch.currentToken,
          manual: true,
          calledAt: new Date().toISOString(),
        });
      }

      const snapshot = await buildQueueSnapshot(doctor._id, date, true);
      emitQueueUpdate(await buildQueueSnapshot(doctor._id, date, false));
      return res.json({ queue: snapshot });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
);

export default router;
