import { useMemo, useState } from 'react';
import {
  BookmarkPlus, BookOpen, Building2, Calculator, ChevronUp, FileCheck2, FileDown, FilePenLine, FilePlus2, FileSpreadsheet, Layers, Package, Printer, Receipt, Save, Sigma, Users,
} from 'lucide-react';
import LineItemTable from './LineItemTable.jsx';
import SummaryPanel from './SummaryPanel.jsx';
import NpdEditorCard from './NpdEditorCard.jsx';
import { ConsumablesCard, FormMetaCard, MaterialSpecsCard, OthersSpecCard, RscBoardCard, ToolingCard } from './BreakdownSpecs.jsx';
import { ClientAutocomplete, ComboInput } from './ClientAutocomplete.jsx';
import { defaultNpdForm } from '../lib/factories.js';
import { computeCosting } from '../lib/calc.js';
import { useMediaQuery } from '../lib/useMediaQuery.js';
import { useApp } from '../context/AppContext.jsx';

export default function CostingEditor({
  draft, setDraft, dirty, isSaved, onSave, onNew, onPreview, onExportExcel, onExportCsv, onOpenLibrary, onOpenClients, onOpenFormulas, onSaveToLibrary, onSaveClientToDirectory,
}) {
  const { money, formulas, clients = [], descriptions = [], onAddDescription } = useApp();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeForm, setActiveForm] = useState('costing'); // 'npd' | 'costing' | 'both'
  const r = useMemo(() => computeCosting(draft, formulas), [draft, formulas]);

  const patch = (p) => setDraft((d) => ({ ...d, ...p }));
  const patchPricing = (p) => setDraft((d) => ({ ...d, pricing: { ...d.pricing, ...p } }));
  const applyClient = (cli) =>
    setDraft((d) => ({
      ...d,
      client: cli.companyName || d.client,
      location: cli.location || d.location,
      npd: {
        ...defaultNpdForm(),
        ...(d.npd ?? {}),
        contactPerson: cli.contactPerson || d.npd?.contactPerson || '',
        email: cli.email || d.npd?.email || '',
        businessType: cli.businessType || d.npd?.businessType || '',
        taxStatus: cli.taxStatus || d.npd?.taxStatus || '',
      },
    }));
  const locationOptions = clients.map((c) => c.location).filter(Boolean);
  const descriptionOptions = descriptions.map((d) => d.text).filter(Boolean);
  const applyBoard = ({ W, L, outs }) => {
    const b = draft.rscBox ?? {};
    const dims = [b.L, b.W, b.H].filter((x) => x !== '' && x !== undefined).join(' x ');
    setDraft((d) => ({
      ...d,
      materialTypes: { ...d.materialTypes, carton: true },
      materialSpecs: {
        ...d.materialSpecs,
        carton: {
          ...d.materialSpecs.carton,
          matlSizeW: String(W),
          matlSizeL: String(L),
          outs: String(outs),
          prodDim: dims || d.materialSpecs.carton.prodDim,
          matlPrice: '',
        },
      },
    }));
  };
  const rowOps = (section) => ({
    rows: draft[section] ?? [],
    onChange: (id, p) =>
      setDraft((d) => ({ ...d, [section]: (d[section] ?? []).map((x) => (x.id === id ? { ...x, ...p } : x)) })),
    onAdd: (row) => setDraft((d) => ({ ...d, [section]: [...(d[section] ?? []), row] })),
    onRemove: (id) => setDraft((d) => ({ ...d, [section]: (d[section] ?? []).filter((x) => x.id !== id) })),
  });

  return (
    <div className="mx-auto max-w-7xl px-3 pb-28 pt-4 sm:px-6 lg:pb-8">
      {/* Title bar + actions */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
            {isSaved ? 'Edit costing' : 'New costing'}
          </h1>
          {dirty && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">Unsaved changes</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-ghost" onClick={onNew}><FilePlus2 size={16} /> New</button>
          <button className="btn btn-accent" onClick={onPreview} title="Edit directly on the printable NPD & Costing paper sheets">
            <FilePenLine size={16} /> Edit on Paper
          </button>
          <button className="btn btn-outline" onClick={onExportExcel} title="Download formatted Excel file (pre-sized, ready to print)">
            <FileSpreadsheet size={16} className="text-emerald-700" /> Excel
          </button>
          <button className="btn btn-outline" onClick={onExportCsv}><FileDown size={16} /> CSV</button>
          <button className="btn btn-outline" onClick={onPreview}><Printer size={16} /> Print / PDF</button>
          <button className="btn btn-primary" onClick={onSave} data-testid="save-btn"><Save size={16} /> Save</button>
        </div>
      </div>

      {/* Obvious Form 1 (NPD) vs Form 2 (Costing) Switcher */}
      <div className="mb-5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]" role="tablist" aria-label="Select form">
        <button
          type="button"
          role="tab"
          aria-selected={activeForm === 'npd'}
          onClick={() => setActiveForm('npd')}
          className={`flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
            activeForm === 'npd'
              ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${activeForm === 'npd' ? 'bg-amber-500 text-slate-900' : 'bg-slate-100 text-slate-700'}`}>
              <FileCheck2 size={17} />
            </div>
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wide">Form 1 · NPD Form</div>
              <div className={`text-[11px] ${activeForm === 'npd' ? 'text-slate-300' : 'text-slate-500'}`}>
                CSFO02-03A · RFQ Details &amp; Request Approval
              </div>
            </div>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${activeForm === 'npd' ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-100 text-slate-600'}`}>
            Page 1
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeForm === 'costing'}
          onClick={() => setActiveForm('costing')}
          className={`flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all ${
            activeForm === 'costing'
              ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${activeForm === 'costing' ? 'bg-amber-500 text-slate-900' : 'bg-slate-100 text-slate-700'}`}>
              <Calculator size={17} />
            </div>
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wide">Form 2 · Costing Breakdown</div>
              <div className={`text-[11px] ${activeForm === 'costing' ? 'text-slate-300' : 'text-slate-500'}`}>
                EFO01-01A · Specs, Materials, Labor &amp; Pricing
              </div>
            </div>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${activeForm === 'costing' ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-100 text-slate-600'}`}>
            Page 2
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeForm === 'both'}
          onClick={() => setActiveForm('both')}
          className={`rounded-xl border-2 px-4 py-3 text-xs font-extrabold uppercase tracking-wide transition-all ${
            activeForm === 'both'
              ? 'border-amber-500 bg-amber-50 text-slate-900'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
          }`}
        >
          View Both
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-5">
          {(activeForm === 'npd' || activeForm === 'both') && (
            <NpdEditorCard
              draft={draft}
              setDraft={setDraft}
              onSaveClientToDirectory={onSaveClientToDirectory}
            />
          )}

          {activeForm === 'both' && (
            <div className="relative py-2">
              <div className="border-t-2 border-dashed border-slate-300" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-300 bg-slate-100 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                Separate Form Below
              </span>
            </div>
          )}

          {(activeForm === 'costing' || activeForm === 'both') && (
          <>
          {/* Form 2 Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-900 bg-slate-900 px-4 py-2.5 text-white">
            <div className="flex items-center gap-2">
              <Calculator size={18} className="text-amber-400" />
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider">
                  Form 2 · Costing Breakdown ({draft.formCode || 'EFO01-01A'})
                </div>
                <div className="text-[11px] text-slate-300">
                  Material specs, RSC board size, labor, consumables, overhead &amp; profit margin
                </div>
              </div>
            </div>
            <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
              Page 2 on Print / PDF
            </span>
          </div>

          {/* Header details */}
          <section className="card p-4" aria-label="Costing details">
            <div className="grid gap-3 sm:grid-cols-6">
              <div className="sm:col-span-4">
                <label className="label" htmlFor="title">Item description / Costing title</label>
                <div className="flex items-center gap-1">
                  <ComboInput
                    id="title"
                    ariaLabel="Item description"
                    heading="Saved Item Descriptions"
                    addLabel="Add item description"
                    options={descriptionOptions}
                    onAdd={onAddDescription}
                    className="input !py-2.5 text-base font-semibold"
                    placeholder="Type or select item description…"
                    value={draft.title}
                    onChange={(v) => patch({ title: v })}
                  />
                  {onAddDescription && (
                    <button
                      type="button"
                      title="Save item description to dropdown list"
                      aria-label="Save item description to dropdown list"
                      disabled={!String(draft.title ?? '').trim()}
                      onClick={() => onAddDescription(draft.title)}
                      className="rounded-md border border-slate-300 bg-white p-2.5 text-slate-600 hover:bg-amber-100 hover:text-slate-900 disabled:opacity-30"
                    >
                      <BookmarkPlus size={16} />
                    </button>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="part-number">Part number</label>
                <input
                  id="part-number"
                  className="input !py-2.5"
                  placeholder="e.g. KDO355-5"
                  value={draft.partNumber ?? ''}
                  onChange={(e) => patch({ partNumber: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="client">Customer name <span className="font-normal normal-case text-slate-500">(optional)</span></label>
                <div className="flex items-center gap-1">
                  <ClientAutocomplete
                    id="client"
                    ariaLabel="Customer name"
                    placeholder="Type or select company…"
                    value={draft.client}
                    onChange={(v) => patch({ client: v })}
                    onPick={applyClient}
                  />
                  {onSaveClientToDirectory && (
                    <button
                      type="button"
                      title="Save company to Client Directory"
                      aria-label="Save company to Client Directory"
                      disabled={!String(draft.client ?? '').trim()}
                      onClick={() => onSaveClientToDirectory(draft)}
                      className="rounded-md border border-slate-300 bg-white p-2 text-slate-600 hover:bg-amber-100 hover:text-slate-900 disabled:opacity-30"
                    >
                      <BookmarkPlus size={16} />
                    </button>
                  )}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="location">Location</label>
                <ComboInput
                  id="location"
                  ariaLabel="Location"
                  heading="Saved Locations"
                  options={locationOptions}
                  className="input"
                  placeholder="e.g. LISP DIEZMO CABUYAO"
                  value={draft.location ?? ''}
                  onChange={(v) => patch({ location: v })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="project-name">Project name</label>
                <input id="project-name" className="input" value={draft.projectName ?? ''} onChange={(e) => patch({ projectName: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="rfq-no">RFQ #</label>
                <input id="rfq-no" className="input" placeholder="RFQ number" value={draft.rfqNo ?? ''} onChange={(e) => patch({ rfqNo: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="date">Date</label>
                <input id="date" type="date" className="input" value={draft.date} onChange={(e) => patch({ date: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="batch" title="Output quantity / MOQ">MOQ / Batch qty</label>
                <input
                  id="batch"
                  type="number"
                  inputMode="decimal"
                  min={1}
                  step="any"
                  className="input input-num"
                  value={draft.batchSize}
                  onChange={(e) => patch({ batchSize: e.target.value })}
                />
              </div>
              <div className="sm:col-span-6">
                <label className="label" htmlFor="notes">Remarks / Notes</label>
                <textarea
                  id="notes"
                  rows={2}
                  className="input resize-y"
                  placeholder="Specs, assumptions, payment terms…"
                  value={draft.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                />
              </div>
            </div>
          </section>

          <RscBoardCard
            box={draft.rscBox ?? { L: '', W: '', H: '' }}
            specs={draft.materialSpecs}
            onBox={(rscBox) => patch({ rscBox })}
            onApply={applyBoard}
          />

          <MaterialSpecsCard
            materialTypes={draft.materialTypes ?? { foam: false, carton: true, others: false }}
            specs={draft.materialSpecs}
            r={r}
            subtotal={r.specMaterials}
            onToggleType={(k, v) => patch({ materialTypes: { ...draft.materialTypes, [k]: v } })}
            onChangeSpec={(k, v) => patch({ materialSpecs: { ...draft.materialSpecs, [k]: v } })}
          />

          <LineItemTable section="materials" icon={Package} subtotal={r.lineMaterials} onSaveToLibrary={onSaveToLibrary} {...rowOps('materials')} />
          <LineItemTable section="labor" icon={Users} subtotal={r.labor} onSaveToLibrary={onSaveToLibrary} {...rowOps('labor')} />
          <ConsumablesCard subtotal={r.consumables} {...rowOps('consumables')} />
          <OthersSpecCard
            othersSpec={draft.othersSpec}
            safetyFactor={r.safetyFactor}
            othersResolved={r.othersCostResolved}
            overheadResolved={r.overheadSpecResolved}
            batch={r.batch}
            subtotal={r.othersSpecTotal}
            onChange={(othersSpec) => patch({ othersSpec })}
          />
          <LineItemTable section="overhead" icon={Layers} subtotal={r.lineOverhead} {...rowOps('overhead')} />
          <FormMetaCard draft={draft} r={r} onPatch={patch} />
          <ToolingCard r={r} {...rowOps('toolingRows')} />
          </>
          )}

          <div className="flex flex-wrap gap-2">
            <button className="btn btn-outline w-full sm:w-auto" onClick={onOpenLibrary}>
              <BookOpen size={16} /> Manage Item Library
            </button>
            {onOpenClients && (
              <button className="btn btn-outline w-full sm:w-auto" onClick={onOpenClients}>
                <Building2 size={16} /> Manage Client Directory
              </button>
            )}
            {onOpenFormulas && (
              <button className="btn btn-outline w-full sm:w-auto" onClick={onOpenFormulas}>
                <Sigma size={16} /> Edit Formulas
              </button>
            )}
          </div>
        </div>

        {/* Desktop: sticky side panel */}
        {isDesktop && (
          <aside className="self-start lg:sticky lg:top-20" aria-label="Cost and profit summary">
            <div className="card p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
                <Receipt size={16} className="text-amber-600" /> Live summary
              </h2>
              <SummaryPanel r={r} pricing={draft.pricing} onPricing={patchPricing} batchSize={draft.batchSize} />
            </div>
          </aside>
        )}
      </div>

      {/* Mobile: bottom bar that expands into a sheet */}
      {!isDesktop && (
        <>
          {sheetOpen && (
            <div className="fixed inset-0 z-40 bg-slate-900/50" onClick={() => setSheetOpen(false)} aria-hidden />
          )}
          <div className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-slate-300 bg-white shadow-[0_-8px_24px_rgba(15,23,42,0.18)]">
            <button
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
              onClick={() => setSheetOpen((o) => !o)}
              aria-expanded={sheetOpen}
              aria-label="Toggle summary"
            >
              <div className="grid flex-1 grid-cols-3 gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Total cost</div>
                  <div className="text-sm font-extrabold tabular-nums">{money(r.totalCost)}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Sell price</div>
                  <div className="text-sm font-extrabold tabular-nums text-amber-700">{money(r.netPrice)}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Profit</div>
                  <div className={`text-sm font-extrabold tabular-nums ${r.netProfit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{money(r.netProfit)}</div>
                </div>
              </div>
              <ChevronUp size={20} className={`shrink-0 transition-transform ${sheetOpen ? 'rotate-180' : ''}`} />
            </button>
            {sheetOpen && (
              <div className="max-h-[70vh] overflow-y-auto border-t border-slate-200 px-4 pb-6 pt-3">
                <SummaryPanel r={r} pricing={draft.pricing} onPricing={patchPricing} batchSize={draft.batchSize} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
