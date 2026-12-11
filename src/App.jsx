import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { repository } from './data/repository.js';
import { AppProvider } from './context/AppContext.jsx';
import Header from './components/Header.jsx';
import CostingEditor from './components/CostingEditor.jsx';
import SavedCostings from './components/SavedCostings.jsx';
import PreviewPage from './components/PreviewPage.jsx';
import ItemLibraryDrawer from './components/ItemLibraryDrawer.jsx';
import ClientDirectoryDrawer from './components/ClientDirectoryDrawer.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import FormulasModal from './components/FormulasModal.jsx';
import { DEFAULT_SETTINGS, duplicateCosting, newCosting, uid } from './lib/factories.js';
import { downloadCsv } from './lib/csv.js';
import { downloadExcel } from './lib/excel.js';
import { resolveFormulas } from './lib/formulaDefs.js';

const snapshot = (c) => JSON.stringify(c);

export default function App() {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [library, setLibrary] = useState([]);
  const [clients, setClients] = useState([]);
  const [descriptions, setDescriptions] = useState([]);
  const [costings, setCostings] = useState([]);
  const [view, setView] = useState('editor'); // 'editor' | 'saved' | 'preview'
  const [previewFrom, setPreviewFrom] = useState('editor');
  const [previewTarget, setPreviewTarget] = useState(null);
  const [draft, setDraft] = useState(() => newCosting(DEFAULT_SETTINGS));
  const [baseline, setBaseline] = useState(() => snapshot(draft));
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [clientsOpen, setClientsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [formulasOpen, setFormulasOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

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
      setSettings(s);
      setLibrary(lib);
      setClients(cli);
      setDescriptions(descs);
      setCostings(list);
      setDraft(fresh);
      setBaseline(snapshot(fresh));
      setReady(true);
    })();
  }, []);

  const dirty = snapshot(draft) !== baseline;
  const isSaved = useMemo(() => costings.some((c) => c.id === draft.id), [costings, draft.id]);

  // warn on tab close with unsaved edits
  useEffect(() => {
    const onUnload = (e) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);

  const confirmDiscard = () => !dirty || window.confirm('You have unsaved changes. Discard them?');

  const loadIntoEditor = (costing) => {
    const copy = structuredClone(costing);
    setDraft(copy);
    setBaseline(snapshot(copy));
    setView('editor');
    window.scrollTo({ top: 0 });
  };

  // ---- costing actions ----
  const handleNew = () => {
    if (!confirmDiscard()) return;
    loadIntoEditor(newCosting(settings));
  };

  const handleSave = async () => {
    const toSave = {
      ...draft,
      title: draft.title.trim() || 'Untitled costing',
      updatedAt: new Date().toISOString(),
    };
    await repository.costings.save(toSave);
    setCostings((list) => (list.some((c) => c.id === toSave.id) ? list.map((c) => (c.id === toSave.id ? toSave : c)) : [toSave, ...list]));
    setDraft(toSave);
    setBaseline(snapshot(toSave));
    notify('Costing saved');
  };

  const handleOpen = (c) => {
    if (c.id !== draft.id && !confirmDiscard()) return;
    loadIntoEditor(c);
  };

  const handleDuplicate = async (c) => {
    if (c.id === draft.id && dirty) c = draft; // duplicate what is on screen
    else if (c.id !== draft.id && !confirmDiscard()) return;
    const copy = duplicateCosting(c);
    await repository.costings.save(copy);
    setCostings((list) => [copy, ...list]);
    loadIntoEditor(copy);
    notify('Duplicated — editing the copy');
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Delete “${c.title || 'Untitled costing'}”? This cannot be undone.`)) return;
    await repository.costings.remove(c.id);
    setCostings((list) => list.filter((x) => x.id !== c.id));
    if (c.id === draft.id) {
      const fresh = newCosting(settings);
      setDraft(fresh);
      setBaseline(snapshot(fresh));
    }
    notify('Costing deleted');
  };

  const openPreview = (costing, from) => {
    setPreviewTarget(from === 'editor' ? costing : structuredClone(costing));
    setPreviewFrom(from);
    setView('preview');
    window.scrollTo({ top: 0 });
  };

  const handleUpdatePreview = (updater) => {
    if (previewFrom === 'editor') {
      setDraft((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        setPreviewTarget(next);
        return next;
      });
      return;
    }
    setPreviewTarget((prev) => {
      if (!prev) return prev;
      const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
      setCostings((list) => list.map((c) => (c.id === next.id ? next : c)));
      if (next.id === draft.id) setDraft(next);
      return next;
    });
  };

  const activePreview = previewFrom === 'editor' ? draft : previewTarget;

  const handleSavePreview = async () => {
    if (!activePreview) return;
    const toSave = {
      ...activePreview,
      title: activePreview.title.trim() || 'Untitled costing',
      updatedAt: new Date().toISOString(),
    };
    await repository.costings.save(toSave);
    setCostings((list) =>
      list.some((c) => c.id === toSave.id)
        ? list.map((c) => (c.id === toSave.id ? toSave : c))
        : [toSave, ...list],
    );
    setPreviewTarget(toSave);
    if (toSave.id === draft.id) {
      setDraft(toSave);
      setBaseline(snapshot(toSave));
    }
    notify('Costing saved');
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

  const saveDraftClientToDirectory = (d) => {
    const companyName = String(d.client ?? '').trim();
    if (!companyName) return;
    const existing = clients.find((c) => c.companyName.toLowerCase() === companyName.toLowerCase());
    saveClient({
      id: existing?.id ?? uid(),
      companyName,
      contactPerson: d.npd?.contactPerson || existing?.contactPerson || '',
      email: d.npd?.email || existing?.email || '',
      location: d.location || existing?.location || '',
      businessType: d.npd?.businessType || existing?.businessType || '',
      taxStatus: d.npd?.taxStatus || existing?.taxStatus || '',
    });
    notify(existing ? `Updated “${companyName}” in Client Directory` : `Saved “${companyName}” to Client Directory`);
  };

  /** Bookmark button on a row: add to library, or update an item with the same name. */
  const saveRowToLibrary = (category, row) => {
    const name = String(row.name).trim();
    if (!name) return;
    const existing = library.find((i) => i.category === category && i.name.toLowerCase() === name.toLowerCase());
    saveLibraryItem({ id: existing?.id ?? uid(), category, name, unit: row.unit || 'pcs', unitCost: Number(row.unitCost) || 0 });
    notify(existing ? `Updated “${name}” in Item Library` : `Saved “${name}” to Item Library`);
  };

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
        onOpenPaper={() => openPreview(draft, 'editor')}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenClients={() => setClientsOpen(true)}
        onOpenFormulas={() => setFormulasOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {view === 'editor' && (
        <CostingEditor
          draft={draft}
          setDraft={setDraft}
          dirty={dirty}
          isSaved={isSaved}
          onSave={handleSave}
          onNew={handleNew}
          onPreview={() => openPreview(draft, 'editor')}
          onExportExcel={() => downloadExcel(draft, { settings, formulas: resolveFormulas(settings.formulas) })}
          onExportCsv={() => downloadCsv(draft, { currency: settings.currency, formulas: resolveFormulas(settings.formulas) })}
          onOpenLibrary={() => setLibraryOpen(true)}
          onOpenClients={() => setClientsOpen(true)}
          onOpenFormulas={() => setFormulasOpen(true)}
          onSaveToLibrary={saveRowToLibrary}
          onSaveClientToDirectory={saveDraftClientToDirectory}
        />
      )}
      {view === 'saved' && (
        <SavedCostings
          costings={costings}
          onNew={handleNew}
          onOpen={handleOpen}
          onPreview={(c) => openPreview(c, 'saved')}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
        />
      )}
      {view === 'preview' && activePreview && (
        <PreviewPage
          costing={activePreview}
          onChange={handleUpdatePreview}
          onSave={handleSavePreview}
          onOpenFormulas={() => setFormulasOpen(true)}
          onBack={() => setView(previewFrom)}
        />
      )}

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

      {toast && (
        <div
          role="status"
          className="no-print fixed left-1/2 top-16 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xl"
        >
          <CheckCircle2 size={16} className="text-amber-400" /> {toast}
        </div>
      )}
    </AppProvider>
  );
}
