import express from 'express';
import { db } from '../db/index.js';
import { requireAuth, requireRole, writeAuditLog } from '../middleware/auth.js';
import { emitResourceUpdate } from '../socket/index.js';

const router = express.Router();

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

async function ensureResourceForHospital(hospitalId) {
  let resource = await db.findOne('resourceStatuses', { hospitalId });
  if (!resource) {
    resource = await db.create('resourceStatuses', {
      hospitalId,
      generalBedsTotal: 30,
      generalBedsAvailable: 10,
      icuBedsTotal: 6,
      icuBedsAvailable: 2,
      ventilatorsTotal: 4,
      ventilatorsAvailable: 1,
      oxygenBedsAvailable: 6,
      ambulancesAvailable: 2,
      bloodStock: {
        'A+': 5,
        'A-': 1,
        'B+': 6,
        'B-': 1,
        'O+': 8,
        'O-': 2,
        'AB+': 3,
        'AB-': 1,
      },
      updatedByName: 'System',
    });
  }
  return resource;
}

router.get('/', async (_req, res) => {
  try {
    const [hospitals, resources, doctors] = await Promise.all([
      db.find('hospitals', {}, { sort: { name: 1 } }),
      db.find('resourceStatuses'),
      db.find('doctors'),
    ]);

    const resMap = new Map(resources.map((r) => [r.hospitalId, r]));
    const docCountMap = new Map();
    for (const d of doctors) {
      docCountMap.set(d.hospitalId, (docCountMap.get(d.hospitalId) || 0) + 1);
    }

    const enriched = hospitals.map((h) => ({
      ...h,
      doctorCount: docCountMap.get(h._id) || 0,
      resources: resMap.get(h._id) || null,
    }));

    return res.json({ hospitals: enriched });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const address = String(req.body.address || '').trim();
    if (!name || !address) {
      return res.status(400).json({ error: 'Hospital name and address are required' });
    }

    const hospital = await db.create('hospitals', {
      name,
      nameHi: String(req.body.nameHi || '').trim(),
      address,
      addressHi: String(req.body.addressHi || '').trim(),
      city: String(req.body.city || '').trim(),
      phone: String(req.body.phone || '').trim(),
      ambulancePhone: String(req.body.ambulancePhone || '108').trim(),
      isOpen24x7: Boolean(req.body.isOpen24x7),
      rating: 4.5,
    });

    const resources = await ensureResourceForHospital(hospital._id);

    await writeAuditLog({
      user: req.user,
      action: 'CREATE_HOSPITAL',
      targetType: 'hospital',
      targetId: hospital._id,
      details: `Added hospital ${hospital.name}`,
    });

    return res.status(201).json({ hospital: { ...hospital, resources, doctorCount: 0 } });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/resources', requireAuth, requireRole('admin', 'receptionist'), async (req, res) => {
  try {
    const hospital = await db.findById('hospitals', req.params.id);
    if (!hospital) return res.status(404).json({ error: 'Hospital not found' });

    const current = await ensureResourceForHospital(hospital._id);
    const numFields = [
      'generalBedsTotal',
      'generalBedsAvailable',
      'icuBedsTotal',
      'icuBedsAvailable',
      'ventilatorsTotal',
      'ventilatorsAvailable',
      'oxygenBedsAvailable',
      'ambulancesAvailable',
    ];

    const patch = { updatedByName: req.user.name };
    for (const f of numFields) {
      if (req.body[f] !== undefined) {
        patch[f] = Math.max(0, Number(req.body[f]) || 0);
      }
    }

    if (req.body.bloodStock && typeof req.body.bloodStock === 'object') {
      const mergedBlood = { ...(current.bloodStock || {}) };
      for (const bg of BLOOD_GROUPS) {
        if (req.body.bloodStock[bg] !== undefined) {
          mergedBlood[bg] = Math.max(0, Number(req.body.bloodStock[bg]) || 0);
        }
      }
      patch.bloodStock = mergedBlood;
    }

    const updated = await db.updateById('resourceStatuses', current._id, patch);

    await writeAuditLog({
      user: req.user,
      action: 'UPDATE_RESOURCE_STATUS',
      targetType: 'resourceStatus',
      targetId: hospital._id,
      details: `Updated bed/ICU/blood stock for ${hospital.name}`,
    });

    emitResourceUpdate({ hospitalId: hospital._id, hospitalName: hospital.name, resources: updated });

    return res.json({ resources: updated, hospitalId: hospital._id });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
