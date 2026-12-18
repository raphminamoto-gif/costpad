import { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  ChevronDown,
  FileCheck2,
  FileDown,
  FilePenLine,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Maximize2,
  Plus,
  Redo2,
  Ruler,
  Save,
  Scissors,
  Share2,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { defaultNpdForm, newConsumableRow, newLaborRow } from '../lib/factories.js';
import { lineTotal, toNum } from '../lib/calc.js';
import { fmtNumber2, fmtPercent } from '../lib/format.js';
import { useApp } from '../context/AppContext.jsx';
import { BUSINESS_TYPES, TRUCKING_RATES } from '../data/seed.js';
import { deriveMaterialRequired } from './NpdFormSheet.jsx';
import { ClientAutocomplete, ComboInput } from './ClientAutocomplete.jsx';
import BlankDateInput from './BlankDateInput.jsx';
import NumberField from './NumberField.jsx';
import { RscBoardCard, ToolingCard } from './BreakdownSpecs.jsx';

const AUTO_TRIGGER_FIELDS = new Set(['matlSizeW', 'matlSizeL', 'rollWidthIn', 'buyingPrice', 'outs']);

const Field = ({ label, hint, children, className = '' }) => (
  <div className={className}>
    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
      {label}
      {hint && <span className="ml-1 font-normal normal-case text-slate-400">{hint}</span>}
    </label>
    {children}
  </div>
);

/**
 * Scales the 820px A4 paper sheets to fit the phone width by default, with
 * Fit / Zoom In / Zoom Out / 100% controls so you can preview the full page
 * or zoom in to tap & edit any cell directly on the paper.
 */
function MobileFitPaper({ children }) {
  const outerRef = useRef(null);
  const spacerRef = useRef(null);
  const innerRef = useRef(null);
  const pctRef = useRef(null);
  const [mode, setMode] = useState('fit'); // 'fit' | number (e.g. 0.75, 1, 1.25)
  const [fitScale, setFitScale] = useState(0.45);
  const [innerH, setInnerH] = useState(null);
  const [pinching, setPinching] = useState(false);

  const PAPER_W = 820;
  const scale = mode === 'fit' ? fitScale : mode;
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const fitRef = useRef(fitScale);
  fitRef.current = fitScale;
  const innerHRef = useRef(innerH);
  innerHRef.current = innerH;

  useEffect(() => {
    const measure = () => {
      if (outerRef.current) {
        const w = outerRef.current.clientWidth - 8;
        if (w > 0) setFitScale(Math.min(1, Number((w / PAPER_W).toFixed(3))));
      }
      if (innerRef.current) {
        setInnerH(innerRef.current.scrollHeight);
      }
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && outerRef.current) ro.observe(outerRef.current);
    if (ro && innerRef.current) ro.observe(innerRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // 60fps two-finger pinch-to-zoom via direct GPU transform (zero React re-renders during pinch)
  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    let pinch = null;
    let rafId = null;

    const getDist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const getMid = (t) => ({
      x: (t[0].clientX + t[1].clientX) / 2,
      y: (t[0].clientY + t[1].clientY) / 2,
    });

    const applyVisualScale = (s, scrollX, scrollY) => {
      if (innerRef.current) {
        innerRef.current.style.transform = `scale(${s})`;
      }
      if (spacerRef.current) {
        spacerRef.current.style.width = `${Math.ceil(PAPER_W * s)}px`;
        if (innerHRef.current) {
          spacerRef.current.style.height = `${Math.ceil(innerHRef.current * s)}px`;
        }
      }
      if (pctRef.current) {
        pctRef.current.textContent = `${Math.round(s * 100)}%`;
      }
      if (scrollX !== undefined) el.scrollLeft = scrollX;
      if (scrollY !== undefined) el.scrollTop = scrollY;
    };

    const onStart = (e) => {
      if (e.touches.length === 2) {
        const rect = el.getBoundingClientRect();
        const mid = getMid(e.touches);
        const curScale = scaleRef.current;
        setPinching(true);
        // Ensure container is scrollable immediately when starting a pinch from Fit mode
        el.style.height = '';
        el.style.maxHeight = '72vh';
        pinch = {
          startDist: getDist(e.touches) || 1,
          startScale: curScale,
          latestScale: curScale,
          contentX: (el.scrollLeft + (mid.x - rect.left)) / curScale,
          contentY: (el.scrollTop + (mid.y - rect.top)) / curScale,
        };
      }
    };

    const onMove = (e) => {
      if (e.touches.length === 2 && pinch) {
        e.preventDefault();
        const dist = getDist(e.touches);
        const minS = Math.max(0.35, fitRef.current * 0.9);
        const nextScale = Math.max(minS, Math.min(2.0, pinch.startScale * (dist / pinch.startDist)));
        pinch.latestScale = nextScale;
        scaleRef.current = nextScale;

        const rect = el.getBoundingClientRect();
        const mid = getMid(e.touches);
        const targetX = Math.max(0, pinch.contentX * nextScale - (mid.x - rect.left));
        const targetY = Math.max(0, pinch.contentY * nextScale - (mid.y - rect.top));

        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          applyVisualScale(nextScale, targetX, targetY);
          rafId = null;
        });
      }
    };

    const onEnd = (e) => {
      if (e.touches.length < 2 && pinch) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        const finalScale = Number(pinch.latestScale.toFixed(3));
        pinch = null;
        setPinching(false);
        if (finalScale <= fitRef.current + 0.02) {
          setMode('fit');
        } else {
          setMode(finalScale);
        }
      }
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  const pct = Math.round(scale * 100);
  const stepZoom = (delta) => {
    const next = Math.max(0.35, Math.min(2.0, Number((scale + delta).toFixed(2))));
    setMode(next);
  };
  const isZoomed = scale > fitScale + 0.02;

  return (
    <div className="space-y-1.5">
      {/* Slim Zoom Bar */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMode('fit')}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
              mode === 'fit' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            <Maximize2 size={11} /> Fit
          </button>
          <button
            type="button"
            onClick={() => setMode(1)}
            className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
              mode === 1 ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            100%
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => stepZoom(-0.15)}
            className="rounded-md border border-slate-300 bg-white p-1 text-slate-700 active:bg-slate-100"
          >
            <ZoomOut size={14} />
          </button>
          <span ref={pctRef} className="w-10 text-center text-[11px] font-extrabold tabular-nums text-slate-800">
            {pct}%
          </span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => stepZoom(0.15)}
            className="rounded-md border border-slate-300 bg-white p-1 text-slate-700 active:bg-slate-100"
          >
            <ZoomIn size={14} />
          </button>
        </div>
      </div>

      {/* Scaled / Scrollable Paper Container */}
      <div
        ref={outerRef}
        className="fit-paper-outer overflow-auto rounded-xl border border-slate-300 bg-slate-200/70 p-1"
        style={{
          touchAction: 'pan-x pan-y',
          WebkitOverflowScrolling: 'touch',
          maxHeight: isZoomed || pinching ? 'max(240px, calc(100dvh - 190px))' : undefined,
          height: !isZoomed && !pinching && innerH ? `${Math.ceil(innerH * scale) + 16}px` : undefined,
        }}
      >
        <div
          ref={spacerRef}
          style={{
            width: `${Math.ceil(PAPER_W * scale)}px`,
            height: innerH ? `${Math.ceil(innerH * scale)}px` : undefined,
          }}
        >
          <div
            ref={innerRef}
            className="fit-paper-inner"
            style={{
              width: `${PAPER_W}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              willChange: 'transform',
              transition: pinching ? 'none' : 'transform 160ms ease-out',
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Clean, spacious, touch-friendly mobile workspace (<768px / Android APK).
 * Uses 4 focused tabs (NPD · Costing · Paper · Export) with large 44px inputs,
 * plus fit-to-screen zoomable editable paper sheets.
 */
export default function MobileCostingWorkspace({
  costing,
  r,
  dirty,
  draftAutoSaved = false,
  isSaved,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  tab,
  onTab,
  paperNode,
  hideProfit,
  setHideProfit,
  showItems,
  setShowItems,
  savingPdf,
  hasVisibleSheet,
  onChange,
  onSave,
  onNew,
  onExportPdf,
  onExportExcel,
  onExportCsv,
  onOpenFormulas,
}) {
  const { money, symbol, clients = [], descriptions = [], onAddDescription } = useApp();
  const [matTab, setMatTab] = useState('carton'); // 'carton' | 'foam' | 'others'
  const [showRsc, setShowRsc] = useState(false);
  const [showTooling, setShowTooling] = useState(false);
  const [kbOffset, setKbOffset] = useState(0);
  const [isTyping, setIsTyping] = useState(false);

  // Keep the bottom bar sitting cleanly above the keyboard/keypad AND auto-center
  // the focused input in the visible area so nothing blocks what you're filling in.
  useEffect(() => {
    const isEditable = (el) =>
      el &&
      (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') &&
      el.type !== 'checkbox' &&
      el.type !== 'radio';

    let t1 = null;
    let t2 = null;

    const recenter = (el) => {
      if (!isEditable(el) || !document.contains(el)) return;
      // If the input lives inside the zoomable Paper scroll box, center it inside
      // that scroll box first (horizontally + vertically), then center on screen.
      const paperBox = el.closest('.fit-paper-outer');
      if (paperBox) {
        const boxRect = paperBox.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const targetLeft = paperBox.scrollLeft + (elRect.left - boxRect.left) - boxRect.width / 2 + elRect.width / 2;
        const targetTop = paperBox.scrollTop + (elRect.top - boxRect.top) - boxRect.height / 2 + elRect.height / 2;
        paperBox.scrollTo({
          left: Math.max(0, targetLeft),
          top: Math.max(0, targetTop),
          behavior: 'smooth',
        });
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    };

    const syncViewport = () => {
      const vv = window.visualViewport;
      if (vv) {
        // On Android APK with adjustResize, layout viewport already shrinks so offset ≈ 0.
        // On mobile browsers where layout viewport stays full height, lift bar above keyboard.
        const gap = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        setKbOffset(gap > 40 ? gap : 0);
      }
      const active = document.activeElement;
      if (isEditable(active)) recenter(active);
    };

    const onFocusIn = (e) => {
      if (!isEditable(e.target)) return;
      setIsTyping(true);
      clearTimeout(t1);
      clearTimeout(t2);
      // Recenter once immediately and again after the Android keyboard animation settles
      t1 = setTimeout(() => recenter(e.target), 120);
      t2 = setTimeout(() => recenter(e.target), 350);
    };

    const onFocusOut = () => {
      setTimeout(() => {
        if (!isEditable(document.activeElement)) setIsTyping(false);
      }, 120);
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    window.visualViewport?.addEventListener('resize', syncViewport);
    window.visualViewport?.addEventListener('scroll', syncViewport);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      window.visualViewport?.removeEventListener('scroll', syncViewport);
    };
  }, []);

  const baseNpd = defaultNpdForm();
  const npd = {
    ...baseNpd,
    ...(costing.npd ?? {}),
    requests:
      Array.isArray(costing.npd?.requests) && costing.npd.requests.length > 0
        ? costing.npd.requests
        : baseNpd.requests,
  };
  const types = costing.materialTypes ?? { foam: false, carton: true, others: false };
  const specs = costing.materialSpecs ?? { foam: {}, carton: {}, others: {} };
  const os = costing.othersSpec ?? {};
  const opts = costing.printOptions ?? {
    scale: 100,
    showNpdForm: true,
    showCostingForm: true,
    showMaterialSpecs: true,
    showExtraMaterials: true,
    showProcessGrid: true,
    showSuggestedMargin: true,
    showDocControl: true,
    showSignatories: true,
  };

  const patch = (p) => onChange((c) => ({ ...c, ...p }));
  const patchOpts = (p) => onChange((c) => ({ ...c, printOptions: { ...(c.printOptions ?? opts), ...p } }));
  const patchNpd = (p) => onChange((c) => ({ ...c, npd: { ...baseNpd, ...(c.npd ?? {}), ...p } }));
  const patchOthers = (p) => onChange((c) => ({ ...c, othersSpec: { ...(c.othersSpec ?? {}), ...p } }));
  const patchSpec = (kind, field, val) =>
    onChange((c) => {
      const nextKind = { ...(c.materialSpecs?.[kind] ?? {}), [field]: val };
      if (AUTO_TRIGGER_FIELDS.has(field)) nextKind.matlPrice = '';
      return { ...c, materialSpecs: { ...c.materialSpecs, [kind]: nextKind } };
    });

  const patchReq = (idx, p) =>
    onChange((c) => {
      const cur =
        Array.isArray(c.npd?.requests) && c.npd.requests.length > 0 ? c.npd.requests : baseNpd.requests;
      const next = cur.map((row, i) => (i === idx ? { ...row, ...p } : row));
      return { ...c, npd: { ...baseNpd, ...(c.npd ?? {}), requests: next } };
    });

  const applyClient = (cli) =>
    onChange((c) => ({
      ...c,
      client: cli.companyName || c.client,
      location: cli.location || c.location,
      npd: {
        ...baseNpd,
        ...(c.npd ?? {}),
        contactPerson: cli.contactPerson || c.npd?.contactPerson || '',
        email: cli.email || c.npd?.email || '',
        businessType: cli.businessType || c.npd?.businessType || '',
        taxStatus: cli.taxStatus || c.npd?.taxStatus || '',
      },
    }));

  const applyBoard = ({ W, L, outs }) => {
    const b = costing.rscBox ?? {};
    const dims = [b.L, b.W, b.H].filter((x) => x !== '' && x !== undefined).join(' x ');
    onChange((d) => ({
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
    setShowRsc(false);
  };

  const toolingOps = {
    rows: costing.toolingRows ?? [],
    onChange: (id, p) =>
      onChange((d) => ({
        ...d,
        toolingRows: (d.toolingRows ?? []).map((x) => (x.id === id ? { ...x, ...p } : x)),
      })),
    onAdd: (row) => onChange((d) => ({ ...d, toolingRows: [...(d.toolingRows ?? []), row] })),
    onRemove: (id) => onChange((d) => ({ ...d, toolingRows: (d.toolingRows ?? []).filter((x) => x.id !== id) })),
  };

  const contactOptions = clients.map((c) => c.contactPerson).filter(Boolean);
  const emailOptions = clients.map((c) => c.email).filter(Boolean);
  const locationOptions = clients.map((c) => c.location).filter(Boolean);
  const businessTypeOptions = [...clients.map((c) => c.businessType).filter(Boolean), ...BUSINESS_TYPES];
  const descriptionOptions = descriptions.map((d) => d.text).filter(Boolean);

  const taxRate = toNum(costing.pricing?.taxRate);
  const effectiveTax = npd.taxStatus || (taxRate === 0 ? 'zerorated' : 'vatable');
  const autoMaterial = deriveMaterialRequired(costing);
  const laborRows = costing.labor ?? [];
  const consumableRows = costing.consumables ?? [];
  const quotedDisplay = String(costing.quotedPrice ?? '').trim() !== '' ? toNum(costing.quotedPrice) : r.netPrice;

  return (
    <div className="no-print mx-auto max-w-3xl px-3 pb-28 pt-3 sm:px-5">
      {/* Title + New button */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900">
              {isSaved ? costing.title || 'Edit costing' : 'New costing'}
            </h1>
            {dirty && (
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                {draftAutoSaved ? 'Draft saved' : 'Unsaved'}
              </span>
            )}
          </div>
          {costing.client && <p className="truncate text-xs text-slate-500">{costing.client}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {(onUndo || onRedo) && (
            <div className="inline-flex items-center rounded-md border border-slate-300 bg-white">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Undo"
                className="btn btn-ghost btn-sm !rounded-r-none !px-2 disabled:opacity-35"
              >
                <Undo2 size={15} />
              </button>
              <div className="h-4 w-px bg-slate-200" />
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="Redo"
                className="btn btn-ghost btn-sm !rounded-l-none !px-2 disabled:opacity-35"
              >
                <Redo2 size={15} />
              </button>
            </div>
          )}
          {onNew && (
            <button type="button" className="btn btn-outline btn-sm shrink-0" onClick={onNew}>
              <FilePlus2 size={15} /> New
            </button>
          )}
        </div>
      </div>

      {/* 4-Tab Segmented Switcher */}
      <div
        className="mb-4 grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-slate-200/70 p-1"
        role="tablist"
        aria-label="Mobile workspace tabs"
      >
        {[
          { id: 'npd', label: 'NPD', icon: FileCheck2 },
          { id: 'costing', label: 'Costing', icon: Calculator },
          { id: 'paper', label: 'Paper', icon: FilePenLine },
          { id: 'export', label: 'Export', icon: Share2 },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTab(t.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[11px] font-extrabold transition-all sm:flex-row sm:gap-1.5 sm:text-xs ${
                active ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              <Icon size={14} className={active ? 'text-amber-400' : 'text-slate-500'} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: NPD FORM (CSFO02-03A) ==================== */}
      {tab === 'npd' && (
        <div className="animate-fade-up space-y-4">
          <section className="card space-y-3.5 p-4">
            <h2 className="border-b border-slate-200 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
              RFQ / RFS / RFD Details (CSFO02-03A)
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Reference No. / RFQ #">
                <input
                  className="input"
                  placeholder="e.g. 10-1028"
                  value={costing.rfqNo ?? ''}
                  onChange={(e) => patch({ rfqNo: e.target.value })}
                />
              </Field>
              <Field label="Code No. / Part #">
                <input
                  className="input"
                  placeholder="e.g. KDO355-5"
                  value={costing.partNumber ?? ''}
                  onChange={(e) => patch({ partNumber: e.target.value })}
                />
              </Field>
            </div>

            <Field label="Company Name">
              <ClientAutocomplete
                ariaLabel="Company Name"
                placeholder="Type or select company…"
                value={costing.client ?? ''}
                onChange={(v) => patch({ client: v })}
                onPick={applyClient}
              />
            </Field>

            <Field label="Location / Address">
              <ComboInput
                ariaLabel="Location"
                heading="Saved Locations"
                options={locationOptions}
                className="input"
                placeholder="e.g. Angeles, Pampanga"
                value={costing.location ?? ''}
                onChange={(v) => patch({ location: v })}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Contact Person">
                <ComboInput
                  ariaLabel="Contact Person"
                  heading="Saved Contacts"
                  options={contactOptions}
                  className="input"
                  placeholder="Contact name"
                  value={npd.contactPerson}
                  onChange={(v) => patchNpd({ contactPerson: v })}
                />
              </Field>
              <Field label="Business Type">
                <ComboInput
                  ariaLabel="Business Type"
                  heading="Business Types"
                  options={businessTypeOptions}
                  className="input"
                  placeholder="Manufacturing"
                  value={npd.businessType}
                  onChange={(v) => patchNpd({ businessType: v })}
                />
              </Field>
            </div>

            <Field label="Email Address">
              <ComboInput
                ariaLabel="Email Address"
                heading="Saved Emails"
                options={emailOptions}
                className="input"
                placeholder="name@company.com"
                value={npd.email}
                onChange={(v) => patchNpd({ email: v })}
              />
            </Field>

            <Field label="Tax Status">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => patchNpd({ taxStatus: 'zerorated' })}
                  className={`rounded-lg border py-2.5 text-xs font-bold ${
                    effectiveTax === 'zerorated'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Zerorated
                </button>
                <button
                  type="button"
                  onClick={() => patchNpd({ taxStatus: 'vatable' })}
                  className={`rounded-lg border py-2.5 text-xs font-bold ${
                    effectiveTax === 'vatable'
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Vatable
                </button>
              </div>
            </Field>

            <Field label="Item Description">
              <ComboInput
                ariaLabel="Item Description"
                heading="Saved Item Descriptions"
                addLabel="Add item description"
                options={descriptionOptions}
                onAdd={onAddDescription}
                className="input font-semibold"
                placeholder="Type or select item description…"
                value={costing.title ?? ''}
                onChange={(v) => patch({ title: v })}
              />
            </Field>

            <div className="grid grid-cols-3 gap-2.5">
              <Field label="Qty / MOQ">
                <NumberField
                  className="input input-num"
                  value={costing.batchSize ?? ''}
                  onChange={(v) => patch({ batchSize: v })}
                />
              </Field>
              <Field label="Frequency">
                <input
                  className="input"
                  placeholder="3MONTHS"
                  value={os.overheadFreq ?? ''}
                  onChange={(e) => patchOthers({ overheadFreq: e.target.value })}
                />
              </Field>
              <Field label={`Target (${symbol})`}>
                <NumberField
                  className="input input-num"
                  placeholder="0.00"
                  value={costing.targetPrice ?? ''}
                  onChange={(v) => patch({ targetPrice: v })}
                />
              </Field>
            </div>

            <Field label="Material Required" hint="(blank = auto)">
              <input
                className="input"
                placeholder={autoMaterial || 'Auto from Costing specs'}
                value={npd.materialRequired}
                onChange={(e) => patchNpd({ materialRequired: e.target.value })}
              />
            </Field>

            <Field label="Special Instruction">
              <textarea
                rows={4}
                className="input resize-y"
                placeholder="Type sample / special instructions, GSM, tolerances, or notes…"
                value={costing.notes ?? ''}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </Field>
          </section>

          {/* Request Approval Cards */}
          <section className="card space-y-3 p-4">
            <h2 className="border-b border-slate-200 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Request Approval
            </h2>
            {npd.requests.map((row, idx) => {
              const isQuotation = idx === 0 && /quotation/i.test(row.type || '');
              const dateReqVal = row.dateReq || (isQuotation ? costing.date : '');
              const inchargeVal = row.incharge || (isQuotation ? costing.preparedBy : '');
              return (
                <div key={row.id ?? idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase text-slate-900">{row.type}</span>
                    <input
                      className="input !w-36 !py-1.5 text-xs"
                      placeholder="Incharge"
                      value={inchargeVal}
                      onChange={(e) => patchReq(idx, { incharge: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="mb-0.5 block text-[10px] font-semibold uppercase text-slate-500">Date Req</span>
                      <div className="rounded-md border border-slate-300 bg-white px-2 py-2">
                        <BlankDateInput
                          ariaLabel={`Date requested ${row.type}`}
                          format="short"
                          className="text-center text-xs"
                          value={dateReqVal}
                          onChange={(v) => patchReq(idx, { dateReq: v })}
                        />
                      </div>
                    </div>
                    <div>
                      <span className="mb-0.5 block text-[10px] font-semibold uppercase text-slate-500">Needed</span>
                      <div className="rounded-md border border-slate-300 bg-white px-2 py-2">
                        <BlankDateInput
                          ariaLabel={`Date needed ${row.type}`}
                          format="short"
                          className="text-center text-xs"
                          value={row.dateNeeded}
                          onChange={(v) => patchReq(idx, { dateNeeded: v })}
                        />
                      </div>
                    </div>
                    <div>
                      <span className="mb-0.5 block text-[10px] font-semibold uppercase text-slate-500">Served</span>
                      <div className="rounded-md border border-slate-300 bg-white px-2 py-2">
                        <BlankDateInput
                          ariaLabel={`Date served ${row.type}`}
                          format="short"
                          className="text-center text-xs"
                          value={row.dateServed}
                          onChange={(v) => patchReq(idx, { dateServed: v })}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: COSTING BREAKDOWN (EFO01-01A) ==================== */}
      {tab === 'costing' && (
        <div className="animate-fade-up space-y-4">
          {/* Card 1: Product & MOQ */}
          <section className="card space-y-3 p-4">
            <h2 className="border-b border-slate-200 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Item &amp; Customer
            </h2>
            <Field label="Item Description">
              <ComboInput
                ariaLabel="Item description"
                heading="Saved Item Descriptions"
                addLabel="Add item description"
                options={descriptionOptions}
                onAdd={onAddDescription}
                className="input font-semibold"
                placeholder="Type or select item description…"
                value={costing.title ?? ''}
                onChange={(v) => patch({ title: v })}
              />
            </Field>
            <Field label="Customer Name">
              <ClientAutocomplete
                ariaLabel="Customer name"
                placeholder="Type or select company…"
                value={costing.client ?? ''}
                onChange={(v) => patch({ client: v })}
                onPick={applyClient}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="MOQ / Batch Qty">
                <NumberField
                  className="input input-num font-bold"
                  value={costing.batchSize ?? ''}
                  onChange={(v) => patch({ batchSize: v })}
                />
              </Field>
              <Field label="Date">
                <div className="rounded-md border border-slate-300 bg-white px-2.5 py-2">
                  <BlankDateInput
                    ariaLabel="Costing date"
                    format="long"
                    className="text-sm"
                    value={costing.date ?? ''}
                    onChange={(v) => patch({ date: v })}
                  />
                </div>
              </Field>
            </div>
          </section>

          {/* Card 2: Material Specs (Carton / Foam / Others) */}
          <section className="card space-y-3 p-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Material Specs
              </h2>
              <span className="text-sm font-extrabold tabular-nums text-slate-900">{money(r.specMaterials)}</span>
            </div>

            {/* Foam / Carton / Others checkboxes (check/uncheck freely!) */}
            <div className="flex items-center justify-around rounded-lg border border-slate-200 bg-slate-50 px-2 py-2">
              {[
                { key: 'foam', label: 'Foam' },
                { key: 'carton', label: 'Carton' },
                { key: 'others', label: 'Others' },
              ].map((t) => (
                <label key={t.key} className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800 select-none">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-slate-900"
                    checked={!!types[t.key]}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      patch({ materialTypes: { ...types, [t.key]: checked } });
                      if (checked) setMatTab(t.key);
                    }}
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>

            {/* Foam / Carton / Others editor tab selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { key: 'carton', label: 'Carton' },
                { key: 'foam', label: 'Foam' },
                { key: 'others', label: 'Others' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setMatTab(t.key)}
                  className={`rounded-lg border py-2 text-xs font-bold transition-colors ${
                    matTab === t.key
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {matTab === 'carton' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setShowRsc((v) => !v)}
                  className="flex w-full items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Ruler size={14} className="text-amber-700" /> RSC Box → Board Size Calculator
                  </span>
                  <ChevronDown size={15} className={`transition-transform ${showRsc ? 'rotate-180' : ''}`} />
                </button>
                {showRsc && (
                  <RscBoardCard
                    box={costing.rscBox ?? { L: '', W: '', H: '' }}
                    specs={costing.materialSpecs}
                    onBox={(rscBox) => patch({ rscBox })}
                    onApply={applyBoard}
                  />
                )}

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Flute Type">
                    <input
                      className="input"
                      placeholder="e.g. BC"
                      value={specs.carton?.fluteType ?? ''}
                      onChange={(e) => patchSpec('carton', 'fluteType', e.target.value)}
                    />
                  </Field>
                  <Field label="Paper Comb.">
                    <input
                      className="input"
                      placeholder="e.g. 2KR"
                      value={specs.carton?.paperComb ?? ''}
                      onChange={(e) => patchSpec('carton', 'paperComb', e.target.value)}
                    />
                  </Field>
                  <Field label="Matl Size W (mm)">
                    <NumberField
                      className="input input-num bg-stone-100"
                      placeholder="725"
                      value={specs.carton?.matlSizeW ?? ''}
                      onChange={(v) => patchSpec('carton', 'matlSizeW', v)}
                    />
                  </Field>
                  <Field label="Matl Size L (mm)">
                    <NumberField
                      className="input input-num bg-stone-100"
                      placeholder="2016"
                      value={specs.carton?.matlSizeL ?? ''}
                      onChange={(v) => patchSpec('carton', 'matlSizeL', v)}
                    />
                  </Field>
                  <Field label="Roll W (Q4)" hint="auto = W+2">
                    <NumberField
                      className="input input-num bg-[#DDD9C4]/60 font-bold"
                      placeholder={r.cartonRollIn > 0 ? String(r.cartonRollIn) : 'auto'}
                      value={specs.carton?.rollWidthIn ?? ''}
                      onChange={(v) => patchSpec('carton', 'rollWidthIn', v)}
                    />
                  </Field>
                  <Field label={`Buying Price (${symbol}/sqft)`}>
                    <NumberField
                      className="input input-num"
                      placeholder="0.00"
                      value={specs.carton?.buyingPrice ?? ''}
                      onChange={(v) => patchSpec('carton', 'buyingPrice', v)}
                    />
                  </Field>
                  <Field label="# of Outs">
                    <NumberField
                      className="input input-num"
                      placeholder="1"
                      value={specs.carton?.outs ?? ''}
                      onChange={(v) => patchSpec('carton', 'outs', v)}
                    />
                  </Field>
                  <Field label="Supplier">
                    <input
                      className="input"
                      placeholder="Supplier"
                      value={specs.carton?.supplier ?? ''}
                      onChange={(e) => patchSpec('carton', 'supplier', e.target.value)}
                    />
                  </Field>
                </div>

                {/* Live Formula Strip (replaces cramped side panel on phones) */}
                <div className="grid grid-cols-3 gap-2 rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 text-center">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-blue-800">Roll W</div>
                    <div className="text-sm font-extrabold tabular-nums text-slate-900">
                      {r.cartonRollIn > 0 ? `${r.cartonRollIn}"` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-blue-800">Sq.Ft</div>
                    <div className="text-sm font-extrabold tabular-nums text-slate-900">
                      {r.cartonSqFt > 0 ? r.cartonSqFt.toFixed(2) : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-blue-800">Matl Price</div>
                    <div className="text-sm font-extrabold tabular-nums text-amber-800">
                      {money(r.cartonMatlPrice)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {matTab === 'foam' && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Foam Type">
                  <input className="input" value={specs.foam?.type ?? ''} onChange={(e) => patchSpec('foam', 'type', e.target.value)} />
                </Field>
                <Field label="Density">
                  <input className="input" value={specs.foam?.density ?? ''} onChange={(e) => patchSpec('foam', 'density', e.target.value)} />
                </Field>
                <Field label="Matl Size">
                  <input className="input" value={specs.foam?.matlSize ?? ''} onChange={(e) => patchSpec('foam', 'matlSize', e.target.value)} />
                </Field>
                <Field label={`Buying Price (${symbol})`}>
                  <NumberField className="input input-num" value={specs.foam?.buyingPrice ?? ''} onChange={(v) => patchSpec('foam', 'buyingPrice', v)} />
                </Field>
                <Field label="# of Outs">
                  <NumberField className="input input-num" placeholder="1" value={specs.foam?.outs ?? ''} onChange={(v) => patchSpec('foam', 'outs', v)} />
                </Field>
                <Field label="Matl Price (auto)">
                  <div className="flex h-[42px] items-center justify-end rounded-md border border-slate-200 bg-slate-100 px-3 text-sm font-extrabold tabular-nums">
                    {money(r.foamMatlPrice)}
                  </div>
                </Field>
              </div>
            )}

            {matTab === 'others' && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Material Type">
                  <input className="input" value={specs.others?.type ?? ''} onChange={(e) => patchSpec('others', 'type', e.target.value)} />
                </Field>
                <Field label="Material Size">
                  <input className="input" value={specs.others?.matlSize ?? ''} onChange={(e) => patchSpec('others', 'matlSize', e.target.value)} />
                </Field>
                <Field label={`Buying Price (${symbol})`}>
                  <NumberField className="input input-num" value={specs.others?.buyingPrice ?? ''} onChange={(v) => patchSpec('others', 'buyingPrice', v)} />
                </Field>
                <Field label="# of Outs">
                  <NumberField className="input input-num" placeholder="1" value={specs.others?.outs ?? ''} onChange={(v) => patchSpec('others', 'outs', v)} />
                </Field>
                <Field label="Matl Price (auto)" className="col-span-2">
                  <div className="flex h-[42px] items-center justify-end rounded-md border border-slate-200 bg-slate-100 px-3 text-sm font-extrabold tabular-nums">
                    {money(r.othersMatlPrice)}
                  </div>
                </Field>
              </div>
            )}
          </section>

          {/* Card 3: Process / Labor */}
          <section className="card space-y-2.5 p-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Process / Labor Charges
              </h2>
              <span className="text-sm font-extrabold tabular-nums">{money(r.labor)}</span>
            </div>
            {laborRows.map((row, idx) => {
              const single = String(row.qty ?? '') === '' || Number(row.qty) === 1;
              const val = single ? row.unitCost ?? '' : lineTotal(row.qty, row.unitCost);
              return (
                <div key={row.id ?? idx} className="grid grid-cols-[1fr_6.5rem_auto] items-center gap-2">
                  <input
                    className="input"
                    placeholder="Process (e.g. creaser)"
                    value={row.name ?? ''}
                    onChange={(e) =>
                      patch({
                        labor: laborRows.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                      })
                    }
                  />
                  <NumberField
                    className="input input-num"
                    placeholder="0.00"
                    value={val}
                    onChange={(v) =>
                      patch({
                        labor: laborRows.map((x, i) =>
                          i === idx ? { ...x, qty: 1, unit: x.unit || 'pcs', unitCost: v } : x,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label="Remove process"
                    className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"
                    onClick={() => patch({ labor: laborRows.filter((_, i) => i !== idx) })}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="btn btn-outline btn-sm w-full"
              onClick={() => patch({ labor: [...laborRows, { ...newLaborRow(), qty: 1, unit: 'pcs' }] })}
            >
              <Plus size={14} /> Add process
            </button>
          </section>

          {/* Card 4: Consumables */}
          <section className="card space-y-2.5 p-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Printing &amp; Joint Consumables
              </h2>
              <span className="text-sm font-extrabold tabular-nums">{money(r.consumables)}</span>
            </div>
            {consumableRows.map((row, idx) => (
              <div key={row.id ?? idx} className="grid grid-cols-[1fr_6rem_5.5rem] items-center gap-2">
                <input
                  className="input"
                  placeholder="Consumable"
                  value={row.name ?? ''}
                  onChange={(e) =>
                    patch({
                      consumables: consumableRows.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                    })
                  }
                />
                <NumberField
                  className="input input-num"
                  placeholder={`${symbol} 0`}
                  value={row.charge ?? ''}
                  onChange={(v) =>
                    patch({
                      consumables: consumableRows.map((x, i) => (i === idx ? { ...x, charge: v } : x)),
                    })
                  }
                />
                <input
                  className="input input-num"
                  placeholder="Area"
                  value={row.totalArea ?? ''}
                  onChange={(e) =>
                    patch({
                      consumables: consumableRows.map((x, i) => (i === idx ? { ...x, totalArea: e.target.value } : x)),
                    })
                  }
                />
              </div>
            ))}
            <button
              type="button"
              className="btn btn-outline btn-sm w-full"
              onClick={() => patch({ consumables: [...consumableRows, newConsumableRow()] })}
            >
              <Plus size={14} /> Add consumable
            </button>
          </section>

          {/* Card 5: Others & Trucking Overhead */}
          <section className="card space-y-3 p-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                Others &amp; Trucking Overhead
              </h2>
              <span className="text-sm font-extrabold tabular-nums">{money(r.overhead)}</span>
            </div>

            <Field label={`Trucking Route (÷ MOQ ${r.batch})`}>
              <select
                className="input"
                value={os.overheadRoute ?? ''}
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) patchOthers({ overheadRoute: '', overheadRate: '' });
                  else {
                    const found = TRUCKING_RATES.find((t) => t.id === id);
                    if (found) patchOthers({ overheadRoute: found.id, overheadRate: found.rate, overhead: '' });
                  }
                }}
              >
                <option value="">— Select destination (+₱1,000 included) —</option>
                {TRUCKING_RATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} — {money(t.rate)} ({money(t.rate / r.batch)}/pc)
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={`Overhead (${symbol})`}>
                <NumberField
                  className="input input-num"
                  placeholder="0.00"
                  value={
                    String(os.overhead ?? '').trim() !== ''
                      ? os.overhead
                      : r.overheadSpecResolved > 0
                        ? r.overheadSpecResolved.toFixed(2)
                        : ''
                  }
                  onChange={(v) => patchOthers({ overhead: v })}
                />
              </Field>
              <Field label={`Blade / Mold (${symbol})`}>
                <NumberField
                  className="input input-num"
                  placeholder="0.00"
                  value={os.bladeMold ?? ''}
                  onChange={(v) => patchOthers({ bladeMold: v })}
                />
              </Field>
              <Field label="Safety Factor %">
                <NumberField
                  className="input input-num"
                  value={os.safetyFactorPct ?? 12}
                  onChange={(v) => patchOthers({ safetyFactorPct: v, safetyFactorManual: '' })}
                />
              </Field>
              <Field label="Safety Amount">
                <div className="flex h-[42px] items-center justify-end rounded-md border border-slate-200 bg-slate-100 px-3 text-sm font-bold tabular-nums">
                  {money(r.safetyFactor)}
                </div>
              </Field>
              <Field label="Others %">
                <NumberField
                  className="input input-num"
                  value={os.othersPct ?? 12}
                  onChange={(v) => patchOthers({ othersPct: v, othersCost: '' })}
                />
              </Field>
              <Field label="Others Amount">
                <div className="flex h-[42px] items-center justify-end rounded-md border border-slate-200 bg-slate-100 px-3 text-sm font-bold tabular-nums">
                  {money(r.othersCostResolved)}
                </div>
              </Field>
            </div>
          </section>

          {/* Card 6: Summary, Target Price & Tooling */}
          <section className="card space-y-3 p-4">
            <h2 className="border-b border-slate-200 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Totals, Target Price &amp; Remarks
            </h2>

            <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-900 p-3.5 text-white">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-400">Total Based Cost</div>
                <div className="text-lg font-extrabold tabular-nums">{money(r.totalCost)}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase text-amber-300">Margin if Hit TP</div>
                <div className="text-lg font-extrabold tabular-nums text-amber-400">
                  {r.remainingMarginIfHitTP !== null ? fmtPercent(r.remainingMarginIfHitTP) : '—'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label={`Target Price (${symbol})`}>
                <NumberField
                  className="input input-num"
                  placeholder="0.00"
                  value={costing.targetPrice ?? ''}
                  onChange={(v) => patch({ targetPrice: v })}
                />
              </Field>
              <Field label="Margin %">
                <NumberField
                  className="input input-num"
                  value={costing.pricing?.mode === 'margin' ? costing.pricing.value : Number(r.effectiveMargin.toFixed(2))}
                  onChange={(v) => patch({ pricing: { ...costing.pricing, mode: 'margin', value: v } })}
                />
              </Field>
              <Field label={`Quoted Price (${symbol})`}>
                <NumberField
                  className="input input-num font-bold"
                  placeholder={fmtNumber2(r.netPrice)}
                  value={costing.quotedPrice ?? ''}
                  onChange={(v) => patch({ quotedPrice: v })}
                />
              </Field>
              <Field label="Quotation No.">
                <input
                  className="input"
                  value={costing.quotationNo ?? ''}
                  onChange={(e) => patch({ quotationNo: e.target.value })}
                />
              </Field>
            </div>

            <button
              type="button"
              onClick={() => setShowTooling((v) => !v)}
              className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
            >
              <span className="inline-flex items-center gap-1.5">
                <Scissors size={14} className="text-amber-600" />
                Die-Cut Blade Tooling {r.toolingAuto > 0 ? `(${money(r.toolingAuto)})` : ''}
              </span>
              <ChevronDown size={15} className={`transition-transform ${showTooling ? 'rotate-180' : ''}`} />
            </button>
            {showTooling && (
              <div className="animate-slide-down">
                <ToolingCard r={r} {...toolingOps} />
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <Field label="Prepared by">
                <input className="input text-xs" value={costing.preparedBy ?? ''} onChange={(e) => patch({ preparedBy: e.target.value })} />
              </Field>
              <Field label="Reviewed by">
                <input className="input text-xs" value={costing.reviewedBy ?? ''} onChange={(e) => patch({ reviewedBy: e.target.value })} />
              </Field>
              <Field label="Approved by">
                <input className="input text-xs" value={costing.approvedBy ?? ''} onChange={(e) => patch({ approvedBy: e.target.value })} />
              </Field>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: PAPER (FIT-TO-SCREEN + ZOOMABLE) ==================== */}
      {tab === 'paper' && (
        <div className="animate-fade-up">
          <MobileFitPaper>{paperNode}</MobileFitPaper>
        </div>
      )}

      {/* ==================== TAB 4: EXPORT & PRINT ==================== */}
      {tab === 'export' && (
        <div className="animate-fade-up space-y-4">
          <button
            type="button"
            onClick={() => onTab('paper')}
            className="btn btn-accent w-full !py-3 text-sm"
          >
            <FilePenLine size={17} /> Preview &amp; Edit Paper Before Saving
          </button>
          <section className="card space-y-3 p-4">
            <h2 className="border-b border-slate-200 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Choose What to Include
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  label: 'Both Forms',
                  sub: 'NPD + Costing',
                  active: !hideProfit && opts.showNpdForm !== false && opts.showCostingForm !== false,
                  apply: () => {
                    setHideProfit(false);
                    patchOpts({ showNpdForm: true, showCostingForm: true });
                  },
                },
                {
                  label: 'NPD Only',
                  sub: 'CSFO02-03A',
                  active: !hideProfit && opts.showNpdForm !== false && opts.showCostingForm === false,
                  apply: () => {
                    setHideProfit(false);
                    patchOpts({ showNpdForm: true, showCostingForm: false });
                  },
                },
                {
                  label: 'Costing Only',
                  sub: 'EFO01-01A',
                  active: !hideProfit && opts.showNpdForm === false && opts.showCostingForm !== false,
                  apply: () => {
                    setHideProfit(false);
                    patchOpts({ showNpdForm: false, showCostingForm: true });
                  },
                },
                {
                  label: 'Client Quote',
                  sub: 'Hide internal costs',
                  active: hideProfit,
                  apply: () => {
                    setHideProfit(true);
                    setShowItems(false);
                  },
                },
              ].map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={m.apply}
                  className={`rounded-xl border-2 p-3 text-left transition-colors ${
                    m.active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  <div className="text-xs font-extrabold">{m.label}</div>
                  <div className={`text-[11px] ${m.active ? 'text-amber-300' : 'text-slate-500'}`}>{m.sub}</div>
                </button>
              ))}
            </div>
          </section>

          <section className="card space-y-2.5 p-4">
            <h2 className="border-b border-slate-200 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
              Save &amp; Share Files
            </h2>
            <button
              type="button"
              onClick={onExportPdf}
              disabled={!hasVisibleSheet || savingPdf}
              className="btn btn-primary w-full !py-3 text-sm"
            >
              <FileText size={18} className="text-amber-400" />
              {savingPdf ? 'Generating PDF…' : 'Save / Share A4 PDF'}
            </button>
            <button type="button" onClick={onExportExcel} className="btn btn-outline w-full !py-3 text-sm">
              <FileSpreadsheet size={18} className="text-emerald-700" />
              Save / Share Excel (.xlsx)
            </button>
            <button type="button" onClick={onExportCsv} className="btn btn-outline w-full !py-3 text-sm">
              <FileDown size={18} />
              Save / Share CSV
            </button>
            {onOpenFormulas && (
              <button type="button" onClick={onOpenFormulas} className="btn btn-ghost w-full !py-2.5 text-xs">
                Edit Formulas
              </button>
            )}
          </section>
        </div>
      )}

      {/* Sticky Mobile Bottom Bar — stays docked cleanly on top of the keyboard/keypad */}
      <div
        className={`fixed inset-x-0 z-40 border-t border-slate-300 bg-white/95 px-3 shadow-[0_-6px_20px_rgba(15,23,42,0.14)] backdrop-blur transition-[bottom,padding] duration-200 ease-out ${
          isTyping ? 'py-1.5' : 'py-2.5'
        }`}
        style={{
          bottom: `${kbOffset}px`,
          paddingBottom: isTyping ? '0.375rem' : 'max(0.6rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase text-slate-500">Based Cost</div>
              <div className="truncate text-sm font-extrabold tabular-nums text-slate-900">{money(r.totalCost)}</div>
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase text-slate-500">Quoted</div>
              <div className="truncate text-sm font-extrabold tabular-nums text-amber-700">{money(quotedDisplay)}</div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className="btn btn-outline btn-sm !px-3 !py-1.5"
              onClick={onExportPdf}
              disabled={!hasVisibleSheet || savingPdf}
            >
              <FileText size={15} className="text-rose-700" /> {savingPdf ? '…' : 'PDF'}
            </button>
            {onSave && (
              <button type="button" className="btn btn-primary btn-sm !px-3.5 !py-1.5" onClick={onSave}>
                <Save size={15} /> Save
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
