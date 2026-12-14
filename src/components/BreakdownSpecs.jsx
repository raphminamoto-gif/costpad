import { useState } from 'react';
import { Box, ChevronDown, Droplets, Plus, ShieldCheck, Trash2, Wrench, Ruler, Scissors } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { computeRscBoard } from '../lib/calc.js';
import { newConsumableRow, newToolingRow } from '../lib/factories.js';
import { fmtPercent } from '../lib/format.js';
import { TRUCKING_RATES } from '../data/seed.js';
import NumberField from './NumberField.jsx';

const SpecField = ({ label, value, onChange, type = 'text', placeholder = '', num = false }) => (
  <div>
    <label className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
      {label}
    </label>
    {num ? (
      <NumberField
        className="input input-num !py-1.5"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
      />
    ) : (
      <input
        type={type}
        className="input !py-1.5"
        placeholder={placeholder}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      />
    )}
  </div>
);

/**
 * Material Specifications card: Foam, Carton, and Others (matching EFO01-01A).
 */
export function MaterialSpecsCard({ materialTypes, specs, r, onToggleType, onChangeSpec, subtotal }) {
  const { money } = useApp();
  const [activeTab, setActiveTab] = useState(() =>
    materialTypes.carton ? 'carton' : materialTypes.foam ? 'foam' : 'others',
  );
  const [collapsed, setCollapsed] = useState(false);

  const AUTO_TRIGGER_FIELDS = new Set(['matlSizeW', 'matlSizeL', 'rollWidthIn', 'buyingPrice', 'outs']);
  const patch = (kind, field, val) => {
    const next = { ...specs[kind], [field]: val };
    // Re-enable live formula whenever a formula input changes
    if (AUTO_TRIGGER_FIELDS.has(field)) next.matlPrice = '';
    onChangeSpec(kind, next);
  };

  const tabs = [
    { key: 'foam', label: 'Foam' },
    { key: 'carton', label: 'Carton' },
    { key: 'others', label: 'Others' },
  ];

  return (
    <section className="card" aria-label="Material specifications">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900"
        >
          <Box size={16} className="text-amber-600" aria-hidden />
          Material Specs (Foam / Carton / Others)
          <ChevronDown size={15} className={`text-slate-500 transition-transform ${collapsed ? '-rotate-90' : ''}`} />
        </button>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 text-xs font-semibold text-slate-700">
            {tabs.map((t) => (
              <label key={t.key} className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  className="h-3.5 w-3.5 accent-slate-900"
                  checked={!!materialTypes[t.key]}
                  onChange={(e) => {
                    onToggleType(t.key, e.target.checked);
                    if (e.target.checked) setActiveTab(t.key);
                  }}
                />
                {t.label}
              </label>
            ))}
          </div>
          <span className="text-sm font-bold tabular-nums">{money(subtotal)}</span>
        </div>
      </header>

      {!collapsed && (
        <div className="p-4">
          <div className="mb-3 inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`rounded px-3 py-1 text-xs font-bold transition-colors ${
                  activeTab === t.key ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-700 hover:bg-white'
                }`}
              >
                Material for {t.label}
                {materialTypes[t.key] ? ' ✓' : ''}
              </button>
            ))}
          </div>

          {activeTab === 'foam' && (
            <div className="space-y-2">
              <div className="grid gap-3 sm:grid-cols-4">
                <SpecField label="1. Foam Type" value={specs.foam.type} onChange={(v) => patch('foam', 'type', v)} />
                <SpecField label="2. Density" value={specs.foam.density} onChange={(v) => patch('foam', 'density', v)} />
                <SpecField label="3. Matl Size" value={specs.foam.matlSize} onChange={(v) => patch('foam', 'matlSize', v)} />
                <SpecField label="4. Buying Price" value={specs.foam.buyingPrice} onChange={(v) => patch('foam', 'buyingPrice', v)} type="number" num placeholder="0.00" />
                <SpecField label="5. Supplier" value={specs.foam.supplier} onChange={(v) => patch('foam', 'supplier', v)} />
                <SpecField label="6. # of Outs" value={specs.foam.outs} onChange={(v) => patch('foam', 'outs', v)} type="number" num placeholder="1" />
                <SpecField label="7. Prod. Dim." value={specs.foam.prodDim} onChange={(v) => patch('foam', 'prodDim', v)} />
                <SpecField
                  label="8. Matl Price (auto)"
                  value={specs.foam.matlPrice !== '' && specs.foam.matlPrice !== undefined ? specs.foam.matlPrice : r?.foamMatlPrice || ''}
                  onChange={(v) => patch('foam', 'matlPrice', v)}
                  type="number"
                  num
                  placeholder="0.00"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Formula: <span className="font-mono">Buying Price × # of Outs</span> = <strong className="text-slate-800">{money(r?.foamMatlPrice ?? 0)}</strong>
              </p>
            </div>
          )}

          {activeTab === 'carton' && (
            <div className="space-y-2">
              <div className="grid gap-3 sm:grid-cols-4">
                <SpecField label="1. Flute Type" value={specs.carton.fluteType} onChange={(v) => patch('carton', 'fluteType', v)} placeholder="e.g. e, B, C, BC" />
                <SpecField label="2. Paper Comb." value={specs.carton.paperComb} onChange={(v) => patch('carton', 'paperComb', v)} placeholder="e.g. 2KR, 150/125/150" />
                <div className="grid grid-cols-2 gap-1.5">
                  <SpecField label="3. Size W (mm)" value={specs.carton.matlSizeW} onChange={(v) => patch('carton', 'matlSizeW', v)} type="number" num placeholder="725" />
                  <SpecField label="Size L (mm)" value={specs.carton.matlSizeL} onChange={(v) => patch('carton', 'matlSizeL', v)} type="number" num placeholder="2016" />
                </div>
                <SpecField
                  label="Roll Width (in, auto = W+2)"
                  value={specs.carton.rollWidthIn ?? ''}
                  onChange={(v) => patch('carton', 'rollWidthIn', v)}
                  type="number"
                  num
                  placeholder={r?.cartonRollIn > 0 ? String(r.cartonRollIn) : 'auto'}
                />
                <SpecField label="4. Buying Price (/sqft)" value={specs.carton.buyingPrice} onChange={(v) => patch('carton', 'buyingPrice', v)} type="number" num placeholder="0.00" />
                <SpecField label="5. Supplier" value={specs.carton.supplier} onChange={(v) => patch('carton', 'supplier', v)} placeholder="e.g. TRIPLE" />
                <SpecField label="6. # of Outs" value={specs.carton.outs} onChange={(v) => patch('carton', 'outs', v)} type="number" num placeholder="1" />
                <SpecField label="7. Prod. Dim." value={specs.carton.prodDim} onChange={(v) => patch('carton', 'prodDim', v)} placeholder="e.g. 535 x 440 x 230" />
                <div className="sm:col-span-2">
                  <SpecField
                    label="8. Matl Price (auto-calculated)"
                    value={specs.carton.matlPrice !== '' && specs.carton.matlPrice !== undefined ? specs.carton.matlPrice : r?.cartonMatlPrice || ''}
                    onChange={(v) => patch('carton', 'matlPrice', v)}
                    type="number"
                    num
                    placeholder="0.00"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Formula: <span className="font-mono">((W÷25.4) × (L÷25.4) ÷ 144 × Buying Price) ÷ Outs</span>
                {r?.cartonSqFt > 0 && (
                  <> · Area: <strong className="text-slate-700">{r.cartonSqFt.toFixed(2)} sq.ft</strong> · Matl Price: <strong className="text-slate-900">{money(r.cartonMatlPrice)}</strong></>
                )}
              </p>
            </div>
          )}

          {activeTab === 'others' && (
            <div className="space-y-2">
              <div className="grid gap-3 sm:grid-cols-4">
                <SpecField label="1. Material Type" value={specs.others.type} onChange={(v) => patch('others', 'type', v)} />
                <SpecField label="2. Total Volume" value={specs.others.totalVolume} onChange={(v) => patch('others', 'totalVolume', v)} />
                <SpecField label="3. Material Size" value={specs.others.matlSize} onChange={(v) => patch('others', 'matlSize', v)} />
                <SpecField label="4. Buying Price" value={specs.others.buyingPrice} onChange={(v) => patch('others', 'buyingPrice', v)} type="number" num placeholder="0.00" />
                <SpecField label="5. Supplier Name" value={specs.others.supplier} onChange={(v) => patch('others', 'supplier', v)} />
                <SpecField label="6. # of Outs" value={specs.others.outs} onChange={(v) => patch('others', 'outs', v)} type="number" num placeholder="1" />
                <SpecField label="7. Prod. Dim." value={specs.others.prodDim} onChange={(v) => patch('others', 'prodDim', v)} />
                <SpecField
                  label="8. Matl Price (auto)"
                  value={specs.others.matlPrice !== '' && specs.others.matlPrice !== undefined ? specs.others.matlPrice : r?.othersMatlPrice || ''}
                  onChange={(v) => patch('others', 'matlPrice', v)}
                  type="number"
                  num
                  placeholder="0.00"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Formula: <span className="font-mono">Buying Price ÷ # of Outs</span> = <strong className="text-slate-800">{money(r?.othersMatlPrice ?? 0)}</strong>
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Printing & Joint Consumables table (PHOTOPOLYMER, INK, WAX, GLUE, STAPLE...).
 */
export function ConsumablesCard({ rows, subtotal, onChange, onAdd, onRemove }) {
  const { money } = useApp();
  return (
    <section className="card" aria-label="Printing and joint consumables">
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
          <Droplets size={16} className="text-amber-600" aria-hidden /> Printing &amp; Joint Consumables
        </h2>
        <span className="text-sm font-bold tabular-nums">{money(subtotal)}</span>
      </header>
      <div className="px-4 py-3">
        <div className="mb-1 hidden grid-cols-[minmax(0,1fr)_7.5rem_8rem_2.5rem] gap-x-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 md:grid">
          <div className="pl-0.5">Consumable</div>
          <div className="pr-2.5 text-right">Charges</div>
          <div className="pl-0.5">Total Area</div>
          <div />
        </div>
        <div className="space-y-1.5">
          {rows.map((row) => (
            <div key={row.id} className="grid grid-cols-[1fr_6rem_6rem_auto] items-center gap-2 md:grid-cols-[minmax(0,1fr)_7.5rem_8rem_2.5rem]">
              <input
                aria-label="Consumable name"
                className="input"
                placeholder="e.g. INK, GLUE"
                value={row.name}
                onChange={(e) => onChange(row.id, { name: e.target.value })}
              />
              <NumberField
                aria-label="Consumable charge"
                className="input input-num"
                placeholder="0.00"
                value={row.charge ?? ''}
                onChange={(v) => onChange(row.id, { charge: v })}
              />
              <input
                aria-label="Total area"
                className="input"
                placeholder="Area"
                value={row.totalArea ?? ''}
                onChange={(e) => onChange(row.id, { totalArea: e.target.value })}
              />
              <button
                type="button"
                tabIndex={-1}
                title="Delete row"
                aria-label="Delete consumable"
                onClick={() => onRemove(row.id)}
                className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <button type="button" onClick={() => onAdd(newConsumableRow())} className="btn btn-outline btn-sm">
            <Plus size={14} /> Add consumable
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * Structured "Others" inputs matching the form (Blade/Mold, Overhead + Frequency, Safety Factor, Others).
 */
export function OthersSpecCard({ othersSpec, safetyFactor, othersResolved, overheadResolved = 0, batch = 1, subtotal, onChange }) {
  const { money } = useApp();
  const patch = (p) => onChange({ ...othersSpec, ...p });
  const pickRoute = (id) => {
    if (!id) {
      patch({ overheadRoute: '', overheadRate: '' });
      return;
    }
    const found = TRUCKING_RATES.find((t) => t.id === id);
    if (found) patch({ overheadRoute: found.id, overheadRate: found.rate, overhead: '' });
  };
  const activeRoute = TRUCKING_RATES.find((t) => t.id === othersSpec.overheadRoute);

  return (
    <section className="card" aria-label="Others breakdown">
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
          <Wrench size={16} className="text-amber-600" aria-hidden /> Others (Blade / Mold, Overhead, Safety Factor)
        </h2>
        <span className="text-sm font-bold tabular-nums">{money(subtotal)}</span>
      </header>
      <div className="grid gap-3 p-4 sm:grid-cols-4">
        <SpecField
          label="Blade / Mold"
          value={othersSpec.bladeMold}
          onChange={(v) => patch({ bladeMold: v })}
          type="number"
          num
          placeholder="0.00"
        />
        <div className="sm:col-span-2">
          <label className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Delivery / Trucking (Overhead ÷ MOQ {batch})
          </label>
          <select
            aria-label="Delivery trucking destination"
            className="input !py-1.5 text-xs"
            value={othersSpec.overheadRoute ?? ''}
            onChange={(e) => pickRoute(e.target.value)}
          >
            <option value="">— Select destination (all rates +1,000) —</option>
            {TRUCKING_RATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} — {money(t.rate)} ({money(t.rate / batch)}/pc)
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:col-span-1">
          <SpecField
            label={activeRoute && !String(othersSpec.overhead ?? '').trim() ? 'Overhead (auto)' : 'Overhead'}
            value={String(othersSpec.overhead ?? '').trim() !== '' ? othersSpec.overhead : (overheadResolved || '')}
            onChange={(v) => patch({ overhead: v })}
            type="number"
            num
            placeholder="0.00"
          />
          <SpecField
            label="Frequency"
            value={othersSpec.overheadFreq}
            onChange={(v) => patch({ overheadFreq: v })}
            placeholder="Freq."
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Safety Factor %
          </label>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            className="input input-num !py-1.5"
            value={othersSpec.safetyFactorPct ?? 12}
            onChange={(e) => patch({ safetyFactorPct: e.target.value, safetyFactorManual: '' })}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Safety Factor Amount <span className="font-normal normal-case text-slate-400">(auto: {money(safetyFactor)})</span>
          </label>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            className="input input-num !py-1.5"
            placeholder={`Auto (${safetyFactor.toFixed(2)})`}
            value={othersSpec.safetyFactorManual ?? ''}
            onChange={(e) => patch({ safetyFactorManual: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Others %
          </label>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            className="input input-num !py-1.5"
            value={othersSpec.othersPct ?? 7}
            onChange={(e) => patch({ othersPct: e.target.value, othersCost: '' })}
          />
        </div>
        <div>
          <label className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Others Amt <span className="font-normal normal-case text-slate-400">(auto: {money(othersResolved ?? 0)})</span>
          </label>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            className="input input-num !py-1.5"
            placeholder={`Auto (${(othersResolved ?? 0).toFixed(2)})`}
            value={othersSpec.othersCost ?? ''}
            onChange={(e) => patch({ othersCost: e.target.value })}
          />
        </div>
      </div>
    </section>
  );
}

/**
 * Quotation, Target Price, Signatories & Suggested Margin card.
 */
export function FormMetaCard({ draft, r, onPatch }) {
  return (
    <section className="card" aria-label="Quotation and approvals">
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
          <ShieldCheck size={16} className="text-amber-600" aria-hidden /> Quotation, Tooling &amp; Approvals
        </h2>
        {r.remainingMarginIfHitTP !== null && (
          <span className={`text-xs font-bold tabular-nums ${r.remainingMarginIfHitTP < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
            Margin if Hit TP: {fmtPercent(r.remainingMarginIfHitTP)}
          </span>
        )}
      </header>
      <div className="grid gap-3 p-4 sm:grid-cols-4">
        <SpecField
          label="Costing Category"
          value={draft.costingCategory}
          onChange={(v) => onPatch({ costingCategory: v })}
          placeholder="NEW ITEM"
        />
        <SpecField
          label="Target Price"
          value={draft.targetPrice}
          onChange={(v) => onPatch({ targetPrice: v })}
          type="number"
          num
          placeholder="0.00"
        />
        <SpecField
          label="Quoted Price (optional)"
          value={draft.quotedPrice}
          onChange={(v) => onPatch({ quotedPrice: v })}
          type="number"
          num
          placeholder="Auto from summary"
        />
        <SpecField
          label="Quotation No."
          value={draft.quotationNo}
          onChange={(v) => onPatch({ quotationNo: v })}
          placeholder="QTN-..."
        />
        <SpecField
          label="Tooling Cost (blank = from blade calculator)"
          value={draft.toolingCost}
          onChange={(v) => onPatch({ toolingCost: v })}
          num
          placeholder={r.toolingAuto > 0 ? `Auto: ${r.toolingAuto.toFixed(2)}` : 'e.g. 3223.62'}
        />
        <div className="sm:col-span-2">
          <SpecField
            label="Suggested Margin Note"
            value={draft.suggestedMarginNote}
            onChange={(v) => onPatch({ suggestedMarginNote: v })}
            placeholder="e.g. 27% NPD from existing customer"
          />
        </div>
        <SpecField
          label="Suggested Margin %"
          value={draft.suggestedMarginValue}
          onChange={(v) => onPatch({ suggestedMarginValue: v })}
          placeholder="e.g. 27"
        />
        <SpecField
          label="Prepared by"
          value={draft.preparedBy}
          onChange={(v) => onPatch({ preparedBy: v })}
        />
        <SpecField
          label="Reviewed by"
          value={draft.reviewedBy}
          onChange={(v) => onPatch({ reviewedBy: v })}
        />
        <SpecField
          label="Approved by"
          value={draft.approvedBy}
          onChange={(v) => onPatch({ approvedBy: v })}
        />
        <SpecField
          label="Form Code"
          value={draft.formCode}
          onChange={(v) => onPatch({ formCode: v })}
          placeholder="EFO01-01A"
        />
        <SpecField
          label="Date Revised"
          type="date"
          value={draft.dateRevised && /^\d{4}-\d{2}-\d{2}$/.test(draft.dateRevised) ? draft.dateRevised : ''}
          onChange={(v) => onPatch({ dateRevised: v })}
        />
        <SpecField
          label="Date Effective"
          type="date"
          value={draft.dateEffective && /^\d{4}-\d{2}-\d{2}$/.test(draft.dateEffective) ? draft.dateEffective : ''}
          onChange={(v) => onPatch({ dateEffective: v })}
        />
        <SpecField
          label="Retention Period"
          value={draft.retentionPeriod}
          onChange={(v) => onPatch({ retentionPeriod: v })}
          placeholder="3 years"
        />
      </div>
    </section>
  );
}


const MM_PER_IN = 25.4;
const round1 = (n) => Math.round(n * 10) / 10;

/**
 * RSC box calculator (Excel "RSC CAL"): inside box size -> board size.
 * "Use" copies the board size, number of outs and box size into Material for Carton.
 */
export function RscBoardCard({ box, specs, onBox, onApply }) {
  const { formulas } = useApp();
  const [unit, setUnit] = useState('mm');
  const toShown = (mm) => (unit === 'in' && mm !== '' ? String(Math.round((Number(mm) / MM_PER_IN) * 1000) / 1000) : mm);
  const fromShown = (v) => (unit === 'in' && v !== '' && !String(v).startsWith('=') ? String(Math.round(Number(v) * MM_PER_IN * 100) / 100) : v);
  const setDim = (k, v) => onBox({ ...box, [k]: fromShown(v) });

  const board = computeRscBoard(box, formulas);
  const ready = board.sheetW > 0;
  const outsNow = Number(specs?.carton?.outs) || 1;

  return (
    <section className="card" aria-label="Box size to board size">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
          <Ruler size={16} className="text-amber-600" aria-hidden /> RSC Box &rarr; Board Size
        </h2>
        <div className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5" role="group" aria-label="Units">
          {['mm', 'in'].map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={unit === u}
              onClick={() => setUnit(u)}
              className={`rounded px-2.5 py-1 text-xs font-bold ${unit === u ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'}`}
            >
              {u}
            </button>
          ))}
        </div>
      </header>
      <div className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <SpecField label={`Inside length (${unit})`} value={toShown(box.L)} onChange={(v) => setDim('L', v)} num placeholder="535" />
          <SpecField label={`Inside width (${unit})`} value={toShown(box.W)} onChange={(v) => setDim('W', v)} num placeholder="440" />
          <SpecField label={`Inside height (${unit})`} value={toShown(box.H)} onChange={(v) => setDim('H', v)} num placeholder="230" />
        </div>
        {ready ? (
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-1.5 text-left">Outs</th>
                  <th className="px-3 py-1.5 text-right">Board width (mm)</th>
                  <th className="px-3 py-1.5 text-right">Board length (mm)</th>
                  <th className="px-3 py-1.5" />
                </tr>
              </thead>
              <tbody>
                {[{ outs: 1, width: board.sheetW }, ...board.multi].map((row) => (
                  <tr key={row.outs} className={`border-t border-slate-200 ${outsNow === row.outs && Number(specs?.carton?.matlSizeW) === round1(row.width) ? 'bg-emerald-50' : ''}`}>
                    <td className="px-3 py-1.5 font-semibold">{row.outs} out{row.outs > 1 ? 's' : ''}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{round1(row.width).toLocaleString('en-US')}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{round1(board.sheetL).toLocaleString('en-US')}</td>
                    <td className="px-3 py-1.5 text-right">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => onApply({ W: round1(row.width), L: round1(board.sheetL), outs: row.outs })}
                      >
                        Use in Carton
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Enter the inside length, width and height to get the board size.</p>
        )}
        <p className="text-[11px] text-slate-500">
          Same as your "RSC CAL" sheet. Change the formulas on the <b>Formulas</b> screen. "Use in Carton" fills Matl Size W&times;L, # of Outs and Prod. Dim.
        </p>
      </div>
    </section>
  );
}

/** Die-cut blade tooling (Excel G43:G48): total blade mm -> inches -> x rate. */
export function ToolingCard({ rows, r, onChange, onAdd, onRemove }) {
  const { money, formulas } = useApp();
  return (
    <section className="card" aria-label="Tooling cost calculator">
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
          <Scissors size={16} className="text-amber-600" aria-hidden /> Tooling (die-cut blade)
        </h2>
        <span className="text-sm font-bold tabular-nums">{money(r.toolingAuto)}</span>
      </header>
      <div className="space-y-2 px-4 py-3">
        <div className="hidden grid-cols-[minmax(0,1fr)_7rem_6rem_7rem_2.5rem] gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 md:grid">
          <div>Side</div><div className="text-right">Size (mm)</div><div className="text-right">Qty</div><div className="text-right">Total (mm)</div><div />
        </div>
        {rows.map((row) => (
          <div key={row.id} className="grid grid-cols-[1fr_5.5rem_4.5rem_auto] items-center gap-2 md:grid-cols-[minmax(0,1fr)_7rem_6rem_7rem_2.5rem]">
            <input aria-label="Blade side" className="input" placeholder="vertical / horizontal" value={row.label} onChange={(e) => onChange(row.id, { label: e.target.value })} />
            <NumberField aria-label="Blade size mm" className="input input-num" placeholder="382" value={row.size} onChange={(v) => onChange(row.id, { size: v })} />
            <NumberField aria-label="Blade qty" className="input input-num" placeholder="4" value={row.qty} onChange={(v) => onChange(row.id, { qty: v })} />
            <div className="hidden text-right text-sm tabular-nums md:block">{(Number(row.size) * Number(row.qty) || 0).toLocaleString('en-US')}</div>
            <button type="button" tabIndex={-1} aria-label="Delete blade row" onClick={() => onRemove(row.id)} className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-700">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => onAdd(newToolingRow())} className="btn btn-outline btn-sm">
          <Plus size={14} /> Add blade row
        </button>
        <p className="text-xs text-slate-600">
          Total <b className="tabular-nums">{r.toolingTotalMm.toLocaleString('en-US')} mm</b>
          {' '}= <b className="tabular-nums">{(r.toolingTotalMm / formulas.constants.mmPerInch).toFixed(2)} in</b>
          {' '}&times; {formulas.constants.toolingRate}/in = <b className="tabular-nums">{money(r.toolingAuto)}</b>.
          Used as the Tooling Cost on the form unless you type one manually.
        </p>
      </div>
    </section>
  );
}