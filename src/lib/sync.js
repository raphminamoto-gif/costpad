/**
 * Authenticated Supabase Cloud Sync engine (works identically on PC Web & Android APK).
 * Protected by Postgres RLS: each signed-in user can only read/write their own rows.
 *
 * Supports 4 explicit sync modes:
 *   - 'merge'              : Smart Merge (add new from both, keep newer edit, never delete)
 *   - 'merge_with_deletes' : Two-Way Sync (add, update newer, AND propagate removals via tombstones)
 *   - 'push'               : Overwrite Cloud with This Device
 *   - 'pull'               : Overwrite This Device with Cloud
 */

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

/**
 * Full authenticated sync cycle against `public.costpad_sync` via Supabase JS.
 */
export async function executeCloudSync(userId, localBundle, mode = 'merge_with_deletes', workspaceKey = 'default') {
  if (!userId) throw new Error('Please sign in to sync your data.');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('You are currently offline. Connect to the internet to sync.');
  }

  const { supabase } = await import('./supabase.js');
  const key = String(workspaceKey || 'default').trim() || 'default';

  let remote = null;
  if (mode !== 'push') {
    const { data, error } = await supabase
      .from('costpad_sync')
      .select('payload, updated_at')
      .eq('user_id', userId)
      .eq('workspace_key', key)
      .maybeSingle();

    if (error) throw new Error(`Could not read cloud data: ${error.message}`);
    remote = data?.payload ?? null;
    if (mode === 'pull' && !remote) {
      throw new Error('No cloud backup found for this account yet. Sync or Push from one device first.');
    }
  }

  const { nextLocal, nextRemote, stats } = mergeBundles(localBundle, remote, mode);

  if (mode !== 'pull') {
    const { error } = await supabase
      .from('costpad_sync')
      .upsert(
        {
          user_id: userId,
          workspace_key: key,
          payload: nextRemote,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,workspace_key' },
      );
    if (error) throw new Error(`Could not save to cloud: ${error.message}`);
  }

  return { nextLocal, hadRemote: Boolean(remote), stats };
}
