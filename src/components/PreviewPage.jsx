import { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, ChevronDown, FileDown, FilePlus2, FileSpreadsheet, FileText, Plus, Printer, Receipt, Redo2, Ruler, Save, Scissors, Sigma, SlidersHorizontal, Undo2 } from 'lucide-react';
import { computeCosting, lineTotal, toNum } from '../lib/calc.js';
import { fmtDate, fmtNumber2, fmtPercent, fmtQty } from '../lib/format.js';
import { isBlankRow, newConsumableRow, newLaborRow } from '../lib/factories.js';
import { downloadCsv } from '../lib/csv.js';
import { isNativeApp } from '../lib/saveFile.js';
import { useMediaQuery } from '../lib/useMediaQuery.js';
import { useApp } from '../context/AppContext.jsx';
import NumberField from './NumberField.jsx';
import NpdFormSheet from './NpdFormSheet.jsx';
import MobileCostingWorkspace from './MobileCostingWorkspace.jsx';
import BlankDateInput from './BlankDateInput.jsx';
import { ClientAutocomplete, ComboInput } from './ClientAutocomplete.jsx';
import { RscBoardCard, ToolingCard } from './BreakdownSpecs.jsx';
import SummaryPanel from './SummaryPanel.jsx';
import { defaultNpdForm } from '../lib/factories.js';
import { TRUCKING_RATES } from '../data/seed.js';
import logoUrl from '../assets/logo.png';

const Toggle = ({ checked, onChange, label, hint }) => (
  <label className="flex cursor-pointer items-start gap-2">
    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-slate-900" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="text-xs font-semibold leading-tight sm:text-sm">
      {label}
      {hint && <span className="block text-[11px] font-normal text-slate-600">{hint}</span>}
    </span>
  </label>
);

const SumRow = ({ label, total, unit, bold, line, neg }) => (
  <tr className={`${bold ? 'font-bold' : ''} ${line ? 'border-t border-slate-400' : ''}`}>
    <td className="py-1 pr-4">{label}</td>
    <td className={`py-1 pr-4 text-right tabular-nums ${neg ? 'text-red-700' : ''}`}>{total}</td>
    <td className={`py-1 text-right tabular-nums ${neg ? 'text-red-700' : ''}`}>{unit}</td>
  </tr>
);

const toFixed2Str = (n) => (n ? Number(n).toFixed(2) : '');

const PesoCell = ({ value, symbol, showDash = false, bold = false }) => {
  const n = toNum(value);
  const empty = value === '' || value === null || value === undefined || n === 0;
  return (
    <div className={`flex items-center justify-between gap-1 tabular-nums ${bold ? 'font-bold' : ''}`}>
      <span>{symbol}</span>
      <span>{empty ? (showDash ? '-' : '') : fmtNumber2(n)}</span>
    </div>
  );
};

/** Peso cell you can type into. Numbers or "=formula" (e.g. =105/300). */
const EditablePeso = ({ value, onChange, symbol, bold = false, placeholder = '' }) => {
  const n = toNum(value);
  const empty = value === '' || value === null || value === undefined || n === 0;
  return (
    <div className={`flex min-w-0 items-center justify-between gap-1 tabular-nums ${bold ? 'font-bold' : ''}`}>
      <span className="shrink-0">{symbol}</span>
      <span className="hidden truncate print:inline">{empty ? (placeholder === '-' ? '-' : '') : fmtNumber2(n)}</span>
      <NumberField
        className={`sheet-input text-right tabular-nums print:hidden ${bold ? 'font-bold' : ''}`}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
      />
    </div>
  );
};

const InlineInput = ({ value, onChange, className = '', placeholder = '', type = 'text', ariaLabel }) => (
  <>
    <span className={`hidden break-words print:block ${className}`}>{value ?? ''}</span>
    <input
      type={type}
      aria-label={ariaLabel}
      className={`sheet-input print:hidden ${className}`}
      placeholder={placeholder}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
    />
  </>
);

const AUTO_TRIGGER_FIELDS = new Set(['matlSizeW', 'matlSizeL', 'rollWidthIn', 'buyingPrice', 'outs']);

function BreakdownFormSheet({ costing, r, settings, symbol, onChange }) {
  const { descriptions = [], onAddDescription } = useApp();
  const descriptionOptions = descriptions.map((d) => d.text).filter(Boolean);
  const types = costing.materialTypes ?? { foam: false, carton: true, others: false };
  const specs = costing.materialSpecs ?? { foam: {}, carton: {}, others: {} };
  const os = costing.othersSpec ?? {};
  const opts = costing.printOptions ?? { scale: 100, showSuggestedMargin: true, showDocControl: true, showSignatories: true };

  const patch = (p) => onChange((c) => ({ ...c, ...p }));
  const patchSpec = (kind, field, val) =>
    onChange((c) => {
      const nextKind = { ...(c.materialSpecs?.[kind] ?? {}), [field]: val };
      if (AUTO_TRIGGER_FIELDS.has(field)) nextKind.matlPrice = '';
      return {
        ...c,
        materialSpecs: {
          ...c.materialSpecs,
          [kind]: nextKind,
        },
      };
    });
  const patchOthers = (p) => onChange((c) => ({ ...c, othersSpec: { ...(c.othersSpec ?? {}), ...p } }));
  const applyClient = (cli) =>
    onChange((c) => ({
      ...c,
      client: cli.companyName || c.client,
      location: cli.location || c.location,
      npd: {
        ...defaultNpdForm(),
        ...(c.npd ?? {}),
        contactPerson: cli.contactPerson || c.npd?.contactPerson || '',
        email: cli.email || c.npd?.email || '',
        businessType: cli.businessType || c.npd?.businessType || '',
        taxStatus: cli.taxStatus || c.npd?.taxStatus || '',
      },
    }));

  const laborRows = costing.labor ?? [];
  const consumableRows = costing.consumables ?? [];
  const extraMaterials = (costing.materials ?? []).filter((x) => !isBlankRow(x));
  const extraOverhead = (costing.overhead ?? []).filter((x) => !isBlankRow(x));

  const minRows = Math.max(5, laborRows.length, consumableRows.length, 4 + extraOverhead.length);

  const updateMaterialById = (id, p) => {
    onChange((c) => ({
      ...c,
      materials: (c.materials ?? []).map((m) => (m.id === id ? { ...m, ...p } : m)),
    }));
  };

  const updateOverheadById = (id, p) => {
    onChange((c) => ({
      ...c,
      overhead: (c.overhead ?? []).map((o) => (o.id === id ? { ...o, ...p } : o)),
    }));
  };

  const updateLaborAt = (idx, field, val) => {
    onChange((c) => {
      const next = [...(c.labor ?? [])];
      while (next.length <= idx) next.push({ ...newLaborRow(), qty: 1, unit: 'pcs' });
      const row = { ...next[idx] };
      if (field === 'charge') {
        row.qty = 1;
        row.unit = row.unit || 'pcs';
        row.unitCost = val;
      } else {
        row[field] = val;
      }
      next[idx] = row;
      return { ...c, labor: next };
    });
  };

  const updateConsumableAt = (idx, field, val) => {
    onChange((c) => {
      const next = [...(c.consumables ?? [])];
      while (next.length <= idx) next.push(newConsumableRow());
      next[idx] = { ...next[idx], [field]: val };
      return { ...c, consumables: next };
    });
  };

  // Remarks = "TOOLING COST: x · notes". Tooling comes from the manual value, or the blade calculator.
  const manualTooling = String(costing.toolingCost ?? '').trim() !== '';
  const toolingShown = manualTooling
    ? String(costing.toolingCost)
    : r.toolingAuto > 0
      ? fmtNumber2(r.toolingAuto)
      : '';
  const remarksValue = toolingShown
    ? costing.notes
      ? `TOOLING COST: ${toolingShown} · ${costing.notes}`
      : `TOOLING COST: ${toolingShown}`
    : (costing.notes ?? '');

  const handleRemarksChange = (val) => {
    const m = val.match(/^TOOLING COST:\s*([^·]+?)(?:\s*·\s*(.*))?$/i);
    if (m) {
      const typed = m[1].trim();
      const sameAsAuto = !manualTooling && toNum(typed.replace(/,/g, '')) === r.toolingAuto;
      patch({ toolingCost: sameAsAuto ? '' : typed, notes: (m[2] ?? '').trim() });
    } else {
      patch({ toolingCost: '', notes: val });
    }
  };

  const cell = 'border border-slate-900 px-1.5 py-0.5 text-[10.5px] leading-tight';
  const hdr = `${cell} bg-sky-100/90 text-center font-bold uppercase tracking-tight`;

  const scale = Number(opts.scale) || 100;
  const scaleStyle = scale !== 100 ? { zoom: `${scale}%` } : undefined;

  const matlValue = (kind, auto) => {
    const m = specs[kind]?.matlPrice;
    return m !== '' && m !== undefined ? m : toFixed2Str(auto);
  };

  return (
    <div className="paper-scroll -mx-3 px-3 sm:mx-0 sm:px-0 print:mx-0 print:px-0">
      <article
        style={scaleStyle}
        className="print-sheet min-w-[780px] rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm sm:min-w-0 sm:p-7 print:min-w-0 print:rounded-none print:border-0 print:p-0 print:shadow-none"
        data-testid="print-sheet"
      >
        {/* Top Banner */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <img src={logoUrl} alt={settings.companyName} className="h-9 w-auto object-contain" />

          <div className="min-w-[14rem] flex-1 text-center">
            <InlineInput
              ariaLabel="Form title"
              value={costing.formTitle ?? 'COSTING BREAKDOWN FORM'}
              onChange={(v) => patch({ formTitle: v })}
              className="text-center text-sm font-black uppercase tracking-wide text-slate-900"
            />
          </div>

          <div className="flex items-center gap-3">
            {[
              { key: 'foam', label: 'Foam' },
              { key: 'carton', label: 'Carton' },
              { key: 'others', label: 'OTHERS' },
            ].map((t) => (
              <label key={t.key} className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold select-none">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={!!types[t.key]}
                  onChange={(e) => patch({ materialTypes: { ...types, [t.key]: e.target.checked } })}
                />
                <span className="inline-flex h-3.5 w-3.5 items-center justify-center border border-slate-900 text-[10px] font-bold leading-none hover:bg-amber-100">
                  {types[t.key] ? '✓' : ''}
                </span>
                <span>{t.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Header Metadata Grid */}
        <table className="mb-1.5 w-full table-fixed border-collapse">
          <tbody>
            <tr>
              <td className={`${cell} w-[13%] font-bold`}>RFQ #</td>
              <td className={`${cell} w-[27%]`}>
                <InlineInput ariaLabel="RFQ number" value={costing.rfqNo ?? ''} onChange={(v) => patch({ rfqNo: v })} placeholder="—" />
              </td>
              <td className="w-[30%] border-0" />
              <td className={`${cell} w-[10%] text-center font-bold`}>DATE</td>
              <td className={`${cell} w-[20%] text-center font-medium`}>
                <BlankDateInput
                  ariaLabel="Form date"
                  format="long"
                  className="text-center font-medium"
                  value={costing.date ?? ''}
                  onChange={(v) => patch({ date: v })}
                />
              </td>
            </tr>
          </tbody>
        </table>

        <table className="mb-1.5 w-full table-fixed border-collapse">
          <tbody>
            <tr>
              <td className={`${cell} w-[13%] font-bold`}>CUSTOMER NAME</td>
              <td className={`${cell} w-[27%]`}>
                <ClientAutocomplete
                  ariaLabel="Customer name"
                  className="sheet-input text-center font-semibold"
                  value={costing.client ?? ''}
                  onChange={(v) => patch({ client: v })}
                  onPick={applyClient}
                />
              </td>
              <td className={`${cell} w-[12%] text-center font-bold`}>LOCATION</td>
              <td className={`${cell} w-[23%]`}>
                <InlineInput ariaLabel="Location" className="text-center" value={costing.location ?? ''} onChange={(v) => patch({ location: v })} />
              </td>
              <td className={`${cell} w-[12%] font-semibold`}>Project Name</td>
              <td className={`${cell} w-[13%]`}>
                <InlineInput ariaLabel="Project name" value={costing.projectName ?? ''} onChange={(v) => patch({ projectName: v })} />
              </td>
            </tr>
            <tr>
              <td className={`${cell} font-bold`}>ITEM DESCRIPTION</td>
              <td className={`${cell}`}>
                <ComboInput
                  ariaLabel="Item description"
                  heading="Saved Item Descriptions"
                  addLabel="Add item description"
                  options={descriptionOptions}
                  onAdd={onAddDescription}
                  className="sheet-input text-center font-semibold"
                  value={costing.title ?? ''}
                  onChange={(v) => patch({ title: v })}
                />
              </td>
              <td className={`${cell} text-center font-bold`}>PART NUMBER</td>
              <td className={`${cell}`}>
                <InlineInput ariaLabel="Part number" className="text-center" value={costing.partNumber ?? ''} onChange={(v) => patch({ partNumber: v })} />
              </td>
              <td className={`${cell} font-bold`}>MOQ</td>
              <td className={`${cell}`}>
                <span className="hidden text-right tabular-nums print:block">
                  {toNum(costing.batchSize) > 0 ? fmtQty(toNum(costing.batchSize)) : ''}
                </span>
                <NumberField
                  aria-label="MOQ"
                  className="sheet-input text-right tabular-nums print:hidden"
                  value={costing.batchSize ?? ''}
                  onChange={(v) => patch({ batchSize: v })}
                />
              </td>
            </tr>
          </tbody>
        </table>

        {/* 3-Column Material Specs */}
        {opts.showMaterialSpecs !== false && (
          <table className="mb-1.5 w-full table-fixed border-collapse">
            <colgroup>
              <col className="w-[14%]" /><col className="w-[19%]" />
              <col className="w-[14%]" /><col className="w-[9.5%]" /><col className="w-[9.5%]" />
              <col className="w-[14%]" /><col className="w-[20%]" />
            </colgroup>
            <thead>
              <tr>
                <th colSpan={2} className={hdr}>MATERIAL FOR FOAM</th>
                <th colSpan={3} className={hdr}>MATERIAL FOR CARTON</th>
                <th colSpan={2} className={hdr}>MATERIAL FOR OTHERS</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className={cell}>1. FOAM TYPE</td>
                <td className={cell}><InlineInput value={specs.foam?.type} onChange={(v) => patchSpec('foam', 'type', v)} /></td>
                <td className={cell}>1. FLUTE TYPE</td>
                <td colSpan={2} className={cell}><InlineInput value={specs.carton?.fluteType} onChange={(v) => patchSpec('carton', 'fluteType', v)} /></td>
                <td className={cell}>1. Material Type</td>
                <td className={cell}><InlineInput value={specs.others?.type} onChange={(v) => patchSpec('others', 'type', v)} /></td>
              </tr>
              <tr>
                <td className={cell}>2. DENSITY:</td>
                <td className={cell}><InlineInput value={specs.foam?.density} onChange={(v) => patchSpec('foam', 'density', v)} /></td>
                <td className={cell}>2. PAPER COMB.</td>
                <td colSpan={2} className={cell}><InlineInput value={specs.carton?.paperComb} onChange={(v) => patchSpec('carton', 'paperComb', v)} /></td>
                <td className={cell}>2. Total Volume</td>
                <td className={cell}><InlineInput value={specs.others?.totalVolume} onChange={(v) => patchSpec('others', 'totalVolume', v)} /></td>
              </tr>
              <tr>
                <td className={cell}>3. MATL SIZE:</td>
                <td className={cell}><InlineInput value={specs.foam?.matlSize} onChange={(v) => patchSpec('foam', 'matlSize', v)} /></td>
                <td className={cell}>3. MATL SIZE:</td>
                <td className={`${cell} bg-stone-200/80`}><InlineInput className="text-right tabular-nums" value={specs.carton?.matlSizeW} onChange={(v) => patchSpec('carton', 'matlSizeW', v)} /></td>
                <td className={`${cell} bg-stone-200/80`}><InlineInput className="text-right tabular-nums" value={specs.carton?.matlSizeL} onChange={(v) => patchSpec('carton', 'matlSizeL', v)} /></td>
                <td className={cell}>3. Material Size</td>
                <td className={cell}><InlineInput value={specs.others?.matlSize} onChange={(v) => patchSpec('others', 'matlSize', v)} /></td>
              </tr>
              <tr>
                <td className={cell}>4. BUYING PRICE:</td>
                <td className={cell}><EditablePeso value={specs.foam?.buyingPrice} onChange={(v) => patchSpec('foam', 'buyingPrice', v)} symbol={symbol} /></td>
                <td className={cell}>4. BUYING PRICE:</td>
                <td colSpan={2} className={cell}><EditablePeso value={specs.carton?.buyingPrice} onChange={(v) => patchSpec('carton', 'buyingPrice', v)} symbol={symbol} /></td>
                <td className={cell}>4. Buying Price</td>
                <td className={cell}><EditablePeso value={specs.others?.buyingPrice} onChange={(v) => patchSpec('others', 'buyingPrice', v)} symbol={symbol} /></td>
              </tr>
              <tr>
                <td className={cell}>5. SUPPLIER:</td>
                <td className={cell}><InlineInput value={specs.foam?.supplier} onChange={(v) => patchSpec('foam', 'supplier', v)} /></td>
                <td className={cell}>5. SUPPLIER:</td>
                <td colSpan={2} className={cell}><InlineInput value={specs.carton?.supplier} onChange={(v) => patchSpec('carton', 'supplier', v)} /></td>
                <td className={cell}>5. Supplier name</td>
                <td className={cell}><InlineInput value={specs.others?.supplier} onChange={(v) => patchSpec('others', 'supplier', v)} /></td>
              </tr>
              <tr>
                <td className={cell}>6. # OF OUTS</td>
                <td className={cell}><InlineInput className="tabular-nums" value={specs.foam?.outs} onChange={(v) => patchSpec('foam', 'outs', v)} /></td>
                <td className={cell}>6. # OF OUTS</td>
                <td colSpan={2} className={cell}><InlineInput className="tabular-nums" value={specs.carton?.outs} onChange={(v) => patchSpec('carton', 'outs', v)} /></td>
                <td className={cell}>6. # OF OUTS</td>
                <td className={cell}><InlineInput className="tabular-nums" value={specs.others?.outs} onChange={(v) => patchSpec('others', 'outs', v)} /></td>
              </tr>
              <tr>
                <td className={cell}>7. PROD. DIM.:</td>
                <td className={cell}><InlineInput value={specs.foam?.prodDim} onChange={(v) => patchSpec('foam', 'prodDim', v)} /></td>
                <td className={cell}>7. PROD. DIM.:</td>
                <td colSpan={2} className={cell}><InlineInput value={specs.carton?.prodDim} onChange={(v) => patchSpec('carton', 'prodDim', v)} /></td>
                <td className={cell}>7. PROD. DIM.:</td>
                <td className={cell}><InlineInput value={specs.others?.prodDim} onChange={(v) => patchSpec('others', 'prodDim', v)} /></td>
              </tr>
              <tr>
                <td className={`${cell} font-bold`}>8. MATL PRICE:</td>
                <td className={cell}>
                  <EditablePeso value={matlValue('foam', r.foamMatlPrice)} onChange={(v) => patchSpec('foam', 'matlPrice', v)} symbol={symbol} bold placeholder="-" />
                </td>
                <td className={`${cell} font-bold`}>8. MATL PRICE:</td>
                <td colSpan={2} className={cell}>
                  <EditablePeso value={matlValue('carton', r.cartonMatlPrice)} onChange={(v) => patchSpec('carton', 'matlPrice', v)} symbol={symbol} bold placeholder="-" />
                </td>
                <td className={`${cell} font-bold`}>8. MATL PRICE:</td>
                <td className={cell}>
                  <EditablePeso value={matlValue('others', r.othersMatlPrice)} onChange={(v) => patchSpec('others', 'matlPrice', v)} symbol={symbol} bold placeholder="-" />
                </td>
              </tr>
            </tbody>
          </table>
        )}

        {/* Additional Materials/Supplies table if used */}
        {opts.showExtraMaterials !== false && extraMaterials.length > 0 && (
          <table className="mb-1.5 w-full table-fixed border-collapse">
            <colgroup>
              <col className="w-[46%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
              <col className="w-[16%]" />
              <col className="w-[18%]" />
            </colgroup>
            <thead>
              <tr>
                <th className={`${hdr} text-left`}>ADDITIONAL MATERIALS / SUPPLIES</th>
                <th className={hdr}>QTY</th>
                <th className={hdr}>UNIT</th>
                <th className={hdr}>UNIT COST</th>
                <th className={hdr}>SUBTOTAL</th>
              </tr>
            </thead>
            <tbody>
              {extraMaterials.map((m) => (
                <tr key={m.id}>
                  <td className={cell}>
                    <InlineInput value={m.name} onChange={(v) => updateMaterialById(m.id, { name: v })} />
                  </td>
                  <td className={cell}>
                    <NumberField className="sheet-input text-right tabular-nums" value={m.qty} onChange={(v) => updateMaterialById(m.id, { qty: v })} />
                  </td>
                  <td className={cell}>
                    <InlineInput className="text-center" value={m.unit} onChange={(v) => updateMaterialById(m.id, { unit: v })} />
                  </td>
                  <td className={cell}>
                    <EditablePeso value={m.unitCost} onChange={(v) => updateMaterialById(m.id, { unitCost: v })} symbol={symbol} />
                  </td>
                  <td className={cell}><PesoCell value={lineTotal(m.qty, m.unitCost)} symbol={symbol} bold /></td>
                </tr>
              ))}
              <tr>
                <td colSpan={4} className={`${cell} text-right font-bold`}>ADDITIONAL MATERIALS TOTAL</td>
                <td className={cell}><PesoCell value={r.lineMaterials} symbol={symbol} showDash bold /></td>
              </tr>
            </tbody>
          </table>
        )}

        {/* 3-Column Process / Consumables / Others */}
        {opts.showProcessGrid !== false && (
          <>
            <div className="mb-2 grid w-full grid-cols-[26%_37%_37%] border border-slate-900">
              {/* Process / Labor */}
              <table className="w-full table-fixed border-collapse">
                <thead>
                  <tr>
                    <th className={`${hdr} h-8 w-[56%] border-l-0 border-t-0`}>PROCESS</th>
                    <th className={`${hdr} h-8 w-[44%] border-t-0`}>LABOR CHARGES</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: minRows }).map((_, idx) => {
                    const row = laborRows[idx];
                    const single = row && (String(row.qty ?? '') === '' || Number(row.qty) === 1);
                    const shown = row ? (single ? row.unitCost ?? '' : lineTotal(row.qty, row.unitCost)) : '';
                    return (
                      <tr key={row?.id ?? `l-${idx}`}>
                        <td className={`${cell} h-5 border-l-0`}>
                          <InlineInput value={row?.name ?? ''} onChange={(v) => updateLaborAt(idx, 'name', v)} />
                        </td>
                        <td className={cell}>
                          <EditablePeso value={shown} onChange={(v) => updateLaborAt(idx, 'charge', v)} symbol={symbol} />
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td className={`${cell} border-l-0 font-bold`}>TOTAL COST</td>
                    <td className={cell}>
                      <PesoCell value={r.labor} symbol={symbol} showDash bold />
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Printing & Joint Consumables */}
              <table className="w-full table-fixed border-collapse">
                <thead>
                  <tr>
                    <th className={`${hdr} h-8 w-[44%] border-l-0 border-t-0`}>PRINTING AND JOINT CONSUMABLES</th>
                    <th className={`${hdr} h-8 w-[28%] border-t-0`}>CHARGES</th>
                    <th className={`${hdr} h-8 w-[28%] border-t-0`}>TOTAL AREA</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: minRows }).map((_, idx) => {
                    const row = consumableRows[idx];
                    return (
                      <tr key={row?.id ?? `c-${idx}`}>
                        <td className={`${cell} h-5 border-l-0`}>
                          <InlineInput value={row?.name ?? ''} onChange={(v) => updateConsumableAt(idx, 'name', v)} />
                        </td>
                        <td className={cell}>
                          <EditablePeso value={row?.charge ?? ''} onChange={(v) => updateConsumableAt(idx, 'charge', v)} symbol={symbol} />
                        </td>
                        <td className={cell}>
                          <InlineInput className="text-right tabular-nums" value={row?.totalArea ?? ''} onChange={(v) => updateConsumableAt(idx, 'totalArea', v)} />
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td className={`${cell} border-l-0 font-bold`}>TOTAL COST</td>
                    <td className={cell}>
                      <PesoCell value={r.consumables} symbol={symbol} showDash bold />
                    </td>
                    <td className={cell} />
                  </tr>
                </tbody>
              </table>

              {/* Others */}
              <table className="w-full table-fixed border-collapse">
                <thead>
                  <tr>
                    <th colSpan={2} className={`${hdr} h-8 border-l-0 border-r-0 border-t-0`}>OTHERS</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className={`${cell} h-5 w-[42%] border-l-0`}>Blade / Mold:</td>
                    <td className={`${cell} border-r-0`}>
                      <EditablePeso value={os.bladeMold} onChange={(v) => patchOthers({ bladeMold: v })} symbol={symbol} />
                    </td>
                  </tr>
                  <tr>
                    <td className={`${cell} h-5 border-l-0`}>
                      <div className="flex flex-col gap-0.5">
                        <span>Overhead:</span>
                        <select
                          aria-label="Delivery trucking destination"
                          className="no-print w-full rounded border border-slate-300 bg-amber-50/70 px-1 py-0 text-[9px] font-medium text-slate-800 outline-none focus:border-amber-500"
                          value={os.overheadRoute ?? ''}
                          onChange={(e) => {
                            const id = e.target.value;
                            if (!id) {
                              patchOthers({ overheadRoute: '', overheadRate: '' });
                            } else {
                              const found = TRUCKING_RATES.find((t) => t.id === id);
                              if (found) patchOthers({ overheadRoute: found.id, overheadRate: found.rate, overhead: '' });
                            }
                          }}
                        >
                          <option value="">Trucking (÷ MOQ)…</option>
                          {TRUCKING_RATES.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({symbol}{t.rate.toLocaleString()})
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className={`${cell} border-r-0`}>
                      <div className="flex min-w-0 items-center justify-between gap-1 tabular-nums">
                        <span className="shrink-0">{symbol}</span>
                        <span className="hidden truncate print:inline">
                          {[r.overheadSpecResolved > 0 ? fmtNumber2(r.overheadSpecResolved) : '', os.overheadFreq].filter(Boolean).join(' ')}
                        </span>
                        <NumberField
                          className="sheet-input min-w-0 flex-1 text-right tabular-nums print:hidden"
                          value={String(os.overhead ?? '').trim() !== '' ? os.overhead : toFixed2Str(r.overheadSpecResolved)}
                          onChange={(v) => patchOthers({ overhead: v })}
                        />
                        <input
                          type="text"
                          className="sheet-input min-w-0 flex-1 text-right text-slate-600 print:hidden"
                          placeholder="Freq"
                          value={os.overheadFreq ?? ''}
                          onChange={(e) => patchOthers({ overheadFreq: e.target.value })}
                        />
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className={`${cell} h-5 border-l-0`}>
                      <span className="inline-flex items-center gap-0.5">
                        <span className="hidden print:inline">{os.safetyFactorPct ?? 12}</span>
                        <NumberField
                          aria-label="Safety factor percent"
                          className="sheet-input w-7 text-right tabular-nums print:hidden"
                          value={os.safetyFactorPct ?? 12}
                          onChange={(v) => patchOthers({ safetyFactorPct: v, safetyFactorManual: '' })}
                        />
                        <span>% safety factor :</span>
                      </span>
                    </td>
                    <td className={`${cell} border-r-0`}>
                      <EditablePeso
                        value={String(os.safetyFactorManual ?? '').trim() !== '' ? os.safetyFactorManual : toFixed2Str(r.safetyFactor)}
                        onChange={(v) => patchOthers({ safetyFactorManual: v })}
                        symbol={symbol}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className={`${cell} h-5 border-l-0`}>
                      <span className="inline-flex items-center gap-1">
                        <span>Others:</span>
                        <span className="no-print inline-flex items-center text-[9.5px] text-slate-500">
                          (
                          <NumberField
                            aria-label="Others percent"
                            className="sheet-input w-6 text-right tabular-nums text-slate-700"
                            value={os.othersPct ?? 12}
                            onChange={(v) => patchOthers({ othersPct: v, othersCost: '' })}
                          />
                          %)
                        </span>
                      </span>
                    </td>
                    <td className={`${cell} border-r-0`}>
                      <EditablePeso
                        value={os.othersCost !== '' && os.othersCost !== undefined ? os.othersCost : toFixed2Str(r.othersCostResolved)}
                        onChange={(v) => patchOthers({ othersCost: v })}
                        symbol={symbol}
                      />
                    </td>
                  </tr>
                  {Array.from({ length: Math.max(0, minRows - 4) }).map((_, idx) => {
                    const ohRow = extraOverhead[idx];
                    return (
                      <tr key={ohRow?.id ?? `oh-pad-${idx}`}>
                        <td className={`${cell} h-5 border-l-0`}>
                          {ohRow ? (
                            <InlineInput value={ohRow.name} onChange={(v) => updateOverheadById(ohRow.id, { name: v })} />
                          ) : null}
                        </td>
                        <td className={`${cell} border-r-0`}>
                          {ohRow ? (
                            <EditablePeso value={ohRow.cost} onChange={(v) => updateOverheadById(ohRow.id, { cost: v })} symbol={symbol} />
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td className={`${cell} border-b-0 border-l-0 font-bold`}>TOTAL COST</td>
                    <td className={`${cell} border-b-0 border-r-0`}>
                      <PesoCell value={r.overhead} symbol={symbol} showDash bold />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Quick "+ Add Process / Consumable Row" buttons (screen-only) */}
            <div className="no-print mb-2 flex gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm !py-1 text-[11px]"
                onClick={() => patch({ labor: [...laborRows, { ...newLaborRow(), qty: 1, unit: 'pcs' }] })}
              >
                <Plus size={12} /> Add process row
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm !py-1 text-[11px]"
                onClick={() => patch({ consumables: [...consumableRows, newConsumableRow()] })}
              >
                <Plus size={12} /> Add consumable row
              </button>
            </div>
          </>
        )}

        {/* Bottom Summary Box */}
        <table className="mb-6 w-full table-fixed border-collapse border-2 border-slate-900" data-testid="print-summary">
          <tbody>
            <tr>
              <td className={`${cell} w-[13%] font-bold`}>TOTAL BASED COST</td>
              <td className={`${cell} w-[11%] font-bold`}>
                <PesoCell value={r.totalCost} symbol={symbol} showDash bold />
              </td>
              <td className={`${cell} w-[13%] font-bold`}>TARGET PRICE</td>
              <td className={`${cell} w-[13%]`}>
                <EditablePeso value={costing.targetPrice} onChange={(v) => patch({ targetPrice: v })} symbol={symbol} />
              </td>
              <td className={`${cell} w-[13%] font-bold`}>MARGIN IF HIT TP</td>
              <td className={`${cell} w-[10%] text-center font-bold tabular-nums`}>
                {r.remainingMarginIfHitTP !== null ? fmtPercent(r.remainingMarginIfHitTP) : '—'}
              </td>
              <td className={`${cell} w-[13%] font-bold`}>COSTING CATEGORY</td>
              <td className={`${cell} w-[14%]`}>
                <InlineInput
                  ariaLabel="Costing category"
                  className="font-bold uppercase"
                  value={costing.costingCategory ?? ''}
                  onChange={(v) => patch({ costingCategory: v })}
                />
              </td>
            </tr>
            <tr>
              <td className={`${cell} h-9 font-bold`}>MARGIN</td>
              <td className={`${cell} text-center font-bold tabular-nums`}>
                <div className="flex items-center justify-center">
                  <span className="hidden print:inline">
                    {costing.pricing?.mode === 'margin' ? costing.pricing.value : Number(r.effectiveMargin.toFixed(2))}
                  </span>
                  <NumberField
                    aria-label="Margin percent"
                    className="sheet-input w-12 text-right font-bold tabular-nums print:hidden"
                    value={costing.pricing?.mode === 'margin' ? costing.pricing.value : Number(r.effectiveMargin.toFixed(2))}
                    onChange={(v) => patch({ pricing: { ...costing.pricing, mode: 'margin', value: v } })}
                  />
                  <span>%</span>
                </div>
              </td>
              <td className={`${cell} font-bold`}>REMARKS</td>
              <td colSpan={3} className={`${cell} bg-emerald-100/80`}>
                <InlineInput
                  ariaLabel="Remarks"
                  className="text-center font-bold italic"
                  placeholder="TOOLING COST / Remarks"
                  value={remarksValue}
                  onChange={handleRemarksChange}
                />
              </td>
              <td className={`${cell} font-bold`}>
                <div>QUOTED PRICE</div>
                <EditablePeso
                  value={String(costing.quotedPrice ?? '').trim() !== '' ? costing.quotedPrice : r.netPrice || ''}
                  onChange={(v) => patch({ quotedPrice: v })}
                  symbol={symbol}
                  bold
                />
              </td>
              <td className={`${cell} font-bold`}>
                <div>QUOTATION NO:</div>
                <InlineInput
                  ariaLabel="Quotation number"
                  className="font-normal"
                  value={costing.quotationNo ?? ''}
                  onChange={(v) => patch({ quotationNo: v })}
                />
              </td>
            </tr>
          </tbody>
        </table>

        {/* Signatories */}
        {opts.showSignatories !== false && (
          <div className="grid grid-cols-3 gap-6 px-2 pt-4 text-[10.5px]">
            <div className="flex items-center gap-1 border-t border-slate-900 pt-1">
              <span className="shrink-0 font-semibold">Prepared by:</span>
              <InlineInput ariaLabel="Prepared by" value={costing.preparedBy ?? ''} onChange={(v) => patch({ preparedBy: v })} />
            </div>
            <div className="flex items-center gap-1 border-t border-slate-900 pt-1">
              <span className="shrink-0 font-semibold">Reviewed By:</span>
              <InlineInput ariaLabel="Reviewed by" value={costing.reviewedBy ?? ''} onChange={(v) => patch({ reviewedBy: v })} />
            </div>
            <div className="flex items-center gap-1 border-t border-slate-900 pt-1">
              <span className="shrink-0 font-semibold">Approved by:</span>
              <InlineInput ariaLabel="Approved by" value={costing.approvedBy ?? ''} onChange={(v) => patch({ approvedBy: v })} />
            </div>
          </div>
        )}

        {/* Document Control Footer (directly editable!) */}
        {opts.showDocControl !== false && (
          <div className="mt-3 max-w-xs space-y-0.5 text-[9.5px] leading-snug text-slate-700">
            <div>
              <InlineInput
                ariaLabel="Form code"
                className="w-32 font-bold"
                value={costing.formCode ?? settings.formCode ?? 'EFO01-01A'}
                onChange={(v) => patch({ formCode: v })}
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="shrink-0">Date Revised:</span>
              <BlankDateInput
                ariaLabel="Date revised"
                format="long"
                className="w-28 underline"
                value={costing.dateRevised ?? settings.dateRevised ?? '2013-09-10'}
                onChange={(v) => patch({ dateRevised: v })}
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="shrink-0">Date Effective:</span>
              <BlankDateInput
                ariaLabel="Date effective"
                format="long"
                className="w-28 underline"
                value={costing.dateEffective ?? settings.dateEffective ?? '2013-09-10'}
                onChange={(v) => patch({ dateEffective: v })}
              />
            </div>
            <div className="flex items-center gap-1">
              <span className="shrink-0">Retention Period:</span>
              <InlineInput
                ariaLabel="Retention period"
                className="underline"
                value={costing.retentionPeriod ?? settings.retentionPeriod ?? '3 years'}
                onChange={(v) => patch({ retentionPeriod: v })}
              />
            </div>
          </div>
        )}

        {/* Suggested Margin Boxes */}
        {opts.showSuggestedMargin !== false && (
          <div className="mt-6">
            <div className="mb-2 text-center text-[10.5px] font-semibold text-slate-700">Suggested Margin</div>
            <div className="grid grid-cols-2 gap-8 px-6">
              <div className="border-2 border-amber-400 px-3 py-1.5 text-xs font-medium text-slate-800">
                <InlineInput
                  ariaLabel="Suggested margin note"
                  placeholder="e.g. 27% NPD from existing customer"
                  value={costing.suggestedMarginNote ?? ''}
                  onChange={(v) => patch({ suggestedMarginNote: v })}
                />
              </div>
              <div className="border-2 border-amber-400 px-3 py-1.5 text-xs font-medium tabular-nums text-slate-800">
                <InlineInput
                  ariaLabel="Suggested margin value"
                  placeholder="e.g. 27"
                  value={costing.suggestedMarginValue ?? ''}
                  onChange={(v) => patch({ suggestedMarginValue: v })}
                />
              </div>
            </div>
          </div>
        )}
      </article>
    </div>
  );
}

const fmtDec = (n, max = 6) => (n > 0 ? Number(n.toFixed(max)).toString() : '—');

/**
 * Excel-style non-printing formula scratchpad (columns P & Q right outside the
 * blue print border in the user's workbook). Never prints and never exports to PDF.
 */
function ExcelFormulaSidePanel({ costing, r, symbol, formulas, onRollWidth, onOpenFormulas }) {
  const carton = costing.materialSpecs?.carton ?? {};
  const rollW = carton.rollWidthIn ?? '';
  const effRoll = r.cartonRollIn || 0;
  const sqIn = effRoll > 0 && r.cartonLIn > 0 ? effRoll * r.cartonLIn : 0;
  const buyingPrice = toNum(carton.buyingPrice);
  const sheetPrice = r.cartonSqFt > 0 && buyingPrice > 0 ? r.cartonSqFt * buyingPrice : 0;
  const outs = toNum(carton.outs) > 0 ? toNum(carton.outs) : 1;
  const taxPct = formulas?.constants?.incomeTaxPct ?? 30;

  return (
    <aside
      className="no-print flex flex-col justify-between gap-4 rounded-xl border-2 border-dashed border-blue-400/80 bg-slate-50/90 p-3 text-[11px] text-slate-900 shadow-sm"
      aria-label="Excel Formula Scratchpad (Non-printing)"
    >
      {/* Top Block: P4:Q8 — Carton Roll & Sq.Ft Formula Grid */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-1">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800">
            Formula Panel (Cols P–Q)
          </span>
          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9.5px] font-bold text-blue-800">
            Non-printing
          </span>
        </div>

        <table className="w-full table-fixed border-collapse bg-white text-[11px]">
          <colgroup>
            <col className="w-1/2" />
            <col className="w-1/2" />
          </colgroup>
          <thead>
            <tr className="bg-slate-200/80 text-[10px] font-bold text-slate-600">
              <th className="border border-slate-300 px-1.5 py-0.5 text-center">P</th>
              <th className="border border-slate-300 px-1.5 py-0.5 text-center">Q</th>
            </tr>
          </thead>
          <tbody>
            {/* Row 4: P4 = W/25.4 | Q4 = Roll W (editable tan cell!) */}
            <tr>
              <td className="border border-slate-300 px-1.5 py-1 text-right tabular-nums" title="P4 = W (mm) ÷ 25.4">
                <div className="text-[9px] font-semibold uppercase text-slate-400">W (in)</div>
                <div className="font-semibold">{fmtDec(r.cartonWIn, 6)}</div>
              </td>
              <td
                className="border border-slate-400 bg-[#DDD9C4] px-1.5 py-1 text-right tabular-nums"
                title="Q4: Carton Roll Width in inches (clear for Auto W ÷ 25.4)"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9px] font-bold uppercase text-stone-700">Roll W</span>
                  {String(rollW) !== '' && (
                    <button
                      type="button"
                      onClick={() => onRollWidth('')}
                      title="Clear Q4 to use exact W ÷ 25.4"
                      className="rounded bg-white/80 px-1 text-[9px] font-bold text-stone-700 hover:bg-white"
                    >
                      Auto
                    </button>
                  )}
                </div>
                <NumberField
                  aria-label="Roll width inches (Q4)"
                  className="sheet-input text-right font-bold tabular-nums text-slate-900"
                  placeholder={r.cartonRollIn > 0 ? String(r.cartonRollIn) : 'auto'}
                  value={rollW}
                  onChange={onRollWidth}
                />
              </td>
            </tr>

            {/* Row 6: P6 = L/25.4 */}
            <tr>
              <td className="border border-slate-300 px-1.5 py-1 text-right tabular-nums" title="P6 = L (mm) ÷ 25.4">
                <div className="text-[9px] font-semibold uppercase text-slate-400">L (in)</div>
                <div className="font-semibold">{fmtDec(r.cartonLIn, 6)}</div>
              </td>
              <td className="border border-slate-300 bg-slate-50 px-1.5 py-1 text-right text-[10px] text-slate-400">
                {outs > 1 ? `÷ ${outs} outs` : '1 out'}
              </td>
            </tr>

            {/* Row 7: P7 = L_in * Q4 (sq.in) | Q7 = P7 / 144 (sq.ft) */}
            <tr>
              <td className="border border-slate-300 px-1.5 py-1 text-right tabular-nums" title="P7 = P6 × Q4 (sq.in)">
                <div className="text-[9px] font-semibold uppercase text-slate-400">Sq.In</div>
                <div className="font-semibold">{fmtDec(sqIn, 4)}</div>
              </td>
              <td className="border border-slate-300 px-1.5 py-1 text-right tabular-nums" title="Q7 = P7 ÷ 144 (sq.ft)">
                <div className="text-[9px] font-semibold uppercase text-slate-400">Sq.Ft</div>
                <div className="font-semibold">{fmtDec(r.cartonSqFt, 6)}</div>
              </td>
            </tr>

            {/* Row 8: Q8 = Q7 * Buying Price */}
            <tr>
              <td className="border border-slate-300 bg-slate-50 px-1.5 py-1 text-[10px] font-semibold text-slate-500">
                Sheet Price
              </td>
              <td className="border border-slate-300 bg-amber-50/70 px-1.5 py-1 font-bold tabular-nums" title="Q8 = Q7 × Buying Price">
                <div className="flex items-center justify-between gap-1">
                  <span>{symbol}</span>
                  <span>{sheetPrice > 0 ? fmtNumber2(sheetPrice) : '-'}</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Bottom Block: P20:Q24 — Target Price & 30% Income Tax Margin Check */}
      <div>
        <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
          Target Price Check (P20–Q24)
        </div>
        <table className="w-full table-fixed border-collapse bg-[#A6A6A6]/35 text-[10.5px]">
          <colgroup>
            <col className="w-[56%]" />
            <col className="w-[44%]" />
          </colgroup>
          <tbody>
            <tr>
              <td className="border border-slate-400 px-1.5 py-1 font-bold">TARGET PRICE</td>
              <td className="border border-slate-400 bg-white/70 px-1.5 py-1 text-right font-semibold tabular-nums">
                {r.targetPrice > 0 ? `${symbol} ${fmtNumber2(r.targetPrice)}` : '-'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-400 px-1.5 py-1 font-bold">PROFIT</td>
              <td className="border border-slate-400 bg-white/70 px-1.5 py-1 text-right tabular-nums">
                {r.targetPrice > 0 ? `${symbol} ${fmtNumber2(r.tpProfit)}` : '-'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-400 px-1.5 py-1 font-bold">INCOME TAX ({taxPct}%)</td>
              <td className="border border-slate-400 bg-white/70 px-1.5 py-1 text-right tabular-nums">
                {r.targetPrice > 0 ? `${symbol} ${fmtNumber2(r.tpIncomeTax)}` : '-'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-400 px-1.5 py-1 font-bold">NEW BC</td>
              <td className="border border-slate-400 bg-white/70 px-1.5 py-1 text-right tabular-nums">
                {r.targetPrice > 0 ? `${symbol} ${fmtNumber2(r.tpNewBC)}` : '-'}
              </td>
            </tr>
            <tr>
              <td className="border border-slate-400 px-1.5 py-1 font-bold">REMAINING MARGIN</td>
              <td className="border border-slate-400 bg-amber-100/80 px-1.5 py-1 text-right font-extrabold tabular-nums">
                {r.remainingMarginIfHitTP !== null ? fmtPercent(r.remainingMarginIfHitTP) : '—'}
              </td>
            </tr>
          </tbody>
        </table>

        {onOpenFormulas && (
          <button
            type="button"
            onClick={onOpenFormulas}
            className="btn btn-outline btn-sm mt-2.5 w-full text-[11px]"
          >
            <Sigma size={13} /> Edit Formulas
          </button>
        )}
      </div>
    </aside>
  );
}

export default function PreviewPage({
  costing,
  dirty = false,
  draftAutoSaved = false,
  isSaved = false,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onChange,
  onSave,
  onNew,
  onOpenFormulas,
}) {
  const { settings, money, symbol, formulas } = useApp();
  const isDesktop = useMediaQuery('(min-width: 1024px) and (min-height: 500px)');
  const [mobileTab, setMobileTab] = useState('paper'); // 'npd' | 'costing' | 'paper' | 'export'
  const [hideProfit, setHideProfit] = useState(false);
  const [showItems, setShowItems] = useState(false);
  const [savingPdf, setSavingPdf] = useState(false);
  const [openTool, setOpenTool] = useState(null); // null | 'rsc' | 'tooling' | 'summary'
  const [openMenu, setOpenMenu] = useState(null); // null | 'calc' | 'options' | 'export'
  const menuWrapRef = useRef(null);
  const sheetsRef = useRef(null);

  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) setOpenMenu(null);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);
  const r = useMemo(() => computeCosting(costing, formulas), [costing, formulas]);

  const applyBoard = ({ W, L, outs }) => {
    const b = costing.rscBox ?? {};
    const dims = [b.L, b.W, b.H].filter((x) => x !== '' && x !== undefined).join(' x ');
    onChange?.((d) => ({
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

  const toolingOps = {
    rows: costing.toolingRows ?? [],
    onChange: (id, p) =>
      onChange?.((d) => ({ ...d, toolingRows: (d.toolingRows ?? []).map((x) => (x.id === id ? { ...x, ...p } : x)) })),
    onAdd: (row) => onChange?.((d) => ({ ...d, toolingRows: [...(d.toolingRows ?? []), row] })),
    onRemove: (id) => onChange?.((d) => ({ ...d, toolingRows: (d.toolingRows ?? []).filter((x) => x.id !== id) })),
  };

  const opts = costing.printOptions ?? { scale: 100, showSuggestedMargin: true, showDocControl: true, showSignatories: true };
  const patchOpts = (p) =>
    onChange?.((c) => ({ ...c, printOptions: { ...(c.printOptions ?? opts), ...p } }));
  const patchCarton = (p) =>
    onChange?.((c) => ({
      ...c,
      materialSpecs: {
        ...c.materialSpecs,
        carton: { ...(c.materialSpecs?.carton ?? {}), ...p, matlPrice: '' },
      },
    }));

  const toggleQuote = (v) => {
    setHideProfit(v);
    if (v) setShowItems(false);
  };

  const lines = (rows) => (rows ?? []).filter((x) => !isBlankRow(x));
  const mats = lines(costing.materials);
  const labor = lines(costing.labor);
  const oh = lines(costing.overhead);
  const th = 'pb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600';
  const rollW = costing.materialSpecs?.carton?.rollWidthIn ?? '';
  const hasVisibleSheet = hideProfit || opts.showNpdForm !== false || opts.showCostingForm !== false;

  const handleSavePdf = async () => {
    if (!hasVisibleSheet || savingPdf) return;
    setSavingPdf(true);
    try {
      const suffix = hideProfit
        ? 'quote'
        : opts.showNpdForm !== false && opts.showCostingForm === false
          ? 'npd'
          : opts.showNpdForm === false && opts.showCostingForm !== false
            ? 'costing'
            : 'npd_costing';
      const { downloadPdf } = await import('../lib/pdf.js');
      await downloadPdf(sheetsRef.current, costing, suffix);
    } catch (err) {
      console.error('PDF export failed:', err);
      window.alert(`Could not save PDF: ${err?.message || err}`);
    } finally {
      setSavingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      const { downloadExcel } = await import('../lib/excel.js');
      await downloadExcel(costing, { settings, hideProfit, formulas });
    } catch (err) {
      console.error('Excel export failed:', err);
      window.alert(`Could not save Excel: ${err?.message || err}`);
    }
  };

  const handleExportCsv = async () => {
    try {
      await downloadCsv(costing, { hideProfit, showItems: !hideProfit || showItems, currency: settings.currency, formulas });
    } catch (err) {
      console.error('CSV export failed:', err);
      window.alert(`Could not save CSV: ${err?.message || err}`);
    }
  };

  const handlePrint = () => {
    if (isNativeApp()) {
      handleSavePdf();
    } else {
      window.print();
    }
  };

  const showVisiblePaper = isDesktop || mobileTab === 'paper';

  const sheetsMarkup = (
    <div
      ref={sheetsRef}
      className={showVisiblePaper ? '' : 'fixed left-[-9999px] top-0 w-[820px] pointer-events-none'}
      aria-hidden={!showVisiblePaper || undefined}
    >
      {!hideProfit ? (
        <>
          {opts.showNpdForm !== false && (
            <>
              <div className="no-print mb-2 flex items-center justify-between rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white">
                <span>Form 1 · New Product Development ({costing.npd?.formCode || 'CSFO02-03A'})</span>
                <span className="text-amber-300">Page 1</span>
              </div>
              <NpdFormSheet
                costing={costing}
                settings={settings}
                symbol={symbol}
                scale={Number(opts.scale) || 100}
                hasNextPage={opts.showCostingForm !== false}
                onChange={onChange ?? (() => {})}
              />
            </>
          )}
          {opts.showCostingForm !== false && (
            <>
              <div className="no-print mb-2 flex items-center justify-between rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white">
                <span>Form 2 · Costing Breakdown ({costing.formCode || 'EFO01-01A'})</span>
                <span className="text-amber-300">{opts.showNpdForm !== false ? 'Page 2' : 'Page 1'}</span>
              </div>
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17rem] xl:items-stretch print:block">
                <BreakdownFormSheet
                  costing={costing}
                  r={r}
                  settings={settings}
                  symbol={symbol}
                  onChange={onChange ?? (() => {})}
                />
                <ExcelFormulaSidePanel
                  costing={costing}
                  r={r}
                  symbol={symbol}
                  formulas={formulas}
                  onRollWidth={(v) => patchCarton({ rollWidthIn: v })}
                  onOpenFormulas={onOpenFormulas}
                />
              </div>
            </>
          )}
          {opts.showNpdForm === false && opts.showCostingForm === false && (
            <div className="no-print card p-8 text-center text-sm text-slate-600">
              Select at least one form above (<b>NPD Form</b> or <b>Costing Form</b>) to preview, print, or save as PDF.
            </div>
          )}
        </>
      ) : (
        <article
          className="print-sheet rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-900 shadow-sm sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none"
          data-testid="print-sheet"
        >
          <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-900 pb-4">
            <div>
              <img
                src={logoUrl}
                alt={settings.companyName}
                className="mb-1 h-10 w-auto object-contain"
              />
              <div className="text-xs font-semibold uppercase tracking-widest text-slate-600">
                Quotation
              </div>
            </div>
            <div className="text-right text-xs text-slate-700">
              <div>Date: <b>{fmtDate(costing.date)}</b></div>
              {costing.client && <div>Client: <b>{costing.client}</b></div>}
              {costing.partNumber && <div>Part No.: <b>{costing.partNumber}</b></div>}
              <div>Quantity / MOQ: <b>{fmtQty(r.batch)}</b></div>
            </div>
          </header>

          <h1 className="mt-4 text-xl font-extrabold">{costing.title || 'Untitled costing'}</h1>
          {costing.notes && <p className="mt-1 whitespace-pre-wrap text-slate-700">{costing.notes}</p>}

          {showItems && (
            <div className="mt-5 space-y-5">
              {mats.length > 0 && (
                <table className="w-full">
                  <caption className="mb-1 text-left text-xs font-extrabold uppercase tracking-wide">Materials / Supplies</caption>
                  <thead>
                    <tr className="border-b border-slate-400 text-left">
                      <th className={th}>Item</th><th className={`${th} text-right`}>Qty</th><th className={`${th} pl-3`}>Unit</th>
                      <th className={`${th} text-right`}>Unit cost</th><th className={`${th} text-right`}>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mats.map((m) => (
                      <tr key={m.id} className="border-b border-slate-200">
                        <td className="py-1 pr-2">{m.name}</td>
                        <td className="py-1 text-right tabular-nums">{fmtQty(toNum(m.qty))}</td>
                        <td className="py-1 pl-3">{m.unit}</td>
                        <td className="py-1 text-right tabular-nums">{money(toNum(m.unitCost))}</td>
                        <td className="py-1 text-right font-semibold tabular-nums">{money(lineTotal(m.qty, m.unitCost))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {labor.length > 0 && (
                <table className="w-full">
                  <caption className="mb-1 text-left text-xs font-extrabold uppercase tracking-wide">Labor / Manpower</caption>
                  <thead>
                    <tr className="border-b border-slate-400 text-left">
                      <th className={th}>Role / Task</th><th className={`${th} text-right`}>Qty</th><th className={`${th} pl-3`}>Unit</th>
                      <th className={`${th} text-right`}>Rate</th><th className={`${th} text-right`}>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {labor.map((m) => (
                      <tr key={m.id} className="border-b border-slate-200">
                        <td className="py-1 pr-2">{m.name}</td>
                        <td className="py-1 text-right tabular-nums">{fmtQty(toNum(m.qty))}</td>
                        <td className="py-1 pl-3">{m.unit}</td>
                        <td className="py-1 text-right tabular-nums">{money(toNum(m.unitCost))}</td>
                        <td className="py-1 text-right font-semibold tabular-nums">{money(lineTotal(m.qty, m.unitCost))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {oh.length > 0 && (
                <table className="w-full">
                  <caption className="mb-1 text-left text-xs font-extrabold uppercase tracking-wide">Overhead &amp; Miscellaneous</caption>
                  <thead>
                    <tr className="border-b border-slate-400 text-left"><th className={th}>Expense</th><th className={`${th} text-right`}>Cost</th></tr>
                  </thead>
                  <tbody>
                    {oh.map((m) => (
                      <tr key={m.id} className="border-b border-slate-200">
                        <td className="py-1 pr-2">{m.name}</td>
                        <td className="py-1 text-right font-semibold tabular-nums">{money(toNum(m.cost))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <table className="w-full max-w-md" data-testid="print-summary">
              <thead>
                <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="pb-1 text-left">Summary</th><th className="pb-1 text-right">Total</th><th className="pb-1 text-right">Per unit</th>
                </tr>
              </thead>
              <tbody>
                <SumRow label="Price" total={money(r.listPrice)} unit={money(r.listPricePerUnit)} />
                {r.discountAmount > 0 && (
                  <SumRow
                    label={costing.pricing.discountType === 'percent' ? `Discount (${fmtPercent(costing.pricing.discount)})` : 'Discount'}
                    total={`-${money(r.discountAmount)}`}
                    unit={`-${money(r.discountPerUnit)}`}
                  />
                )}
                <SumRow label="Selling price (excl. VAT)" total={money(r.netPrice)} unit={money(r.netPricePerUnit)} bold line />
                <SumRow label={`VAT ${fmtPercent(r.taxRate)}`} total={money(r.taxAmount)} unit={money(r.taxPerUnit)} />
                <SumRow label="Total amount due" total={money(r.grandTotal)} unit={money(r.grandTotalPerUnit)} bold line />
              </tbody>
            </table>
          </div>

          <footer className="mt-8 border-t border-slate-300 pt-3 text-[11px] text-slate-600">
            All amounts in {symbol} ({settings.currency}). Generated {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}.
            {' '}This quotation is valid for 30 days from the date above.
          </footer>
        </article>
      )}
    </div>
  );

  if (!isDesktop) {
    return (
      <>
        <MobileCostingWorkspace
          costing={costing}
          r={r}
          dirty={dirty}
          draftAutoSaved={draftAutoSaved}
          isSaved={isSaved}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={onUndo}
          onRedo={onRedo}
          tab={mobileTab}
          onTab={setMobileTab}
          paperNode={mobileTab === 'paper' ? sheetsMarkup : null}
          hideProfit={hideProfit}
          setHideProfit={setHideProfit}
          showItems={showItems}
          setShowItems={setShowItems}
          savingPdf={savingPdf}
          hasVisibleSheet={hasVisibleSheet}
          onChange={onChange ?? (() => {})}
          onSave={onSave}
          onNew={onNew}
          onExportPdf={handleSavePdf}
          onExportExcel={handleExportExcel}
          onExportCsv={handleExportCsv}
          onOpenFormulas={onOpenFormulas}
        />
        {mobileTab !== 'paper' && sheetsMarkup}
      </>
    );
  }

  return (
    <div className="mx-auto max-w-[78rem] px-3 pb-10 pt-3 sm:px-6 print:max-w-none print:p-0">
      {/* Sleek Single-Row Desktop Toolbar */}
      <div ref={menuWrapRef} className="no-print mb-3 space-y-2.5">
        <div className="card flex flex-wrap items-center justify-between gap-2.5 px-3 py-2">
          {/* Left: Status + Compact View Switcher */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold tracking-tight text-slate-900">
                {isSaved ? 'Edit costing' : 'New costing'}
              </span>
              {dirty && (
                <span
                  className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                  title={draftAutoSaved ? 'Your edits are auto-saved locally as a draft' : 'Unsaved changes'}
                >
                  {draftAutoSaved ? 'Draft saved' : 'Unsaved'}
                </span>
              )}
            </div>

            <div className="h-5 w-px bg-slate-200" />

            <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5">
              {[
                {
                  label: 'Both',
                  active: !hideProfit && opts.showNpdForm !== false && opts.showCostingForm !== false,
                  apply: () => {
                    setHideProfit(false);
                    patchOpts({ showNpdForm: true, showCostingForm: true });
                  },
                },
                {
                  label: 'NPD',
                  active: !hideProfit && opts.showNpdForm !== false && opts.showCostingForm === false,
                  apply: () => {
                    setHideProfit(false);
                    patchOpts({ showNpdForm: true, showCostingForm: false });
                  },
                },
                {
                  label: 'Costing',
                  active: !hideProfit && opts.showNpdForm === false && opts.showCostingForm !== false,
                  apply: () => {
                    setHideProfit(false);
                    patchOpts({ showNpdForm: false, showCostingForm: true });
                  },
                },
                {
                  label: 'Quote',
                  active: hideProfit,
                  apply: () => toggleQuote(true),
                },
              ].map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={m.apply}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                    m.active ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Calculators ▾ · Options ▾ · Export ▾ · New · Save */}
          <div className="flex flex-wrap items-center gap-1.5">
            {!hideProfit && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'calc' ? null : 'calc')}
                  className={`btn btn-sm ${openTool ? 'btn-accent' : 'btn-outline'}`}
                >
                  <Calculator size={14} /> Calculators <ChevronDown size={13} className={`transition-transform duration-200 ${openMenu === 'calc' ? 'rotate-180' : ''}`} />
                </button>
                {openMenu === 'calc' && (
                  <div className="animate-pop-in absolute right-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    {[
                      { id: 'rsc', label: 'RSC Box → Board Size', icon: Ruler },
                      { id: 'tooling', label: 'Tooling (Die-cut Blade)', icon: Scissors },
                      { id: 'summary', label: 'Pricing & Profit Summary', icon: Receipt },
                    ].map((t) => {
                      const Icon = t.icon;
                      const active = openTool === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setOpenTool(active ? null : t.id);
                            setOpenMenu(null);
                          }}
                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold ${
                            active ? 'bg-amber-100 text-slate-900' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Icon size={14} className="text-amber-600" />
                          <span>{t.label}</span>
                          {active && <span className="ml-auto text-[10px] font-bold text-amber-800">Open</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Display & Print Options Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'options' ? null : 'options')}
                className={`btn btn-sm ${openMenu === 'options' ? 'btn-primary' : 'btn-outline'}`}
              >
                <SlidersHorizontal size={14} /> Options <ChevronDown size={13} className={`transition-transform duration-200 ${openMenu === 'options' ? 'rotate-180' : ''}`} />
              </button>
              {openMenu === 'options' && (
                <div className="animate-pop-in absolute right-0 top-full z-50 mt-1.5 w-72 space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Sections to Show &amp; Print
                  </div>
                  <div className="space-y-2">
                    {!hideProfit ? (
                      <>
                        <Toggle checked={opts.showNpdForm !== false} onChange={(v) => patchOpts({ showNpdForm: v })} label="NPD Form (CSFO02-03A)" />
                        <Toggle checked={opts.showCostingForm !== false} onChange={(v) => patchOpts({ showCostingForm: v })} label="Costing Form (EFO01-01A)" />
                        {opts.showCostingForm !== false && (
                          <>
                            <Toggle checked={opts.showMaterialSpecs !== false} onChange={(v) => patchOpts({ showMaterialSpecs: v })} label="Material specs" />
                            {mats.length > 0 && (
                              <Toggle checked={opts.showExtraMaterials !== false} onChange={(v) => patchOpts({ showExtraMaterials: v })} label="Additional materials" />
                            )}
                            <Toggle checked={opts.showProcessGrid !== false} onChange={(v) => patchOpts({ showProcessGrid: v })} label="Process / Consumables / Others" />
                            <Toggle checked={opts.showSignatories !== false} onChange={(v) => patchOpts({ showSignatories: v })} label="Signatories" />
                            <Toggle checked={opts.showDocControl !== false} onChange={(v) => patchOpts({ showDocControl: v })} label="Form code / dates" />
                            <Toggle checked={opts.showSuggestedMargin !== false} onChange={(v) => patchOpts({ showSuggestedMargin: v })} label="Suggested margin" />
                          </>
                        )}
                      </>
                    ) : (
                      <Toggle
                        checked={showItems}
                        onChange={setShowItems}
                        label="Show itemized lines"
                        hint={showItems ? '⚠ Line items show your unit costs' : 'Materials, labor and overhead rows'}
                      />
                    )}
                  </div>
                  {!hideProfit && (
                    <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-xs font-semibold text-slate-700">
                      <label htmlFor="print-scale">Print scale</label>
                      <select
                        id="print-scale"
                        className="input !w-auto !py-1 text-xs"
                        value={opts.scale ?? 100}
                        onChange={(e) => patchOpts({ scale: Number(e.target.value) })}
                      >
                        <option value={80}>80%</option>
                        <option value={90}>90%</option>
                        <option value={95}>95%</option>
                        <option value={100}>100%</option>
                        <option value={105}>105%</option>
                        <option value={110}>110%</option>
                      </select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Export Dropdown (PDF · Print · Excel · CSV) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'export' ? null : 'export')}
                className={`btn btn-sm ${openMenu === 'export' ? 'btn-primary' : 'btn-outline'}`}
              >
                <FileDown size={14} /> {savingPdf ? 'Saving PDF…' : 'Export'} <ChevronDown size={13} className={`transition-transform duration-200 ${openMenu === 'export' ? 'rotate-180' : ''}`} />
              </button>
              {openMenu === 'export' && (
                <div className="animate-pop-in absolute right-0 top-full z-50 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  <button
                    type="button"
                    data-testid="save-pdf-btn"
                    disabled={!hasVisibleSheet || savingPdf}
                    onClick={() => {
                      setOpenMenu(null);
                      handleSavePdf();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <FileText size={15} className="text-rose-700" /> Save as PDF
                  </button>
                  <button
                    type="button"
                    data-testid="print-btn"
                    disabled={!hasVisibleSheet}
                    onClick={() => {
                      setOpenMenu(null);
                      handlePrint();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Printer size={15} className="text-slate-700" /> Print
                  </button>
                  <div className="my-1 border-t border-slate-200" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      handleExportExcel();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <FileSpreadsheet size={15} className="text-emerald-700" /> Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      handleExportCsv();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100"
                  >
                    <FileDown size={15} className="text-slate-600" /> CSV
                  </button>
                </div>
              )}
            </div>

            {(onUndo || onRedo) && (
              <div className="inline-flex items-center rounded-md border border-slate-300 bg-white">
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                  className="btn btn-ghost btn-sm !rounded-r-none !px-2 disabled:opacity-35"
                >
                  <Undo2 size={14} />
                </button>
                <div className="h-4 w-px bg-slate-200" />
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  aria-label="Redo"
                  title="Redo (Ctrl+Y)"
                  className="btn btn-ghost btn-sm !rounded-l-none !px-2 disabled:opacity-35"
                >
                  <Redo2 size={14} />
                </button>
              </div>
            )}

            {onNew && (
              <button className="btn btn-ghost btn-sm" onClick={onNew}>
                <FilePlus2 size={15} /> New
              </button>
            )}
            {onSave && (
              <button className="btn btn-primary btn-sm" onClick={onSave} title="Save (Ctrl+S)" data-testid="save-btn">
                <Save size={15} /> Save
              </button>
            )}
          </div>
        </div>

        {/* Expanded Calculator Panel (only when opened from Calculators ▾) */}
        {!hideProfit && openTool === 'rsc' && (
          <div className="animate-slide-down">
            <RscBoardCard
              box={costing.rscBox ?? { L: '', W: '', H: '' }}
              specs={costing.materialSpecs}
              onBox={(rscBox) => onChange?.((d) => ({ ...d, rscBox }))}
              onApply={applyBoard}
            />
          </div>
        )}
        {!hideProfit && openTool === 'tooling' && (
          <div className="animate-slide-down">
            <ToolingCard r={r} {...toolingOps} />
          </div>
        )}
        {!hideProfit && openTool === 'summary' && (
          <div className="card animate-slide-down max-w-md p-4">
            <SummaryPanel
              r={r}
              pricing={costing.pricing}
              onPricing={(p) => onChange?.((d) => ({ ...d, pricing: { ...d.pricing, ...p } }))}
              batchSize={costing.batchSize}
            />
          </div>
        )}
      </div>

      {sheetsMarkup}
    </div>
  );
}
