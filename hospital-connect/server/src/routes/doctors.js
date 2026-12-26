import express from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db/index.js';
import { getTodayDateString } from '../config.js';
import { requireAuth, requireRole, writeAuditLog } from '../middleware/auth.js';

const router = express.Router();

export async function buildDoctorList(filters = {}) {
  const today = getTodayDateString();
  const [doctors, hospitals, queues, appointments] = await Promise.all([
    db.find('doctors'),
    db.find('hospitals'),
    db.find('queues', { date: today }),
    db.find('appointments', { date: today }),
  ]);

  const hospitalMap = new Map(hospitals.map((h) => [h._id, h]));
  const queueMap = new Map(queues.map((q) => [q.doctorId, q]));

  let enriched = doctors.map((doc) => {
    const hospital = hospitalMap.get(doc.hospitalId) || null;
    const queue = queueMap.get(doc._id) || {
      doctorId: doc._id,
      hospitalId: doc.hospitalId,
      date: today,
      currentToken: 0,
      lastIssuedToken: 0,
      status: 'active',
      manualNote: '',
      updatedByName: 'System',
    };

    const docAppts = appointments.filter((a) => a.doctorId === doc._id);
    const waitingCount = docAppts.filter((a) => a.status === 'waiting').length;
    const completedCount = docAppts.filter((a) => a.status === 'completed').length;
    const estWaitMinutes = waitingCount * (doc.avgMinutesPerPatient || 8);

    return {
      ...doc,
      hospital,
      queue: {
        ...queue,
        waitingCount,
        completedCount,
        totalToday: docAppts.length,
        estWaitMinutes,
      },
    };
  });

  if (filters.hospitalId) {
    enriched = enriched.filter((d) => d.hospitalId === filters.hospitalId);
  }
  if (filters.department && filters.department !== 'all') {
    const q = filters.department.toLowerCase();
    enriched = enriched.filter((d) => d.department.toLowerCase().includes(q));
  }
  if (filters.availableOnly === 'true') {
    enriched = enriched.filter((d) => d.isAvailableToday);
  }
  if (filters.search) {
    const s = filters.search.toLowerCase();
    enriched = enriched.filter(
      (d) =>
        d.name.toLowerCase().includes(s) ||
        (d.nameHi || '').toLowerCase().includes(s) ||
        d.department.toLowerCase().includes(s) ||
        (d.departmentHi || '').toLowerCase().includes(s) ||
        (d.hospital?.name || '').toLowerCase().includes(s)
    );
  }

  return enriched;
}

router.get('/', async (req, res) => {
  try {
    const doctors = await buildDoctorList(req.query);
    return res.json({ doctors });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const doctors = await buildDoctorList();
    const doctor = doctors.find((d) => d._id === req.params.id);
    if (!doctor) return res.status(404).json({ error: 'Doctor not found' });
    return res.json({ doctor });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const department = String(req.body.department || '').trim();
    const hospitalId = String(req.body.hospitalId || '').trim();
    const timing = String(req.body.timing || '09:00 AM – 02:00 PM').trim();
    const phone = String(req.body.phone || '').replace(/\D/g, '').slice(-10);

    if (!name || !department || !hospitalId) {
      return res.status(400).json({ error: 'Name, department, and hospital are required' });
    }

    const hospital = await db.findById('hospitals', hospitalId);
    if (!hospital) return res.status(404).json({ error: 'Hospital not found' });

    const userPhone = phone.length === 10 ? phone : `9${Math.floor(100000000 + Math.random() * 899999999)}`;
    let user = await db.findOne('users', { phone: userPhone });
    if (!user) {
      const passwordHash = await bcrypt.hash(req.body.password || 'password123', 10);
      user = await db.create('users', {
        name,
        phone: userPhone,
        passwordHash,
        role: 'doctor',
        hospitalId,
        preferredLang: 'en',
        isActive: true,
      });
    }

    const doctor = await db.create('doctors', {
      userId: user._id,
      hospitalId,
      name,
      nameHi: String(req.body.nameHi || '').trim(),
      department,
      departmentHi: String(req.body.departmentHi || '').trim(),
      qualification: String(req.body.qualification || 'MBBS, MD').trim(),
      experienceYears: Number(req.body.experienceYears || 5),
      consultationFee: Number(req.body.consultationFee || 300),
      timing,
      roomNumber: String(req.body.roomNumber || 'OPD-1').trim(),
      avgMinutesPerPatient: Number(req.body.avgMinutesPerPatient || 8),
      languages: ['Hindi', 'English'],
      isAvailableToday: true,
    });

    await writeAuditLog({
      user: req.user,
      action: 'CREATE_DOCTOR',
      targetType: 'doctor',
      targetId: doctor._id,
      details: `Added ${doctor.name} (${doctor.department}) at ${hospital.name}`,
    });

    return res.status(201).json({ doctor });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', requireAuth, requireRole('admin', 'receptionist', 'doctor'), async (req, res) => {
  try {
    const doctor = await db.findById('doctors', req.params.id);
    if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

    const patch = {};
    const fields = ['isAvailableToday', 'timing', 'roomNumber', 'consultationFee', 'avgMinutesPerPatient'];
    for (const f of fields) {
      if (req.body[f] !== undefined) patch[f] = req.body[f];
    }

    const updated = await db.updateById('doctors', doctor._id, patch);
    return res.json({ doctor: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
