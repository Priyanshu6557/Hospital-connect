import express from 'express';
import { db } from '../db/index.js';
import { getTodayDateString } from '../config.js';
import { requireAuth, requireRole, writeAuditLog } from '../middleware/auth.js';

const router = express.Router();

// Get prescriptions for self (patient) or for a specific patient (doctor/admin with consent check)
router.get('/prescriptions', requireAuth, async (req, res) => {
  try {
    const filter = {};
    let targetPatientId = null;

    if (req.user.role === 'patient') {
      filter.patientId = req.user._id;
    } else if (req.query.patientId) {
      targetPatientId = String(req.query.patientId);
      const patient = await db.findById('users', targetPatientId);
      if (!patient) return res.status(404).json({ error: 'Patient not found' });

      if (req.user.role === 'doctor' && patient.recordsConsent === false) {
        await writeAuditLog({
          user: req.user,
          action: 'CONSENT_BLOCKED_PRESCRIPTION_VIEW',
          targetType: 'prescription',
          patientId: patient._id,
          details: `Blocked access to ${patient.name}'s prescriptions (consent disabled by patient)`,
        });
        return res.status(403).json({
          error: 'Patient has disabled record sharing consent',
          consentRestricted: true,
        });
      }

      filter.patientId = targetPatientId;
      await writeAuditLog({
        user: req.user,
        action: 'VIEW_PRESCRIPTIONS',
        targetType: 'prescription',
        patientId: patient._id,
        details: `Viewed prescriptions for ${patient.name}`,
      });
    } else if (req.user.role === 'doctor') {
      const doctor = await db.findOne('doctors', { userId: req.user._id });
      if (doctor) filter.doctorId = doctor._id;
    }

    const prescriptions = await db.find('prescriptions', filter, { sort: { createdAt: -1 } });
    return res.json({ prescriptions });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Doctor creates an e-prescription
router.post('/prescriptions', requireAuth, requireRole('doctor', 'admin'), async (req, res) => {
  try {
    const { appointmentId, patientId, patientName, diagnosis, symptoms, medicines, advice, followUpDate } = req.body;
    if (!diagnosis || !String(diagnosis).trim()) {
      return res.status(400).json({ error: 'Diagnosis is required' });
    }

    let doctor = await db.findOne('doctors', { userId: req.user._id });
    if (!doctor && req.body.doctorId) {
      doctor = await db.findById('doctors', req.body.doctorId);
    }
    if (!doctor) {
      const docs = await db.find('doctors');
      doctor = docs[0];
    }
    const hospital = doctor ? await db.findById('hospitals', doctor.hospitalId) : null;

    let resolvedPatientId = patientId || null;
    let resolvedPatientName = patientName || '';

    if (appointmentId) {
      const appt = await db.findById('appointments', appointmentId);
      if (appt) {
        resolvedPatientId = resolvedPatientId || appt.patientId || appt._id;
        resolvedPatientName = resolvedPatientName || appt.patientName;
      }
    }

    if (!resolvedPatientId || !resolvedPatientName) {
      return res.status(400).json({ error: 'Patient details are required for an e-prescription' });
    }

    const cleanMeds = Array.isArray(medicines)
      ? medicines
          .filter((m) => m && String(m.name || '').trim())
          .map((m) => ({
            name: String(m.name).trim(),
            dosage: String(m.dosage || '1 tab').trim(),
            frequency: String(m.frequency || 'Once daily').trim(),
            duration: String(m.duration || '5 days').trim(),
            notes: String(m.notes || '').trim(),
          }))
      : [];

    const rx = await db.create('prescriptions', {
      appointmentId: appointmentId || null,
      patientId: resolvedPatientId,
      patientName: resolvedPatientName,
      doctorId: doctor?._id || 'unknown',
      doctorName: doctor?.name || req.user.name,
      hospitalId: hospital?._id || '',
      hospitalName: hospital?.name || 'Hospital Connect Clinic',
      date: getTodayDateString(),
      diagnosis: String(diagnosis).trim(),
      symptoms: String(symptoms || '').trim(),
      medicines: cleanMeds,
      advice: String(advice || '').trim(),
      followUpDate: String(followUpDate || '').trim(),
    });

    await writeAuditLog({
      user: req.user,
      action: 'CREATE_PRESCRIPTION',
      targetType: 'prescription',
      targetId: rx._id,
      patientId: resolvedPatientId,
      details: `Issued e-prescription for ${resolvedPatientName}: ${rx.diagnosis}`,
    });

    return res.status(201).json({ prescription: rx });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Get digital medical records (with consent check & audit log)
router.get('/files', requireAuth, async (req, res) => {
  try {
    let targetPatientId = req.user.role === 'patient' ? req.user._id : String(req.query.patientId || '');

    if (!targetPatientId) {
      return res.status(400).json({ error: 'patientId is required for staff lookup' });
    }

    const patient = await db.findById('users', targetPatientId);
    if (req.user.role !== 'patient' && patient) {
      if (req.user.role === 'doctor' && patient.recordsConsent === false) {
        await writeAuditLog({
          user: req.user,
          action: 'CONSENT_BLOCKED_RECORD_VIEW',
          targetType: 'medicalRecord',
          patientId: patient._id,
          details: `Blocked access to ${patient.name}'s medical file (consent disabled)`,
        });
        return res.status(403).json({
          error: 'Patient has not granted consent to view their medical records',
          consentRestricted: true,
        });
      }

      await writeAuditLog({
        user: req.user,
        action: 'VIEW_MEDICAL_RECORD',
        targetType: 'medicalRecord',
        patientId: patient._id,
        details: `Opened digital medical file of ${patient.name}`,
      });
    }

    const records = await db.find('medicalRecords', { patientId: targetPatientId }, { sort: { date: -1 } });
    return res.json({
      records,
      consentAllowed: patient ? patient.recordsConsent !== false : true,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Add a medical record metadata entry
router.post('/files', requireAuth, async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Record title is required' });

    const patientId =
      req.user.role === 'patient' ? req.user._id : String(req.body.patientId || req.user._id);

    const record = await db.create('medicalRecords', {
      patientId,
      title,
      category: req.body.category || 'lab_report',
      date: req.body.date || getTodayDateString(),
      hospitalName: String(req.body.hospitalName || '').trim(),
      doctorName: String(req.body.doctorName || (req.user.role === 'doctor' ? req.user.name : '')).trim(),
      summary: String(req.body.summary || '').trim(),
      fileRef: String(req.body.fileRef || `HC-${Date.now().toString().slice(-6)}.pdf`).trim(),
      uploadedByRole: req.user.role,
    });

    await writeAuditLog({
      user: req.user,
      action: 'UPLOAD_MEDICAL_RECORD',
      targetType: 'medicalRecord',
      targetId: record._id,
      patientId,
      details: `Added record "${title}" (${record.category})`,
    });

    return res.status(201).json({ record });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// Audit log for patient's own records (Section 8: keep a log of who opened a record)
router.get('/audit-logs', requireAuth, async (req, res) => {
  try {
    if (req.user.role === 'patient') {
      const logs = await db.find('auditLogs', { patientId: req.user._id }, { sort: { createdAt: -1 }, limit: 40 });
      return res.json({ logs });
    }
    if (req.user.role === 'admin' || req.user.role === 'doctor') {
      const filter = req.query.patientId ? { patientId: req.query.patientId } : {};
      const logs = await db.find('auditLogs', filter, { sort: { createdAt: -1 }, limit: 60 });
      return res.json({ logs });
    }
    return res.status(403).json({ error: 'Access denied' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
