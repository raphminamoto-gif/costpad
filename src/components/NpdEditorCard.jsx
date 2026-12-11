import { BookmarkPlus, FileCheck2 } from 'lucide-react';
import { defaultNpdForm } from '../lib/factories.js';
import { toNum } from '../lib/calc.js';
import { useApp } from '../context/AppContext.jsx';
import { BUSINESS_TYPES } from '../data/seed.js';
import { deriveMaterialRequired } from './NpdFormSheet.jsx';
import { ClientAutocomplete, ComboInput } from './ClientAutocomplete.jsx';
import BlankDateInput from './BlankDateInput.jsx';
import NumberField from './NumberField.jsx';

/**
 * Full editor for Form 1: NEW PRODUCT DEVELOPMENT (CSFO02-03A) on the main screen.
 * Shared fields (Company, Location, Item Description, Qty, Target Price, Notes, etc.)
 * stay two-way synced with Form 2: Costing Breakdown (EFO01-01A).
 */
export default function NpdEditorCard({ draft, setDraft, onSaveClientToDirectory }) {
  const { clients = [], descriptions = [], onAddDescription, symbol } = useApp();
  const baseNpd = defaultNpdForm();
  const npd = {
    ...baseNpd,
    ...(draft.npd ?? {}),
    requests: Array.isArray(draft.npd?.requests) && draft.npd.requests.length > 0
      ? draft.npd.requests
      : baseNpd.requests,
  };

  const patch = (p) => setDraft((d) => ({ ...d, ...p }));
  const patchNpd = (p) => setDraft((d) => ({ ...d, npd: { ...baseNpd, ...(d.npd ?? {}), ...p } }));
  const patchOthers = (p) => setDraft((d) => ({ ...d, othersSpec: { ...(d.othersSpec ?? {}), ...p } }));
  const patchReq = (idx, p) =>
    setDraft((d) => {
      const cur = Array.isArray(d.npd?.requests) && d.npd.requests.length > 0
        ? d.npd.requests
        : baseNpd.requests;
      const next = cur.map((row, i) => (i === idx ? { ...row, ...p } : row));
      return { ...d, npd: { ...baseNpd, ...(d.npd ?? {}), requests: next } };
    });

  const applyClient = (cli) =>
    setDraft((d) => ({
      ...d,
      client: cli.companyName || d.client,
      location: cli.location || d.location,
      npd: {
        ...baseNpd,
        ...(d.npd ?? {}),
        contactPerson: cli.contactPerson || d.npd?.contactPerson || '',
        email: cli.email || d.npd?.email || '',
        businessType: cli.businessType || d.npd?.businessType || '',
        taxStatus: cli.taxStatus || d.npd?.taxStatus || '',
      },
    }));

  const contactOptions = clients.map((c) => c.contactPerson).filter(Boolean);
  const emailOptions = clients.map((c) => c.email).filter(Boolean);
  const locationOptions = clients.map((c) => c.location).filter(Boolean);
  const businessTypeOptions = [...clients.map((c) => c.businessType).filter(Boolean), ...BUSINESS_TYPES];
  const descriptionOptions = descriptions.map((d) => d.text).filter(Boolean);

  const taxRate = toNum(draft.pricing?.taxRate);
  const effectiveTax = npd.taxStatus || (taxRate === 0 ? 'zerorated' : 'vatable');
  const autoMaterial = deriveMaterialRequired(draft);

  return (
    <div className="space-y-4">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-900 bg-slate-900 px-4 py-2.5 text-white">
        <div className="flex items-center gap-2">
          <FileCheck2 size={18} className="text-amber-400" />
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider">
              Form 1 · New Product Development ({npd.formCode || 'CSFO02-03A'})
            </div>
            <div className="text-[11px] text-slate-300">
              RFQ/RFS/RFD cover sheet · shared fields stay synced with Form 2 (Costing Breakdown)
            </div>
          </div>
        </div>
        <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
          Page 1 on Print / PDF
        </span>
      </div>

      {/* Section 1: RFQ/RFS/RFD DETAILS */}
      <section className="card p-4" aria-label="NPD RFQ Details">
        <h2 className="mb-3 border-b border-slate-200 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
          RFQ / RFS / RFD Details
        </h2>
        <div className="grid gap-3 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="npd-ref">Reference No. / RFQ #</label>
            <input
              id="npd-ref"
              className="input font-semibold"
              placeholder="e.g. 10-1028"
              value={draft.rfqNo ?? ''}
              onChange={(e) => patch({ rfqNo: e.target.value })}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="npd-company">Company name</label>
            <div className="flex items-center gap-1">
              <ClientAutocomplete
                id="npd-company"
                ariaLabel="Company name"
                placeholder="Type or select company…"
                value={draft.client ?? ''}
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
            <label className="label" htmlFor="npd-location">Location / Address</label>
            <ComboInput
              id="npd-location"
              ariaLabel="Location"
              heading="Saved Locations"
              options={locationOptions}
              className="input"
              placeholder="e.g. ANGELES PAMPANGA"
              value={draft.location ?? ''}
              onChange={(v) => patch({ location: v })}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="npd-contact">Contact person</label>
            <ComboInput
              id="npd-contact"
              ariaLabel="Contact person"
              heading="Saved Contacts"
              options={contactOptions}
              className="input"
              placeholder="e.g. Sir Eisyl Niza"
              value={npd.contactPerson}
              onChange={(v) => patchNpd({ contactPerson: v })}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="npd-email">Email address</label>
            <ComboInput
              id="npd-email"
              ariaLabel="Email address"
              heading="Saved Emails"
              options={emailOptions}
              className="input"
              placeholder="name@company.com"
              value={npd.email}
              onChange={(v) => patchNpd({ email: v })}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="label" htmlFor="npd-biz">Business type</label>
            <ComboInput
              id="npd-biz"
              ariaLabel="Business type"
              heading="Business Types"
              options={businessTypeOptions}
              className="input"
              placeholder="e.g. Electronics Manufacturing"
              value={npd.businessType}
              onChange={(v) => patchNpd({ businessType: v })}
            />
          </div>

          <div className="sm:col-span-4">
            <label className="label" htmlFor="npd-desc">Item description</label>
            <div className="flex items-center gap-1">
              <ComboInput
                id="npd-desc"
                ariaLabel="Item description"
                heading="Saved Item Descriptions"
                addLabel="Add item description"
                options={descriptionOptions}
                onAdd={onAddDescription}
                className="input font-semibold"
                placeholder="Type or select item description…"
                value={draft.title ?? ''}
                onChange={(v) => patch({ title: v })}
              />
              {onAddDescription && (
                <button
                  type="button"
                  title="Save item description to dropdown list"
                  aria-label="Save item description to dropdown list"
                  disabled={!String(draft.title ?? '').trim()}
                  onClick={() => onAddDescription(draft.title)}
                  className="rounded-md border border-slate-300 bg-white p-2 text-slate-600 hover:bg-amber-100 hover:text-slate-900 disabled:opacity-30"
                >
                  <BookmarkPlus size={16} />
                </button>
              )}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="label">Tax status</label>
            <div className="flex h-[38px] items-center gap-2 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => patchNpd({ taxStatus: 'zerorated' })}
                className={`flex-1 rounded py-1 transition-colors ${
                  effectiveTax === 'zerorated' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Zerorated
              </button>
              <button
                type="button"
                onClick={() => patchNpd({ taxStatus: 'vatable' })}
                className={`flex-1 rounded py-1 transition-colors ${
                  effectiveTax === 'vatable' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Vatable
              </button>
            </div>
          </div>

          <div className="sm:col-span-3">
            <label className="label" htmlFor="npd-matl">
              Material required <span className="font-normal normal-case text-slate-500">(blank = auto from specs)</span>
            </label>
            <input
              id="npd-matl"
              className="input"
              placeholder={autoMaterial || 'Auto-filled from Costing material specs…'}
              value={npd.materialRequired}
              onChange={(e) => patchNpd({ materialRequired: e.target.value })}
            />
          </div>

          <div className="sm:col-span-1">
            <label className="label" htmlFor="npd-qty">Qty required</label>
            <NumberField
              id="npd-qty"
              className="input input-num"
              value={draft.batchSize ?? ''}
              onChange={(v) => patch({ batchSize: v })}
            />
          </div>

          <div className="sm:col-span-1">
            <label className="label" htmlFor="npd-freq">Frequency</label>
            <input
              id="npd-freq"
              className="input"
              placeholder="e.g. 3MONTHS"
              value={draft.othersSpec?.overheadFreq ?? ''}
              onChange={(e) => patchOthers({ overheadFreq: e.target.value })}
            />
          </div>

          <div className="sm:col-span-1">
            <label className="label" htmlFor="npd-tp">Target price ({symbol})</label>
            <NumberField
              id="npd-tp"
              className="input input-num"
              placeholder="0.00"
              value={draft.targetPrice ?? ''}
              onChange={(v) => patch({ targetPrice: v })}
            />
          </div>

          <div className="sm:col-span-4">
            <label className="label" htmlFor="npd-instr">Special instruction</label>
            <textarea
              id="npd-instr"
              rows={4}
              className="input resize-y"
              placeholder="Type detailed sample / special instructions, GSM, tolerances, or notes…"
              value={draft.notes ?? ''}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </div>

          <div className="sm:col-span-2 space-y-3">
            <div>
              <label className="label" htmlFor="npd-code">Code No. / Part number</label>
              <input
                id="npd-code"
                className="input"
                placeholder="e.g. KDO355-5"
                value={draft.partNumber ?? ''}
                onChange={(e) => patch({ partNumber: e.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="npd-desc2">Item description (line 2)</label>
              <input
                id="npd-desc2"
                className="input"
                placeholder="Optional continuation line…"
                value={npd.itemDescription2}
                onChange={(e) => patchNpd({ itemDescription2: e.target.value })}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: REQUEST APPROVAL */}
      <section className="card p-4" aria-label="Request Approval">
        <h2 className="mb-3 border-b border-slate-200 pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-800">
          Request Approval
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-50 text-left text-[11px] font-bold uppercase text-slate-600">
                <th className="px-2 py-2 w-[15%]">Request for</th>
                <th className="px-2 py-2 w-[21%]">Sign to Proceed</th>
                <th className="px-2 py-2 w-[16%] text-center">Date Req</th>
                <th className="px-2 py-2 w-[16%] text-center">Date Needed</th>
                <th className="px-2 py-2 w-[16%] text-center">Date Served</th>
                <th className="px-2 py-2 w-[16%]">Incharge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {npd.requests.map((row, idx) => {
                const isQuotation = idx === 0 && /quotation/i.test(row.type || '');
                const dateReqVal = row.dateReq || (isQuotation ? draft.date : '');
                const inchargeVal = row.incharge || (isQuotation ? draft.preparedBy : '');
                return (
                  <tr key={row.id ?? idx}>
                    <td className="px-2 py-1.5 font-semibold text-slate-900">
                      <input
                        aria-label={`Request type ${idx + 1}`}
                        className="input !py-1 text-xs font-semibold"
                        value={row.type}
                        onChange={(e) => patchReq(idx, { type: e.target.value })}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        aria-label={`Sign to proceed ${row.type}`}
                        className="input !py-1 text-xs"
                        value={row.signToProceed}
                        onChange={(e) => patchReq(idx, { signToProceed: e.target.value })}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="rounded-md border border-slate-300 bg-white px-2 py-1">
                        <BlankDateInput
                          ariaLabel={`Date requested ${row.type}`}
                          format="short"
                          className="text-center text-xs"
                          value={dateReqVal}
                          onChange={(v) => patchReq(idx, { dateReq: v })}
                        />
                      </div>
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="rounded-md border border-slate-300 bg-white px-2 py-1">
                        <BlankDateInput
                          ariaLabel={`Date needed ${row.type}`}
                          format="short"
                          className="text-center text-xs"
                          value={row.dateNeeded}
                          onChange={(v) => patchReq(idx, { dateNeeded: v })}
                        />
                      </div>
                    </td>
                    <td className="px-2 py-1.5">
                      <div className="rounded-md border border-slate-300 bg-white px-2 py-1">
                        <BlankDateInput
                          ariaLabel={`Date served ${row.type}`}
                          format="short"
                          className="text-center text-xs"
                          value={row.dateServed}
                          onChange={(v) => patchReq(idx, { dateServed: v })}
                        />
                      </div>
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        aria-label={`Incharge ${row.type}`}
                        className="input !py-1 text-xs"
                        placeholder="Name"
                        value={inchargeVal}
                        onChange={(e) => patchReq(idx, { incharge: e.target.value })}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: Signatories */}
      <section className="card p-4" aria-label="NPD Signatories">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="label" htmlFor="npd-prep">Prepared by</label>
            <input
              id="npd-prep"
              className="input"
              value={draft.preparedBy ?? ''}
              onChange={(e) => patch({ preparedBy: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="npd-prep-role">Prepared role</label>
            <input
              id="npd-prep-role"
              className="input"
              value={npd.preparedByRole}
              onChange={(e) => patchNpd({ preparedByRole: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="npd-appr">Approved by</label>
            <input
              id="npd-appr"
              className="input"
              value={draft.approvedBy ?? ''}
              onChange={(e) => patch({ approvedBy: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="npd-appr-role">Approved role</label>
            <input
              id="npd-appr-role"
              className="input"
              value={npd.approvedByRole}
              onChange={(e) => patchNpd({ approvedByRole: e.target.value })}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
