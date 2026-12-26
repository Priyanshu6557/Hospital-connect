import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const COLLECTIONS = [
  'users',
  'hospitals',
  'doctors',
  'appointments',
  'queues',
  'prescriptions',
  'medicalRecords',
  'resourceStatuses',
  'emergencyRequests',
  'auditLogs',
];

function createEmptyDb() {
  const data = {};
  for (const name of COLLECTIONS) {
    data[name] = [];
  }
  return data;
}

function matchesFilter(doc, filter = {}) {
  for (const [key, value] of Object.entries(filter)) {
    if (value === undefined) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if ('$in' in value) {
        if (!value.$in.includes(doc[key])) return false;
      } else if ('$ne' in value) {
        if (doc[key] === value.$ne) return false;
      }
      continue;
    }
    if (doc[key] !== value) return false;
  }
  return true;
}

function sortDocs(docs, sortSpec) {
  if (!sortSpec) return docs;
  const entries = Object.entries(sortSpec);
  return [...docs].sort((a, b) => {
    for (const [field, dir] of entries) {
      const av = a[field] ?? '';
      const bv = b[field] ?? '';
      if (av === bv) continue;
      if (av < bv) return dir < 0 ? 1 : -1;
      return dir < 0 ? -1 : 1;
    }
    return 0;
  });
}

function clone(val) {
  return JSON.parse(JSON.stringify(val));
}

export class LocalJsonStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = createEmptyDb();
    this.load();
  }

  load() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        this.data = { ...createEmptyDb(), ...parsed };
      } catch {
        this.data = createEmptyDb();
        this.persist();
      }
    } else {
      this.persist();
    }
  }

  persist() {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }

  ensureCollection(name) {
    if (!this.data[name]) {
      this.data[name] = [];
    }
    return this.data[name];
  }

  async find(name, filter = {}, options = {}) {
    let items = this.ensureCollection(name).filter((d) => matchesFilter(d, filter));
    if (options.sort) items = sortDocs(items, options.sort);
    if (options.limit) items = items.slice(0, options.limit);
    return clone(items);
  }

  async findOne(name, filter = {}) {
    const doc = this.ensureCollection(name).find((d) => matchesFilter(d, filter));
    return doc ? clone(doc) : null;
  }

  async findById(name, id) {
    const doc = this.ensureCollection(name).find((d) => d._id === String(id));
    return doc ? clone(doc) : null;
  }

  async create(name, payload) {
    const now = new Date().toISOString();
    const doc = {
      ...clone(payload),
      _id: payload._id ? String(payload._id) : crypto.randomUUID(),
      createdAt: payload.createdAt || now,
      updatedAt: payload.updatedAt || now,
    };
    this.ensureCollection(name).push(doc);
    this.persist();
    return clone(doc);
  }

  async updateById(name, id, patch) {
    const list = this.ensureCollection(name);
    const idx = list.findIndex((d) => d._id === String(id));
    if (idx === -1) return null;
    const updated = {
      ...list[idx],
      ...clone(patch),
      _id: list[idx]._id,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    this.persist();
    return clone(updated);
  }

  async deleteById(name, id) {
    const list = this.ensureCollection(name);
    const idx = list.findIndex((d) => d._id === String(id));
    if (idx === -1) return false;
    list.splice(idx, 1);
    this.persist();
    return true;
  }

  async count(name, filter = {}) {
    return this.ensureCollection(name).filter((d) => matchesFilter(d, filter)).length;
  }

  async clearAll() {
    this.data = createEmptyDb();
    this.persist();
  }
}
