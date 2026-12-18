import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { repository } from './data/repository.js';
import { AppProvider } from './context/AppContext.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Header from './components/Header.jsx';
import SavedCostings from './components/SavedCostings.jsx';
import PreviewPage from './components/PreviewPage.jsx';
import ItemLibraryDrawer from './components/ItemLibraryDrawer.jsx';
import ClientDirectoryDrawer from './components/ClientDirectoryDrawer.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import FormulasModal from './components/FormulasModal.jsx';
import CloudSyncModal from './components/CloudSyncModal.jsx';
import { DEFAULT_SETTINGS, duplicateCosting, newCosting, uid } from './lib/factories.js';
import { resolveFormulas } from './lib/formulaDefs.js';
import { executeCloudSync } from './lib/sync.js';
import { createHistory, recordHistory, stepRedo, stepUndo } from './lib/history.js';

const snapshot = (c) => JSON.stringify(c);

export default function App() {
  const { user, signOut } = useAuth();
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [library, setLibrary] = useState([]);
  const [clients, setClients] = useState([]);
  const [descriptions, setDescriptions] = useState([]);
  const [costings, setCostings] = useState([]);
  const [view, setView] = useState('paper'); // 'paper' | 'saved'
  const [draft, setDraft] = useState(() => newCosting(DEFAULT_SETTINGS));
  const [baseline, setBaseline] = useState(() => snapshot(draft));
  const [draftAutoSaved, setDraftAutoSaved] = useState(false);
  const [historyFlags, setHistoryFlags] = useState({ canUndo: false, canRedo: false });
  const historyRef = useRef(createHistory());
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const saveRef = useRef(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [clientsOpen, setClientsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [formulasOpen, setFormulasOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncConfig, setSyncConfig] = useState(() => repository.sync.getConfig());
  const [syncing, setSyncing] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('costpad:v1:theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('costpad:v1:theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const notify = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // ---- initial load (async so a real DB can replace localStorage later) ----
  useEffect(() => {
    (async () => {
      const [s, lib, cli, descs, list] = await Promise.all([
        repository.settings.get(),
        repository.library.list(),
        repository.clients.list(),
        repository.descriptions.list(),
        repository.costings.list(),
      ]);
      const fresh = newCosting(s);
      const recovered = repository.draft.get(s);
      setSettings(s);
      setLibrary(lib);
      setClients(cli);
      setDescriptions(descs);
      setCostings(list);
      if (recovered?.costing) {
        const existing = list.find((c) => c.id === recovered.costing.id);
        setDraft(recovered.costing);
        setBaseline(snapshot(existing ?? fresh));
        setDraftAutoSaved(true);
        notify('Restored unsaved draft');
      } else {
        setDraft(fresh);
        setBaseline(snapshot(fresh));
      }
      historyRef.current = createHistory();
      setHistoryFlags({ canUndo: false, canRedo: false });
      setReady(true);
    })();
  }, [notify]);

  const dirty = snapshot(draft) !== baseline;
  const isSaved = useMemo(() => costings.some((c) => c.id === draft.id), [costings, draft.id]);

  // Auto-save unsaved edits to localStorage so nothing is lost on refresh/app close
  useEffect(() => {
    if (!ready) return;
    if (!dirty) {
      repository.draft.clear();
      setDraftAutoSaved(false);
      return;
    }
    const timer = setTimeout(() => {
      repository.draft.save(draft);
      setDraftAutoSaved(true);
    }, 400);
    return () => clearTimeout(timer);
  }, [ready, dirty, draft]);

  const syncHistoryFlags = useCallback(() => {
    setHistoryFlags({
      canUndo: historyRef.current.past.length > 0,
      canRedo: historyRef.current.future.length > 0,
    });
  }, []);

  const handleDraftChange = useCallback(
    (updater) => {
      setDraft((cur) => {
        const next = typeof updater === 'function' ? updater(cur) : updater;
        if (!next || next === cur || snapshot(next) === snapshot(cur)) return cur;
        historyRef.current = recordHistory(historyRef.current, cur, Date.now());
        setHistoryFlags({
          canUndo: historyRef.current.past.length > 0,
          canRedo: false,
        });
        return next;
      });
    },
    [],
  );

  const handleUndo = useCallback(() => {
    const res = stepUndo(historyRef.current, draftRef.current);
    if (!res.changed) return;
    historyRef.current = res.history;
    setDraft(res.state);
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    const res = stepRedo(historyRef.current, draftRef.current);
    if (!res.changed) return;
    historyRef.current = res.history;
    setDraft(res.state);
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  // Keyboard shortcuts: Ctrl+S (Save), Ctrl+Z / Cmd+Z (Undo) & Ctrl+Y / Cmd+Shift+Z (Redo)
  useEffect(() => {
    const modalOpen = libraryOpen || clientsOpen || settingsOpen || formulasOpen || syncOpen;
    if (view !== 'paper' || modalOpen) return;
    const onKeyDown = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 's' && !e.shiftKey) {
        e.preventDefault();
        saveRef.current?.();
      } else if (key === 'z' && !e.shiftKey) {
        if (historyRef.current.past.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        if (historyRef.current.future.length > 0) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, libraryOpen, clientsOpen, settingsOpen, formulasOpen, syncOpen, handleUndo, handleRedo]);

  // warn on tab close with unsaved edits
  useEffect(() => {
    const onUnload = (e) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  const confirmDiscard = () => !dirty || window.confirm('You have unsaved changes. Discard them?');

  const loadIntoPaper = (costing) => {
    const copy = structuredClone(costing);
    repository.draft.clear();
    setDraftAutoSaved(false);
    historyRef.current = createHistory();
    setHistoryFlags({ canUndo: false, canRedo: false });
    setDraft(copy);
    setBaseline(snapshot(copy));
    setView('paper');
    window.scrollTo({ top: 0 });
  };

  // ---- costing actions ----
  const handleNew = () => {
    if (!confirmDiscard()) return;
    loadIntoPaper(newCosting(settings));
  };

  const handleSave = async () => {
    const toSave = {
      ...draft,
      title: draft.title.trim() || 'Untitled costing',
      updatedAt: new Date().toISOString(),
    };
    await repository.costings.save(toSave);
    repository.draft.clear();
    setDraftAutoSaved(false);
    setCostings((list) => (list.some((c) => c.id === toSave.id) ? list.map((c) => (c.id === toSave.id ? toSave : c)) : [toSave, ...list]));
    setDraft(toSave);
    setBaseline(snapshot(toSave));
    notify('Costing saved');
  };
  saveRef.current = handleSave;

  const handleOpen = (c) => {
    if (c.id !== draft.id && !confirmDiscard()) return;
    loadIntoPaper(c);
  };

  const handleDuplicate = async (c) => {
    if (c.id === draft.id && dirty) c = draft;
    else if (c.id !== draft.id && !confirmDiscard()) return;
    const copy = duplicateCosting(c);
    await repository.costings.save(copy);
    setCostings((list) => [copy, ...list]);
    loadIntoPaper(copy);
    notify('Duplicated — editing the copy');
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Delete “${c.title || 'Untitled costing'}”? This cannot be undone.`)) return;
    await repository.costings.remove(c.id);
    setCostings((list) => list.filter((x) => x.id !== c.id));
    if (c.id === draft.id) {
      const fresh = newCosting(settings);
      repository.draft.clear();
      setDraftAutoSaved(false);
      historyRef.current = createHistory();
      setHistoryFlags({ canUndo: false, canRedo: false });
      setDraft(fresh);
      setBaseline(snapshot(fresh));
    }
    notify('Costing deleted');
  };

  // ---- library actions ----
  const saveLibraryItem = useCallback(async (item) => {
    setLibrary((list) => (list.some((i) => i.id === item.id) ? list.map((i) => (i.id === item.id ? item : i)) : [item, ...list]));
    await repository.library.save({ ...item, unitCost: item.unitCost === '' ? 0 : Number(item.unitCost) || 0 });
  }, []);

  const removeLibraryItem = useCallback(async (id) => {
    setLibrary((list) => list.filter((i) => i.id !== id));
    await repository.library.remove(id);
  }, []);

  // ---- client directory actions ----
  const saveClient = useCallback(async (client) => {
    setClients((list) => (list.some((c) => c.id === client.id) ? list.map((c) => (c.id === client.id ? client : c)) : [client, ...list]));
    await repository.clients.save(client);
  }, []);

  const removeClient = useCallback(async (id) => {
    setClients((list) => list.filter((c) => c.id !== id));
    await repository.clients.remove(id);
  }, []);

  // ---- item description actions ----
  const saveDescription = useCallback(async (item) => {
    setDescriptions((list) => (list.some((d) => d.id === item.id) ? list.map((d) => (d.id === item.id ? item : d)) : [item, ...list]));
    await repository.descriptions.save(item);
  }, []);

  const removeDescription = useCallback(async (id) => {
    setDescriptions((list) => list.filter((d) => d.id !== id));
    await repository.descriptions.remove(id);
  }, []);

  const addDescriptionByText = useCallback(
    (text) => {
      const clean = String(text ?? '').trim();
      if (!clean) return;
      const exists = descriptions.some((d) => (d.text || '').toLowerCase() === clean.toLowerCase());
      if (exists) {
        notify(`“${clean}” is already in Item Descriptions`);
        return;
      }
      saveDescription({ id: uid(), text: clean });
      notify(`Saved “${clean}” to Item Descriptions`);
    },
    [descriptions, saveDescription, notify],
  );

  const saveSettings = async (s) => {
    await repository.settings.save(s);
    setSettings(s);
    setSettingsOpen(false);
    notify('Settings saved');
  };

  const saveFormulas = async (overrides) => {
    const next = { ...settings, formulas: overrides };
    await repository.settings.save(next);
    setSettings(next);
    setFormulasOpen(false);
    notify('Formulas saved — all sheets recalculated');
  };

  const reloadAllFromRepo = useCallback(async () => {
    const [s, lib, cli, descs, list] = await Promise.all([
      repository.settings.get(),
      repository.library.list(),
      repository.clients.list(),
      repository.descriptions.list(),
      repository.costings.list(),
    ]);
    setSettings(s);
    setLibrary(lib);
    setClients(cli);
    setDescriptions(descs);
    setCostings(list);
    return { s, list };
  }, []);

  const handleSaveSyncConfig = useCallback((cfg) => {
    const saved = repository.sync.saveConfig(cfg);
    setSyncConfig(saved);
    return saved;
  }, []);

  const handleRunSync = useCallback(
    async (mode, { silent = false } = {}) => {
      if (!user?.id) {
        return { ok: false, message: 'Please sign in to sync.' };
      }
      setSyncing(true);
      try {
        const localBundle = await repository.sync.exportBundle();
        const { nextLocal, stats } = await executeCloudSync(user.id, localBundle, mode);
        await repository.sync.applyBundle(nextLocal);
        const { list } = await reloadAllFromRepo();
        // If the currently open draft exists in synced costings and wasn't dirty, refresh it
        setDraft((cur) => {
          const updated = list.find((c) => c.id === cur.id);
          if (updated && snapshot(cur) === baseline) {
            setBaseline(snapshot(updated));
            return structuredClone(updated);
          }
          return cur;
        });
        const updatedCfg = repository.sync.saveConfig({ lastSyncedAt: new Date().toISOString() });
        setSyncConfig(updatedCfg);
        const msg =
          mode === 'push'
            ? `Cloud overwritten (${stats.costings} costings, ${stats.clients} clients)`
            : mode === 'pull'
              ? `Device updated from cloud (${stats.costings} costings, ${stats.clients} clients)`
              : `Synced (${stats.costings} costings, ${stats.clients} clients)`;
        if (!silent) notify(msg);
        return { ok: true, message: msg };
      } catch (err) {
        const message = err?.message || 'Sync failed';
        if (!silent) notify(message);
        return { ok: false, message };
      } finally {
        setSyncing(false);
      }
    },
    [user?.id, reloadAllFromRepo, baseline, notify],
  );

  // Auto-sync on sign-in / startup (once ready) and whenever internet reconnects
  useEffect(() => {
    if (!ready || !user?.id || !syncConfig.autoSync) return;
    const runAuto = () => {
      if (navigator.onLine !== false) {
        handleRunSync(syncConfig.autoMode || 'merge_with_deletes', { silent: true });
      }
    };
    runAuto();
    window.addEventListener('online', runAuto);
    return () => window.removeEventListener('online', runAuto);
  }, [ready, user?.id, syncConfig.autoSync, syncConfig.autoMode]);

  const goView = (v) => {
    if (v === view) return;
    setView(v);
  };

  if (!ready) return <div className="p-10 text-center text-slate-600">Loading…</div>;

  return (
    <AppProvider
      settings={settings}
      library={library}
      clients={clients}
      descriptions={descriptions}
      onAddDescription={addDescriptionByText}
    >
      <Header
        view={view}
        onView={goView}
        savedCount={costings.length}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        syncConfigured={Boolean(user)}
        syncing={syncing}
        onOpenSync={() => setSyncOpen(true)}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenClients={() => setClientsOpen(true)}
        onOpenFormulas={() => setFormulasOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main key={view} className="animate-fade-up">
        {view === 'paper' && (
          <PreviewPage
            costing={draft}
            dirty={dirty}
            draftAutoSaved={draftAutoSaved}
            isSaved={isSaved}
            canUndo={historyFlags.canUndo}
            canRedo={historyFlags.canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onChange={handleDraftChange}
            onSave={handleSave}
            onNew={handleNew}
            onOpenFormulas={() => setFormulasOpen(true)}
          />
        )}
        {view === 'saved' && (
          <SavedCostings
            costings={costings}
            onNew={handleNew}
            onOpen={handleOpen}
            onPreview={handleOpen}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
          />
        )}
      </main>

      <ItemLibraryDrawer
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSave={saveLibraryItem}
        onRemove={removeLibraryItem}
        onSaveDescription={saveDescription}
        onRemoveDescription={removeDescription}
      />
      <ClientDirectoryDrawer
        open={clientsOpen}
        onClose={() => setClientsOpen(false)}
        onSave={saveClient}
        onRemove={removeClient}
      />
      {settingsOpen && <SettingsModal settings={settings} onSave={saveSettings} onClose={() => setSettingsOpen(false)} />}
      {formulasOpen && (
        <FormulasModal
          formulas={resolveFormulas(settings.formulas)}
          onSave={saveFormulas}
          onClose={() => setFormulasOpen(false)}
        />
      )}
      {syncOpen && (
        <CloudSyncModal
          user={user}
          config={syncConfig}
          syncing={syncing}
          onSaveConfig={handleSaveSyncConfig}
          onRunSync={handleRunSync}
          onSignOut={async () => {
            setSyncOpen(false);
            await signOut();
          }}
          onClose={() => setSyncOpen(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="no-print animate-toast-in fixed left-1/2 top-16 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xl"
        >
          <CheckCircle2 size={16} className="text-amber-400" /> {toast}
        </div>
      )}
    </AppProvider>
  );
}
