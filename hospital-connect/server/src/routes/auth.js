import express from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db/index.js';
import { config } from '../config.js';
import { requireAuth, sanitizeUser, signToken, writeAuditLog } from '../middleware/auth.js';

const router = express.Router();

// In-memory OTP store for demo / MVP (5-minute expiry)
const otpStore = new Map();

function normalizePhone(raw = '') {
  return String(raw).replace(/\D/g, '').slice(-10);
}

function sendDemoRoles(_req, res) {
  if (!config.demoMode) {
    return res.json({ accounts: [] });
  }
  return res.json({
    demoPassword: 'password123',
    accounts: [
      { role: 'patient', name: 'Ramesh Kumar', nameHi: 'रमेश कुमार', phone: '9000000004' },
      { role: 'receptionist', name: 'Sunita Verma', nameHi: 'सुनीता वर्मा', phone: '9000000002' },
      { role: 'doctor', name: 'Dr. Rajesh Sharma', nameHi: 'डॉ. राजेश शर्मा', phone: '9000000003' },
      { role: 'admin', name: 'Priyanshu Sonker', nameHi: 'प्रियांशु सोनकर', phone: '9000000001' },
    ],
  });
}

router.get('/demo-accounts', sendDemoRoles);
router.get('/quick-roles', sendDemoRoles);

router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const phone = normalizePhone(req.body.phone);
    const password = String(req.body.password || '');
    const preferredLang = req.body.preferredLang === 'hi' ? 'hi' : 'en';
    const age = req.body.age ? Number(req.body.age) : null;
    const gender = String(req.body.gender || '').trim();
    const bloodGroup = String(req.body.bloodGroup || '').trim();

    if (!name || phone.length < 10) {
      return res.status(400).json({ error: 'Name and valid 10-digit phone number are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = await db.findOne('users', { phone });
    if (existing) {
      return res.status(409).json({ error: 'An account with this phone number already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.create('users', {
      name,
      phone,
      email: String(req.body.email || '').trim(),
      passwordHash,
      role: 'patient',
      preferredLang,
      age,
      gender,
      bloodGroup,
      recordsConsent: true,
      isActive: true,
    });

    await writeAuditLog({
      user,
      action: 'USER_REGISTER',
      targetType: 'user',
      targetId: user._id,
      details: `New patient registered (${phone})`,
    });

    return res.status(201).json({
      token: signToken(user),
      user: sanitizeUser(user),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone);
    const password = String(req.body.password || '');

    if (phone.length < 10 || !password) {
      return res.status(400).json({ error: 'Phone number and password are required' });
    }

    const user = await db.findOne('users', { phone });
    if (!user || user.isActive === false) {
      return res.status(401).json({ error: 'Invalid phone number or password' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid phone number or password' });
    }

    await writeAuditLog({
      user,
      action: 'LOGIN_PASSWORD',
      targetType: 'user',
      targetId: user._id,
      details: `Logged in as ${user.role}`,
    });

    return res.json({
      token: signToken(user),
      user: sanitizeUser(user),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/otp/request', async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone);
    if (phone.length < 10) {
      return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    otpStore.set(phone, {
      code,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    const user = await db.findOne('users', { phone });

    return res.json({
      message: 'OTP generated successfully (demo mode)',
      phone,
      isNewUser: !user,
      expiresInSeconds: 300,
      ...(config.demoMode ? { demoOtp: code } : {}),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/otp/verify', async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone);
    const otp = String(req.body.otp || '').trim();
    const name = String(req.body.name || '').trim();

    const record = otpStore.get(phone);
    if (!record || record.expiresAt < Date.now()) {
      return res.status(400).json({ error: 'OTP expired. Please request a new OTP.' });
    }
    if (record.code !== otp) {
      return res.status(401).json({ error: 'Incorrect OTP. Please try again.' });
    }
    otpStore.delete(phone);

    let user = await db.findOne('users', { phone });
    if (!user) {
      const passwordHash = await bcrypt.hash(`otp-${Date.now()}-${phone}`, 10);
      user = await db.create('users', {
        name: name || `Patient ${phone.slice(-4)}`,
        phone,
        passwordHash,
        role: 'patient',
        preferredLang: req.body.preferredLang === 'hi' ? 'hi' : 'en',
        recordsConsent: true,
        isActive: true,
      });
    } else if (user.isActive === false) {
      return res.status(403).json({ error: 'This account is currently deactivated' });
    }

    await writeAuditLog({
      user,
      action: 'LOGIN_OTP',
      targetType: 'user',
      targetId: user._id,
      details: `Logged in via OTP as ${user.role}`,
    });

    return res.json({
      token: signToken(user),
      user: sanitizeUser(user),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  let doctorProfile = null;
  if (req.user.role === 'doctor') {
    doctorProfile = await db.findOne('doctors', { userId: req.user._id });
  }
  return res.json({ user: req.user, doctorProfile });
});

router.patch('/me/preferences', requireAuth, async (req, res) => {
  try {
    const patch = {};
    if (req.body.preferredLang === 'en' || req.body.preferredLang === 'hi') {
      patch.preferredLang = req.body.preferredLang;
    }
    if (typeof req.body.recordsConsent === 'boolean') {
      patch.recordsConsent = req.body.recordsConsent;
    }
    if (typeof req.body.name === 'string' && req.body.name.trim()) {
      patch.name = req.body.name.trim();
    }
    if (typeof req.body.bloodGroup === 'string') {
      patch.bloodGroup = req.body.bloodGroup.trim();
    }
    if (req.body.age !== undefined) {
      patch.age = req.body.age ? Number(req.body.age) : null;
    }

    const updated = await db.updateById('users', req.user._id, patch);

    if (typeof req.body.recordsConsent === 'boolean') {
      await writeAuditLog({
        user: req.user,
        action: 'UPDATE_CONSENT',
        targetType: 'user',
        targetId: req.user._id,
        patientId: req.user._id,
        details: `Patient set medical records sharing consent to ${req.body.recordsConsent ? 'ALLOWED' : 'RESTRICTED'}`,
      });
    }

    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
