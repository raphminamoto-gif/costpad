import { defaultNpdForm, isBlankRow } from '../lib/factories.js';
import { toNum } from '../lib/calc.js';
import { fmtNumber2, fmtQty } from '../lib/format.js';
import { useApp } from '../context/AppContext.jsx';
import { BUSINESS_TYPES } from '../data/seed.js';
import NumberField from './NumberField.jsx';
import BlankDateInput from './BlankDateInput.jsx';
import { ClientAutocomplete, ComboInput } from './ClientAutocomplete.jsx';
import logoUrl from '../assets/logo.png';

/** Derive a concise "Material Required" summary from the costing's specs & line items. */
export function deriveMaterialRequired(costing) {
  const types = costing.materialTypes ?? {};
  const specs = costing.materialSpecs ?? {};
  const parts = [];

  if (types.carton) {
    const c = specs.carton ?? {};
    const bits = [c.fluteType, c.paperComb].filter(Boolean).join(' ');
    const size = c.matlSizeW && c.matlSizeL ? `${c.matlSizeW}×${c.matlSizeL}mm` : '';
    const desc = [bits, size].filter(Boolean).join(' ');
    parts.push(desc ? `Carton (${desc})` : 'Carton');
  }
  if (types.foam) {
    const f = specs.foam ?? {};
    const desc = [f.type, f.density, f.matlSize].filter(Boolean).join(' ');
    parts.push(desc ? `Foam (${desc})` : 'Foam');
  }
  if (types.others) {
    const o = specs.others ?? {};
    const desc = [o.type, o.matlSize].filter(Boolean).join(' ');
    parts.push(desc || 'Others');
  }
  if (parts.length === 0) {
    const names = (costing.materials ?? []).filter((m) => !isBlankRow(m)).map((m) => m.name).filter(Boolean);
    if (names.length > 0) parts.push(names.join(', '));
  }
  return parts.join(' + ');
}

const InlineInput = ({ value, onChange, className = '', placeholder = '', ariaLabel }) => (
  <>
    <span className={`hidden break-words print:block ${className}`}>{value ?? ''}</span>
    <input
      type="text"
      aria-label={ariaLabel}
      className={`sheet-input print:hidden ${className}`}
      placeholder={placeholder}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
    />
  </>
);

/**
 * Editable printable "NEW PRODUCT DEVELOPMENT" (CSFO02-03A) cover sheet.
 * Placed before the Costing Breakdown Form and two-way synced with costing fields.
 */
export default function NpdFormSheet({ costing, settings, symbol, scale = 100, hasNextPage = true, onChange }) {
  const { clients = [], descriptions = [], onAddDescription } = useApp();
  const descriptionOptions = descriptions.map((d) => d.text).filter(Boolean);
  const baseNpd = defaultNpdForm();
  const npd = {
    ...baseNpd,
    ...(costing.npd ?? {}),
    requests: Array.isArray(costing.npd?.requests) && costing.npd.requests.length > 0
      ? costing.npd.requests
      : baseNpd.requests,
  };

  const patch = (p) => onChange((c) => ({ ...c, ...p }));
  const patchNpd = (p) => onChange((c) => ({ ...c, npd: { ...baseNpd, ...(c.npd ?? {}), ...p } }));
  const patchOthers = (p) => onChange((c) => ({ ...c, othersSpec: { ...(c.othersSpec ?? {}), ...p } }));
  const patchReq = (idx, p) =>
    onChange((c) => {
      const cur = Array.isArray(c.npd?.requests) && c.npd.requests.length > 0
        ? c.npd.requests
        : baseNpd.requests;
      const next = cur.map((row, i) => (i === idx ? { ...row, ...p } : row));
      return { ...c, npd: { ...baseNpd, ...(c.npd ?? {}), requests: next } };
    });

  const applyClient = (cli) => {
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
  };

  // Dropdown suggestions built from saved Client Directory entries
  const contactOptions = clients.map((c) => c.contactPerson).filter(Boolean);
  const emailOptions = clients.map((c) => c.email).filter(Boolean);
  const locationOptions = clients.map((c) => c.location).filter(Boolean);
  const businessTypeOptions = [...clients.map((c) => c.businessType).filter(Boolean), ...BUSINESS_TYPES];

  // Tax status: explicit choice wins, otherwise auto from pricing.taxRate
  const taxRate = toNum(costing.pricing?.taxRate);
  const taxStatus = npd.taxStatus || (taxRate === 0 ? 'zerorated' : 'vatable');

  // Material Required: manual override if typed, otherwise auto-derived from costing specs
  const autoMaterial = deriveMaterialRequired(costing);
  const materialValue = npd.materialRequired !== '' && npd.materialRequired !== undefined
    ? npd.materialRequired
    : autoMaterial;

  const scaleStyle = scale !== 100 ? { zoom: `${scale}%` } : undefined;
  const line = 'border-b border-slate-900 px-1.5 py-0.5 text-[11px] leading-tight';
  const lbl = 'px-1.5 py-1 text-[11px] font-semibold leading-tight text-slate-900 whitespace-nowrap';
  const tblCell = 'border border-slate-900 px-1.5 py-1 text-[11px] leading-tight';

  return (
    <div className="paper-scroll -mx-3 px-3 sm:mx-0 sm:px-0 print:mx-0 print:px-0">
    <article
      style={scaleStyle}
      className={`print-sheet ${hasNextPage ? 'print-page-break mb-6' : ''} min-w-[740px] rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:min-w-0 sm:p-8 print:mb-0 print:min-w-0 print:rounded-none print:border-0 print:p-0 print:shadow-none`}
      data-testid="npd-sheet"
    >
      {/* Top Banner: Logo + Reference No. */}
      <div className="mb-1 flex items-start justify-between gap-4">
        <img src={logoUrl} alt={settings.companyName} className="h-10 w-auto object-contain" />
        <div className="w-40 text-center">
          <div className="text-[11px] font-semibold">Reference No.</div>
          <div className="mt-0.5 border border-slate-900 px-2 py-0.5">
            <InlineInput
              ariaLabel="Reference number"
              className="text-center text-xs font-bold"
              placeholder="e.g. 10-1028"
              value={costing.rfqNo ?? ''}
              onChange={(v) => patch({ rfqNo: v })}
            />
          </div>
        </div>
      </div>

      {/* Form Title */}
      <div className="mb-3 text-center">
        <InlineInput
          ariaLabel="NPD Form Title"
          className="text-center text-base font-black uppercase tracking-wide text-slate-900"
          value={npd.title}
          onChange={(v) => patchNpd({ title: v })}
        />
      </div>

      {/* Section 1: RFQ/RFS/RFD DETAILS */}
      <div className="bg-black px-2 py-1 text-center text-xs font-bold uppercase tracking-wider text-white">
        RFQ/RFS/RFD DETAILS
      </div>

      <table className="mb-3 mt-1.5 w-full table-fixed border-collapse">
        <colgroup>
          <col className="w-[17%]" />
          <col className="w-[37%]" />
          <col className="w-[3%]" />
          <col className="w-[16%]" />
          <col className="w-[27%]" />
        </colgroup>
        <tbody>
          <tr>
            <td className={lbl}>Company Name :</td>
            <td className={line}>
              <ClientAutocomplete
                ariaLabel="Company Name"
                className="sheet-input font-semibold uppercase"
                value={costing.client ?? ''}
                onChange={(v) => patch({ client: v })}
                onPick={applyClient}
              />
            </td>
            <td />
            <td className={lbl}>Location :</td>
            <td className={line}>
              <ComboInput
                ariaLabel="Location"
                heading="Saved Locations"
                options={locationOptions}
                className="sheet-input uppercase"
                value={costing.location ?? ''}
                onChange={(v) => patch({ location: v })}
              />
            </td>
          </tr>

          <tr>
            <td className={lbl}>Contact Person :</td>
            <td className={line}>
              <ComboInput
                ariaLabel="Contact Person"
                heading="Saved Contacts"
                options={contactOptions}
                className="sheet-input"
                value={npd.contactPerson}
                onChange={(v) => patchNpd({ contactPerson: v })}
              />
            </td>
            <td />
            <td className={lbl}>Business Type :</td>
            <td className={line}>
              <ComboInput
                ariaLabel="Business Type"
                heading="Business Types"
                options={businessTypeOptions}
                className="sheet-input"
                value={npd.businessType}
                onChange={(v) => patchNpd({ businessType: v })}
              />
            </td>
          </tr>

          <tr>
            <td className={lbl}>Email Address :</td>
            <td className={line}>
              <ComboInput
                ariaLabel="Email Address"
                heading="Saved Emails"
                options={emailOptions}
                className="sheet-input"
                value={npd.email}
                onChange={(v) => patchNpd({ email: v })}
              />
            </td>
            <td />
            <td colSpan={2} className="px-1.5 py-1 text-[11px] font-semibold">
              <div className="flex items-center justify-around gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 select-none">
                  <span>Zerorated</span>
                  <button
                    type="button"
                    aria-label="Toggle Zerorated"
                    onClick={() => patchNpd({ taxStatus: 'zerorated' })}
                    className="inline-flex h-4 w-5 items-center justify-center border border-slate-900 text-[11px] font-bold hover:bg-amber-100"
                  >
                    {taxStatus === 'zerorated' ? 'X' : ''}
                  </button>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 select-none">
                  <span>Vatable</span>
                  <button
                    type="button"
                    aria-label="Toggle Vatable"
                    onClick={() => patchNpd({ taxStatus: 'vatable' })}
                    className="inline-flex h-4 w-5 items-center justify-center border border-slate-900 text-[11px] font-bold hover:bg-amber-100"
                  >
                    {taxStatus === 'vatable' ? 'X' : ''}
                  </button>
                </label>
              </div>
            </td>
          </tr>

          <tr>
            <td className={lbl}>Item Description :</td>
            <td className={line}>
              <ComboInput
                ariaLabel="Item Description"
                heading="Saved Item Descriptions"
                addLabel="Add item description"
                options={descriptionOptions}
                onAdd={onAddDescription}
                className="sheet-input font-semibold uppercase"
                value={costing.title ?? ''}
                onChange={(v) => patch({ title: v })}
              />
            </td>
            <td />
            <td className={lbl}>Qty Required :</td>
            <td className={line}>
              <span className="hidden text-right font-semibold tabular-nums print:block">
                {toNum(costing.batchSize) > 0 ? fmtQty(toNum(costing.batchSize)) : ''}
              </span>
              <NumberField
                aria-label="Qty Required"
                className="sheet-input text-right font-semibold tabular-nums print:hidden"
                value={costing.batchSize ?? ''}
                onChange={(v) => patch({ batchSize: v })}
              />
            </td>
          </tr>

          <tr>
            <td className={lbl} />
            <td className={line}>
              <InlineInput
                ariaLabel="Item Description line 2"
                value={npd.itemDescription2}
                onChange={(v) => patchNpd({ itemDescription2: v })}
              />
            </td>
            <td />
            <td className={lbl}>Frequency :</td>
            <td className={line}>
              <InlineInput
                ariaLabel="Frequency"
                placeholder="e.g. 3 MONTHS"
                value={costing.othersSpec?.overheadFreq ?? ''}
                onChange={(v) => patchOthers({ overheadFreq: v })}
              />
            </td>
          </tr>

          <tr>
            <td className={lbl}>Material Required :</td>
            <td className={line}>
              <InlineInput
                ariaLabel="Material Required"
                value={materialValue}
                onChange={(v) => patchNpd({ materialRequired: v })}
              />
            </td>
            <td />
            <td className={lbl}>Target Price :</td>
            <td className={line}>
              <div className="flex items-center justify-between gap-1 tabular-nums">
                <span>{costing.targetPrice !== '' && costing.targetPrice !== undefined ? symbol : ''}</span>
                <span className="hidden font-semibold print:inline">
                  {toNum(costing.targetPrice) > 0 ? fmtNumber2(toNum(costing.targetPrice)) : ''}
                </span>
                <NumberField
                  aria-label="Target Price"
                  className="sheet-input text-right tabular-nums print:hidden"
                  placeholder="—"
                  value={costing.targetPrice ?? ''}
                  onChange={(v) => patch({ targetPrice: v })}
                />
              </div>
            </td>
          </tr>

          <tr>
            <td className={`${lbl} align-top pt-2`}>Special Instruction :</td>
            <td className="px-1.5 pt-1.5 pb-1 align-top">
              <div className="hidden min-h-[4.5rem] whitespace-pre-wrap border border-slate-900 p-1.5 text-[11px] leading-snug print:block">
                {costing.notes ?? ''}
              </div>
              <textarea
                aria-label="Special Instruction"
                rows={4}
                placeholder="Type detailed sample / special instructions, paper specs, tolerances, or notes…"
                className="sheet-input min-h-[5.5rem] w-full resize-y border border-slate-900 p-1.5 text-[11px] leading-snug print:hidden"
                value={costing.notes ?? ''}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </td>
            <td />
            <td className={`${lbl} align-top pt-2`}>Code No. :</td>
            <td className="align-top pt-1.5">
              <div className={line}>
                <InlineInput
                  ariaLabel="Code Number"
                  value={costing.partNumber ?? ''}
                  onChange={(v) => patch({ partNumber: v })}
                />
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Section 2: REQUEST APPROVAL */}
      <div className="bg-black px-2 py-1 text-center text-xs font-bold uppercase tracking-wider text-white">
        REQUEST APPROVAL
      </div>

      <table className="mb-8 mt-1.5 w-full table-fixed border-collapse">
        <colgroup>
          <col className="w-[15%]" />
          <col className="w-[23%]" />
          <col className="w-[16%]" />
          <col className="w-[16%]" />
          <col className="w-[16%]" />
          <col className="w-[14%]" />
        </colgroup>
        <thead>
          <tr>
            <th className={`${tblCell} bg-slate-50 text-left font-bold`}>Request for:</th>
            <th className={`${tblCell} bg-slate-50 text-center font-bold`}>Sign to Proceed</th>
            <th className={`${tblCell} bg-slate-50 text-center font-bold`}>Date Req</th>
            <th className={`${tblCell} bg-slate-50 text-center font-bold`}>Date Needed</th>
            <th className={`${tblCell} bg-slate-50 text-center font-bold`}>Date Served</th>
            <th className={`${tblCell} bg-slate-50 text-center font-bold`}>Incharge</th>
          </tr>
        </thead>
        <tbody>
          {npd.requests.map((row, idx) => {
            const isQuotation = idx === 0 && /quotation/i.test(row.type || '');
            const dateReqVal = row.dateReq || (isQuotation ? costing.date : '');
            const inchargeVal = row.incharge || (isQuotation ? costing.preparedBy : '');
            return (
              <tr key={row.id ?? idx}>
                <td className={`${tblCell} font-semibold`}>
                  <InlineInput
                    ariaLabel={`Request type ${idx + 1}`}
                    value={row.type}
                    onChange={(v) => patchReq(idx, { type: v })}
                  />
                </td>
                <td className={tblCell}>
                  <InlineInput
                    ariaLabel={`Sign to proceed ${row.type}`}
                    className="text-center"
                    value={row.signToProceed}
                    onChange={(v) => patchReq(idx, { signToProceed: v })}
                  />
                </td>
                <td className={`${tblCell} text-center`}>
                  <BlankDateInput
                    ariaLabel={`Date requested ${row.type}`}
                    className="text-center"
                    format="short"
                    value={dateReqVal}
                    onChange={(v) => patchReq(idx, { dateReq: v })}
                  />
                </td>
                <td className={`${tblCell} text-center`}>
                  <BlankDateInput
                    ariaLabel={`Date needed ${row.type}`}
                    className="text-center"
                    format="short"
                    value={row.dateNeeded}
                    onChange={(v) => patchReq(idx, { dateNeeded: v })}
                  />
                </td>
                <td className={`${tblCell} text-center`}>
                  <BlankDateInput
                    ariaLabel={`Date served ${row.type}`}
                    className="text-center"
                    format="short"
                    value={row.dateServed}
                    onChange={(v) => patchReq(idx, { dateServed: v })}
                  />
                </td>
                <td className={tblCell}>
                  <InlineInput
                    ariaLabel={`Incharge ${row.type}`}
                    className="text-center"
                    value={inchargeVal}
                    onChange={(v) => patchReq(idx, { incharge: v })}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Signatories */}
      <div className="mb-8 grid grid-cols-2 gap-16 px-2 text-[11px]">
        <div>
          <div className="bg-[#A6A6A6] px-2 py-0.5 font-bold text-slate-900">Prepared By:</div>
          <div className="mt-7 border-b border-slate-900 pb-0.5">
            <InlineInput
              ariaLabel="Prepared By"
              className="text-center font-semibold"
              value={costing.preparedBy ?? ''}
              onChange={(v) => patch({ preparedBy: v })}
            />
          </div>
          <div className="mt-0.5 text-center text-[10.5px]">
            <InlineInput
              ariaLabel="Prepared By Role"
              className="text-center font-medium"
              value={npd.preparedByRole}
              onChange={(v) => patchNpd({ preparedByRole: v })}
            />
          </div>
        </div>

        <div>
          <div className="bg-[#A6A6A6] px-2 py-0.5 font-bold text-slate-900">Approved By:</div>
          <div className="mt-7 border-b border-slate-900 pb-0.5">
            <InlineInput
              ariaLabel="Approved By"
              className="text-center font-semibold"
              value={costing.approvedBy ?? ''}
              onChange={(v) => patch({ approvedBy: v })}
            />
          </div>
          <div className="mt-0.5 text-center text-[10.5px]">
            <InlineInput
              ariaLabel="Approved By Role"
              className="text-center font-medium"
              value={npd.approvedByRole}
              onChange={(v) => patchNpd({ approvedByRole: v })}
            />
          </div>
        </div>
      </div>

      {/* Document Control Box (CSFO02-03A) */}
      <div className="inline-block min-w-[16rem] border border-slate-900 px-2.5 py-1.5 text-[9.5px] leading-snug text-slate-800">
        <div>
          <InlineInput
            ariaLabel="NPD Form code"
            className="w-32 font-bold"
            value={npd.formCode}
            onChange={(v) => patchNpd({ formCode: v })}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="w-28 shrink-0">Date Revised:</span>
          <BlankDateInput
            ariaLabel="NPD Date revised"
            format="long"
            className="w-28"
            value={npd.dateRevised}
            onChange={(v) => patchNpd({ dateRevised: v })}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="w-28 shrink-0">Date Effective:</span>
          <BlankDateInput
            ariaLabel="NPD Date effective"
            format="long"
            className="w-28"
            value={npd.dateEffective}
            onChange={(v) => patchNpd({ dateEffective: v })}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="w-28 shrink-0 font-semibold">RETENTION PERIOD:</span>
          <InlineInput
            ariaLabel="NPD Retention period"
            className="w-28 font-semibold"
            value={npd.retentionPeriod}
            onChange={(v) => patchNpd({ retentionPeriod: v })}
          />
        </div>
      </div>
    </article>
    </div>
  );
}
