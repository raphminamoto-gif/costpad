/**
 * Data layer. The UI only talks to `repository` (async, promise-based), never to
 * localStorage directly. To move to a real database, implement the same
 * methods against your API and swap the export at the bottom:
 *
 *   costings: list() get(id) save(costing) remove(id)
 *   library : list() save(item)  remove(id)
 *   settings: get()  save(settings)
 */
import { DEFAULT_SETTINGS, normalizeCosting } from '../lib/factories.js';
import { SEED_CLIENTS, SEED_COSTINGS, SEED_DESCRIPTIONS, SEED_LIBRARY } from './seed.js';

const KEYS = {
  costings: 'costpad:v1:costings',
  library: 'costpad:v1:library',
  clients: 'costpad:v1:clients',
  descriptions: 'costpad:v1:descriptions',
  settings: 'costpad:v1:settings',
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

const upsert = (list, item) => {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [item, ...list];
  const copy = list.slice();
  copy[i] = item;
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
      write(KEYS.costings, upsert(read(KEYS.costings, []), costing));
      return costing;
    },
    async remove(id) {
      write(KEYS.costings, read(KEYS.costings, []).filter((c) => c.id !== id));
    },
  },
  library: {
    async list() {
      seedIfFirstRun();
      return read(KEYS.library, []);
    },
    async save(item) {
      write(KEYS.library, upsert(read(KEYS.library, []), item));
      return item;
    },
    async remove(id) {
      write(KEYS.library, read(KEYS.library, []).filter((i) => i.id !== id));
    },
  },
  clients: {
    async list() {
      seedIfFirstRun();
      return read(KEYS.clients, []);
    },
    async save(client) {
      write(KEYS.clients, upsert(read(KEYS.clients, []), client));
      return client;
    },
    async remove(id) {
      write(KEYS.clients, read(KEYS.clients, []).filter((c) => c.id !== id));
    },
  },
  descriptions: {
    async list() {
      seedIfFirstRun();
      return read(KEYS.descriptions, []);
    },
    async save(item) {
      write(KEYS.descriptions, upsert(read(KEYS.descriptions, []), item));
      return item;
    },
    async remove(id) {
      write(KEYS.descriptions, read(KEYS.descriptions, []).filter((d) => d.id !== id));
    },
  },
  settings: {
    async get() {
      return { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
    },
    async save(settings) {
      write(KEYS.settings, settings);
      return settings;
    },
  },
};

export const repository = localStorageRepository;
