import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db/index.js';

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user._id,
      role: user.role,
      name: user.name,
      phone: user.phone,
    },
    config.jwtSecret,
    { expiresIn: '7d' }
  );
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await db.findById('users', payload.sub);
    if (!user || user.isActive === false) {
      return res.status(401).json({ error: 'User account not found or deactivated' });
    }
    req.user = sanitizeUser(user);
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

export async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return next();
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await db.findById('users', payload.sub);
    if (user && user.isActive !== false) {
      req.user = sanitizeUser(user);
    }
  } catch {
    // ignore invalid optional token
  }
  return next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied for your role' });
    }
    return next();
  };
}

export async function writeAuditLog({ user, action, targetType, targetId = '', patientId = null, details = '' }) {
  try {
    await db.create('auditLogs', {
      actorId: user?._id || null,
      actorName: user?.name || 'Guest',
      actorRole: user?.role || 'guest',
      action,
      targetType,
      targetId: String(targetId || ''),
      patientId: patientId ? String(patientId) : null,
      details,
    });
  } catch (err) {
    console.warn('[Audit] Failed to write log:', err.message);
  }
}
