/**
 * Data layer. The UI only talks to `repository` (async, promise-based), never to
 * localStorage directly. Supports local persistence + deletion tombstones for
 * two-way Cloud Sync (Supabase).
 */
import { DEFAULT_SETTINGS, normalizeCosting } from '../lib/factories.js';
import { SEED_CLIENTS, SEED_COSTINGS, SEED_DESCRIPTIONS, SEED_LIBRARY } from './seed.js';

const KEYS = {
  costings: 'costpad:v1:costings',
  library: 'costpad:v1:library',
  clients: 'costpad:v1:clients',
  descriptions: 'costpad:v1:descriptions',
  settings: 'costpad:v1:settings',
  tombstones: 'costpad:v1:tombstones',
  syncConfig: 'costpad:v1:syncConfig',
  draft: 'costpad:v1:draft',
};

const EMPTY_TOMBSTONES = { costings: {}, library: {}, clients: {}, descriptions: {} };

const DEFAULT_SYNC_CONFIG = {
  url: '',
  anonKey: '',
  workspaceKey: 'minamoto-main',
  autoSync: true,
  autoMode: 'merge_with_deletes', // 'merge' | 'merge_with_deletes'
  lastSyncedAt: null,
};

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

/** Seed sample data only on the very first run (key absent), never again. */
function seedIfFirstRun() {
  if (localStorage.getItem(KEYS.costings) === null) write(KEYS.costings, SEED_COSTINGS);
  if (localStorage.getItem(KEYS.library) === null) write(KEYS.library, SEED_LIBRARY);
  if (localStorage.getItem(KEYS.clients) === null) write(KEYS.clients, SEED_CLIENTS);
  if (localStorage.getItem(KEYS.descriptions) === null) write(KEYS.descriptions, SEED_DESCRIPTIONS);
}

const readTombstones = () => {
  const t = read(KEYS.tombstones, EMPTY_TOMBSTONES);
  return {
    costings: { ...(t.costings ?? {}) },
    library: { ...(t.library ?? {}) },
    clients: { ...(t.clients ?? {}) },
    descriptions: { ...(t.descriptions ?? {}) },
  };
};

const markDeleted = (bucket, id) => {
  const t = readTombstones();
  t[bucket][id] = new Date().toISOString();
  write(KEYS.tombstones, t);
};

const clearDeleted = (bucket, id) => {
  const t = readTombstones();
  if (t[bucket][id]) {
    delete t[bucket][id];
    write(KEYS.tombstones, t);
  }
};

const upsert = (list, item) => {
  const stamped = { ...item, updatedAt: item.updatedAt || new Date().toISOString() };
  const i = list.findIndex((x) => x.id === stamped.id);
  if (i === -1) return [stamped, ...list];
  const copy = list.slice();
  copy[i] = stamped;
  return copy;
};

const localStorageRepository = {
  costings: {
    async list() {
      seedIfFirstRun();
      const s = { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
      return read(KEYS.costings, []).map((c) => normalizeCosting(c, s));
    },
    async get(id) {
      const s = { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
      const found = read(KEYS.costings, []).find((c) => c.id === id);
      return found ? normalizeCosting(found, s) : null;
    },
    async save(costing) {
      const stamped = { ...costing, updatedAt: new Date().toISOString() };
      write(KEYS.costings, upsert(read(KEYS.costings, []), stamped));
      clearDeleted('costings', stamped.id);
      return stamped;
    },
    async remove(id) {
      write(KEYS.costings, read(KEYS.costings, []).filter((c) => c.id !== id));
      markDeleted('costings', id);
    },
  },
  library: {
    async list() {
      seedIfFirstRun();
      return read(KEYS.library, []);
    },
    async save(item) {
      const stamped = { ...item, updatedAt: new Date().toISOString() };
      write(KEYS.library, upsert(read(KEYS.library, []), stamped));
      clearDeleted('library', stamped.id);
      return stamped;
    },
    async remove(id) {
      write(KEYS.library, read(KEYS.library, []).filter((i) => i.id !== id));
      markDeleted('library', id);
    },
  },
  clients: {
    async list() {
      seedIfFirstRun();
      return read(KEYS.clients, []);
    },
    async save(client) {
      const stamped = { ...client, updatedAt: new Date().toISOString() };
      write(KEYS.clients, upsert(read(KEYS.clients, []), stamped));
      clearDeleted('clients', stamped.id);
      return stamped;
    },
    async remove(id) {
      write(KEYS.clients, read(KEYS.clients, []).filter((c) => c.id !== id));
      markDeleted('clients', id);
    },
  },
  descriptions: {
    async list() {
      seedIfFirstRun();
      return read(KEYS.descriptions, []);
    },
    async save(item) {
      const stamped = { ...item, updatedAt: new Date().toISOString() };
      write(KEYS.descriptions, upsert(read(KEYS.descriptions, []), stamped));
      clearDeleted('descriptions', stamped.id);
      return stamped;
    },
    async remove(id) {
      write(KEYS.descriptions, read(KEYS.descriptions, []).filter((d) => d.id !== id));
      markDeleted('descriptions', id);
    },
  },
  settings: {
    async get() {
      return { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
    },
    async save(settings) {
      const stamped = { ...settings, updatedAt: new Date().toISOString() };
      write(KEYS.settings, stamped);
      return stamped;
    },
  },
  sync: {
    getConfig() {
      return { ...DEFAULT_SYNC_CONFIG, ...read(KEYS.syncConfig, {}) };
    },
    saveConfig(cfg) {
      const next = { ...DEFAULT_SYNC_CONFIG, ...read(KEYS.syncConfig, {}), ...cfg };
      write(KEYS.syncConfig, next);
      return next;
    },
    async exportBundle() {
      seedIfFirstRun();
      const s = { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
      return {
        version: 1,
        updatedAt: new Date().toISOString(),
        costings: read(KEYS.costings, []).map((c) => normalizeCosting(c, s)),
        library: read(KEYS.library, []),
        clients: read(KEYS.clients, []),
        descriptions: read(KEYS.descriptions, []),
        settings: s,
        tombstones: readTombstones(),
      };
    },
    async applyBundle(bundle) {
      const s = { ...DEFAULT_SETTINGS, ...(bundle.settings ?? {}) };
      write(KEYS.settings, s);
      write(KEYS.costings, (bundle.costings ?? []).map((c) => normalizeCosting(c, s)));
      write(KEYS.library, bundle.library ?? []);
      write(KEYS.clients, bundle.clients ?? []);
      write(KEYS.descriptions, bundle.descriptions ?? []);
      write(KEYS.tombstones, {
        costings: { ...(bundle.tombstones?.costings ?? {}) },
        library: { ...(bundle.tombstones?.library ?? {}) },
        clients: { ...(bundle.tombstones?.clients ?? {}) },
        descriptions: { ...(bundle.tombstones?.descriptions ?? {}) },
      });
    },
  },
  draft: {
    get(settings) {
      const saved = read(KEYS.draft, null);
      if (!saved || !saved.costing) return null;
      const s = settings ?? { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
      return {
        costing: normalizeCosting(saved.costing, s),
        savedAt: saved.savedAt || null,
      };
    },
    save(costing) {
      try {
        write(KEYS.draft, { costing, savedAt: new Date().toISOString() });
      } catch {
        // Ignore quota errors on private/full storage
      }
    },
    clear() {
      try {
        localStorage.removeItem(KEYS.draft);
      } catch {
        // Ignore storage errors
      }
    },
  },
};

export const repository = localStorageRepository;
