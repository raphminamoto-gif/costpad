/**
 * Zero-dependency Supabase Cloud Sync engine (works identically on PC Web & Android APK).
 * Supports 4 explicit sync modes:
 *   - 'merge'              : Smart Merge (add new from both, keep newer edit, never delete)
 *   - 'merge_with_deletes' : Two-Way Sync (add, update newer, AND propagate removals via tombstones)
 *   - 'push'               : Overwrite Cloud with This Device
 *   - 'pull'               : Overwrite This Device with Cloud
 */

export const SYNC_SQL = `create table if not exists costpad_sync (
  workspace_key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table costpad_sync enable row level security;

create policy "Allow CostPad sync"
  on costpad_sync for all
  using (true)
  with check (true);`;

const BUCKETS = ['costings', 'clients', 'library', 'descriptions'];

const ts = (iso) => {
  if (!iso) return 0;
  const n = Date.parse(iso);
  return Number.isFinite(n) ? n : 0;
};

function mergeTombstones(a = {}, b = {}) {
  const out = {};
  for (const bucket of BUCKETS) {
    const merged = { ...(a[bucket] ?? {}) };
    for (const [id, t] of Object.entries(b[bucket] ?? {})) {
      if (!merged[id] || ts(t) > ts(merged[id])) merged[id] = t;
    }
    out[bucket] = merged;
  }
  return out;
}

function mergeList(localList = [], remoteList = [], tombstones = {}, applyDeletions = false) {
  const byId = new Map();
  for (const item of localList) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of remoteList) {
    if (!item?.id) continue;
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, item);
    } else if (ts(item.updatedAt) > ts(prev.updatedAt)) {
      byId.set(item.id, item);
    }
  }

  const out = [];
  for (const [id, item] of byId.entries()) {
    if (applyDeletions) {
      const delTs = ts(tombstones[id]);
      const itemTs = ts(item.updatedAt);
      if (delTs > 0 && delTs >= itemTs) continue;
    }
    out.push(item);
  }
  return out;
}

/**
 * Pure merge of local and remote bundles according to the chosen sync mode.
 * Returns `{ nextLocal, nextRemote, stats }`.
 */
export function mergeBundles(local, remote, mode = 'merge_with_deletes') {
  const now = new Date().toISOString();

  if (mode === 'push' || !remote) {
    const clean = { ...local, updatedAt: now };
    return {
      nextLocal: clean,
      nextRemote: clean,
      stats: { mode: 'push', costings: clean.costings.length, clients: clean.clients.length },
    };
  }

  if (mode === 'pull') {
    const clean = { ...remote, updatedAt: remote.updatedAt || now };
    return {
      nextLocal: clean,
      nextRemote: clean,
      stats: { mode: 'pull', costings: clean.costings.length, clients: clean.clients.length },
    };
  }

  const applyDeletions = mode === 'merge_with_deletes';
  const tombstones = mergeTombstones(local.tombstones, remote.tombstones);

  const merged = {
    version: 1,
    updatedAt: now,
    costings: mergeList(local.costings, remote.costings, tombstones.costings, applyDeletions),
    clients: mergeList(local.clients, remote.clients, tombstones.clients, applyDeletions),
    library: mergeList(local.library, remote.library, tombstones.library, applyDeletions),
    descriptions: mergeList(local.descriptions, remote.descriptions, tombstones.descriptions, applyDeletions),
    settings:
      ts(remote.settings?.updatedAt) > ts(local.settings?.updatedAt)
        ? { ...(local.settings ?? {}), ...(remote.settings ?? {}) }
        : { ...(remote.settings ?? {}), ...(local.settings ?? {}) },
    tombstones,
  };

  return {
    nextLocal: merged,
    nextRemote: merged,
    stats: { mode, costings: merged.costings.length, clients: merged.clients.length },
  };
}

const cleanBaseUrl = (url) => String(url || '').trim().replace(/\/+$/, '');

export function isSyncConfigured(cfg) {
  return Boolean(cleanBaseUrl(cfg?.url) && String(cfg?.anonKey || '').trim() && String(cfg?.workspaceKey || '').trim());
}

const headersFor = (cfg, extra = {}) => ({
  apikey: String(cfg.anonKey).trim(),
  Authorization: `Bearer ${String(cfg.anonKey).trim()}`,
  'Content-Type': 'application/json',
  ...extra,
});

async function parseError(res) {
  try {
    const body = await res.json();
    if (body?.message) return body.message;
    if (body?.hint) return body.hint;
  } catch {
    // ignore JSON parse failure
  }
  return `HTTP ${res.status} ${res.statusText}`;
}

export async function fetchRemoteBundle(cfg) {
  if (!isSyncConfigured(cfg)) throw new Error('Enter your Supabase URL, Anon Key, and Workspace Key first.');
  const base = cleanBaseUrl(cfg.url);
  const key = encodeURIComponent(String(cfg.workspaceKey).trim());
  const res = await fetch(`${base}/rest/v1/costpad_sync?workspace_key=eq.${key}&select=payload,updated_at`, {
    method: 'GET',
    headers: headersFor(cfg),
  });
  if (!res.ok) {
    const msg = await parseError(res);
    if (res.status === 404 || /costpad_sync/i.test(msg)) {
      throw new Error('Table "costpad_sync" not found. Run the SQL snippet in your Supabase SQL Editor first.');
    }
    throw new Error(`Could not read cloud data: ${msg}`);
  }
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return rows[0].payload ?? null;
}

export async function pushRemoteBundle(cfg, bundle) {
  if (!isSyncConfigured(cfg)) throw new Error('Enter your Supabase URL, Anon Key, and Workspace Key first.');
  const base = cleanBaseUrl(cfg.url);
  const res = await fetch(`${base}/rest/v1/costpad_sync?on_conflict=workspace_key`, {
    method: 'POST',
    headers: headersFor(cfg, { Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify({
      workspace_key: String(cfg.workspaceKey).trim(),
      payload: bundle,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    const msg = await parseError(res);
    throw new Error(`Could not save to cloud: ${msg}`);
  }
}

/**
 * Full sync cycle: fetches remote, merges according to `mode`, pushes if needed,
 * and returns `{ nextLocal, hadRemote, stats }`.
 */
export async function executeCloudSync(cfg, localBundle, mode = 'merge_with_deletes') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('You are currently offline. Connect to the internet to sync.');
  }

  let remote = null;
  if (mode !== 'push') {
    remote = await fetchRemoteBundle(cfg);
    if (mode === 'pull' && !remote) {
      throw new Error('No cloud backup found for this Workspace Key yet. Push from one device first.');
    }
  }

  const { nextLocal, nextRemote, stats } = mergeBundles(localBundle, remote, mode);

  if (mode !== 'pull') {
    await pushRemoteBundle(cfg, nextRemote);
  }

  return { nextLocal, hadRemote: Boolean(remote), stats };
}
