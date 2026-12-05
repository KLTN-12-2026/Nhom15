// Chỉ dùng nội bộ: Mongoose và Express thật, storage tạm trong bộ nhớ.
// Không kết nối MongoDB Atlas; chỉ dùng khi chạy bộ kiểm tra.
const mongoose = require('../node_modules/mongoose');
const { BSON } = mongoose.mongo;
const clone = value => value === undefined ? undefined : BSON.deserialize(BSON.serialize({ value })).value;
const get = (row, path) => path.split('.').reduce((v, key) => v?.[key], row);
const set = (row, path, value) => {
  const keys = path.split('.'); let object = row;
  for (const key of keys.slice(0, -1)) object = object[key] ||= {};
  object[keys.at(-1)] = value;
};
const equal = (a, b) => a instanceof mongoose.Types.ObjectId || b instanceof mongoose.Types.ObjectId ? String(a) === String(b) : a instanceof Date || b instanceof Date ? Number(a) === Number(b) : a === b;
const condition = (actual, expected) => {
  if (!expected || typeof expected !== 'object' || expected instanceof mongoose.Types.ObjectId || expected instanceof Date) return equal(actual, expected);
  return Object.entries(expected).every(([op, value]) => {
    if (op === '$in') return value.some(item => equal(actual, item));
    if (op === '$nin') return !value.some(item => equal(actual, item));
    if (op === '$ne') return !equal(actual, value);
    if (op === '$gte') return actual >= value;
    if (op === '$gt') return actual > value;
    if (op === '$lte') return actual <= value;
    if (op === '$lt') return actual < value;
    if (op === '$exists') return (actual !== undefined) === value;
    if (op === '$regex') return new RegExp(value, expected.$options).test(actual || '');
    if (op === '$options') return true;
    throw new Error(`Unsupported filter ${op}`);
  });
};
const matches = (row, filter) => Object.entries(filter).every(([path, value]) => path === '$or' ? value.some(item => matches(row, item)) : path === '$and' ? value.every(item => matches(row, item)) : condition(get(row, path), value));
function install(models) {
  const stores = new Map(); let tail = Promise.resolve();
  for (const Model of models) {
    const rows = []; stores.set(Model, rows); Model.init = async () => Model;
    const select = (filter, options = {}) => {
      let result = rows.filter(row => matches(row, filter));
      if (options.sort) result = [...result].sort((a, b) => { for (const [key, direction] of Object.entries(options.sort)) { const x = get(a, key), y = get(b, key); if (!equal(x, y)) return (x > y ? 1 : -1) * direction; } return 0; });
      if (options.skip) result = result.slice(options.skip);
      if (options.limit) result = result.slice(0, options.limit);
      return result;
    };
    const unique = (document, ignored) => {
      for (const [index, settings] of [[{ _id: 1 }, { unique: true }], ...Model.schema.indexes()]) {
        if (!settings.unique) continue;
        if (settings.sparse && Object.keys(index).every(key => get(document, key) === undefined)) continue;
        if (settings.partialFilterExpression && !matches(document, settings.partialFilterExpression)) continue;
        if (rows.some(row => row !== ignored && (!settings.partialFilterExpression || matches(row, settings.partialFilterExpression)) && Object.keys(index).every(key => equal(get(row, key), get(document, key))))) throw Object.assign(new Error('duplicate'), { code: 11000 });
      }
    };
    const project = (document, projection) => {
      if (!document) return null;
      const row = clone(document); if (!projection) return row;
      if (Object.values(projection).some(value => value === 1)) {
        const picked = projection._id === 0 ? {} : { _id: row._id };
        for (const [key, value] of Object.entries(projection)) if (value === 1 && get(row, key) !== undefined) set(picked, key, get(row, key));
        return picked;
      }
      for (const [key, value] of Object.entries(projection)) if (value === 0) delete row[key];
      return row;
    };
    Model.collection.findOne = async (filter, options) => project(select(filter, options)[0], options?.projection);
    Model.collection.find = (filter, options) => ({ toArray: async () => select(filter, options).map(row => project(row, options?.projection)) });
    Model.collection.countDocuments = async filter => rows.filter(row => matches(row, filter)).length;
    Model.collection.insertOne = async document => { unique(document); rows.push(clone(document)); return { acknowledged: true, insertedId: document._id }; };
    const updateRow = (row, update) => {
      for (const [key, value] of Object.entries(update.$set || {})) set(row, key, clone(value));
      for (const [key, value] of Object.entries(update.$inc || {})) set(row, key, (get(row, key) || 0) + value);
      for (const key of Object.keys(update.$unset || {})) { const parts = key.split('.'); const parent = parts.length === 1 ? row : get(row, parts.slice(0, -1).join('.')); if (parent) delete parent[parts.at(-1)]; }
      for (const [key, value] of Object.entries(update.$push || {})) { const array = get(row, key) || []; array.push(...(value.$each || [value]).map(clone)); set(row, key, array); }
      unique(row, row); return row;
    };
    Model.collection.findOneAndUpdate = async (filter, update, options) => {
      const row = select(filter, options)[0]; if (!row) return null;
      const before = clone(row); updateRow(row, update);
      return clone(options?.returnDocument === 'before' ? before : row);
    };
    Model.collection.deleteOne = async filter => { const index=rows.findIndex(row=>matches(row,filter));if(index>=0) rows.splice(index,1);return {acknowledged:true,deletedCount:index>=0?1:0}; };
    Model.collection.updateOne = async (filter, update) => {
      const row = rows.find(doc => matches(doc, filter)); if (row) updateRow(row, update);
      return { acknowledged: true, matchedCount: row ? 1 : 0, modifiedCount: row ? 1 : 0 };
    };
  }
  class MemorySession { inTransaction() { return true; } }
  Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, writable: true, value: 1 });
  mongoose.connection.transaction = async work => {
    let release; const previous = tail; tail = new Promise(resolve => { release = resolve; }); await previous;
    const snapshot = new Map([...stores].map(([model, rows]) => [model, rows.map(clone)]));
    try { return await work(new MemorySession()); }
    catch (error) { for (const [model, rows] of snapshot) stores.get(model).splice(0, Infinity, ...rows); throw error; }
    finally { release(); }
  };
  return { stores, seed(Model, data) { const row = new Model(data).toObject(); stores.get(Model).push(row); return row; } };
}
module.exports = { install, clone };
