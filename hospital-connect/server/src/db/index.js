import mongoose from 'mongoose';
import { config } from '../config.js';
import { MongooseModels } from './models.js';
import { LocalJsonStore } from './localStore.js';

let activeMode = 'local-json';
let localStore = null;

function serializeDoc(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject({ flattenMaps: true }) : { ...doc };
  if (obj._id) obj._id = String(obj._id);
  if (obj.createdAt instanceof Date) obj.createdAt = obj.createdAt.toISOString();
  if (obj.updatedAt instanceof Date) obj.updatedAt = obj.updatedAt.toISOString();
  return obj;
}

export async function connectDatabase() {
  if (config.mongoUri) {
    try {
      await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 3000,
      });
      activeMode = 'mongodb';
      console.log('[DB] Connected to MongoDB');
      return activeMode;
    } catch (err) {
      console.warn(
        `[DB] MongoDB unreachable (${err.message}). Falling back to local JSON store at ${config.localDbPath}`
      );
    }
  }
  localStore = new LocalJsonStore(config.localDbPath);
  activeMode = 'local-json';
  console.log(`[DB] Using local JSON store (${config.localDbPath})`);
  return activeMode;
}

export function getDbMode() {
  return activeMode;
}

export const db = {
  async find(collection, filter = {}, options = {}) {
    if (activeMode === 'mongodb') {
      let query = MongooseModels[collection].find(filter);
      if (options.sort) query = query.sort(options.sort);
      if (options.limit) query = query.limit(options.limit);
      const docs = await query.exec();
      return docs.map(serializeDoc);
    }
    return localStore.find(collection, filter, options);
  },

  async findOne(collection, filter = {}) {
    if (activeMode === 'mongodb') {
      const doc = await MongooseModels[collection].findOne(filter).exec();
      return serializeDoc(doc);
    }
    return localStore.findOne(collection, filter);
  },

  async findById(collection, id) {
    if (!id) return null;
    if (activeMode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await MongooseModels[collection].findById(id).exec();
      return serializeDoc(doc);
    }
    return localStore.findById(collection, id);
  },

  async create(collection, payload) {
    if (activeMode === 'mongodb') {
      const data = { ...payload };
      if (data._id && !mongoose.isValidObjectId(data._id)) delete data._id;
      const doc = await MongooseModels[collection].create(data);
      return serializeDoc(doc);
    }
    return localStore.create(collection, payload);
  },

  async updateById(collection, id, patch) {
    if (!id) return null;
    if (activeMode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await MongooseModels[collection]
        .findByIdAndUpdate(id, { $set: patch }, { new: true })
        .exec();
      return serializeDoc(doc);
    }
    return localStore.updateById(collection, id, patch);
  },

  async deleteById(collection, id) {
    if (!id) return false;
    if (activeMode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await MongooseModels[collection].findByIdAndDelete(id).exec();
      return Boolean(res);
    }
    return localStore.deleteById(collection, id);
  },

  async count(collection, filter = {}) {
    if (activeMode === 'mongodb') {
      return MongooseModels[collection].countDocuments(filter).exec();
    }
    return localStore.count(collection, filter);
  },

  async clearAll() {
    if (activeMode === 'mongodb') {
      for (const model of Object.values(MongooseModels)) {
        await model.deleteMany({}).exec();
      }
      return;
    }
    return localStore.clearAll();
  },
};
