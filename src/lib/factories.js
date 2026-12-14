export const uid = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export const todayISO = () => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

export const newMaterialRow = () => ({ id: uid(), name: '', qty: '', unit: 'pcs', unitCost: '' });
export const newLaborRow = () => ({ id: uid(), name: '', qty: '', unit: 'hrs', unitCost: '' });
export const newOverheadRow = () => ({ id: uid(), name: '', cost: '' });

export const DEFAULT_SETTINGS = {
  companyName: 'MINA MOTO PACKAGING CORPORATION',
  currency: 'PHP',
  defaultTax: 12,
  defaultMarkup: 25,
  formCode: 'EFO01-01A',
  dateRevised: 'September 10, 2013',
  dateEffective: 'September 10, 2013',
  retentionPeriod: '3 years',
  preparedBy: '',
  reviewedBy: '',
  approvedBy: '',
};

export const defaultMaterialSpecs = () => ({
  foam: {
    type: '',
    density: '',
    matlSize: '',
    buyingPrice: '',
    supplier: '',
    outs: 1,
    prodDim: '',
    matlPrice: '',
  },
  carton: {
    fluteType: '',
    paperComb: '',
    matlSizeW: '',
    matlSizeL: '',
    rollWidthIn: '',
    buyingPrice: '',
    supplier: '',
    outs: 1,
    prodDim: '',
    matlPrice: '',
  },
  others: {
    type: '',
    totalVolume: '',
    matlSize: '',
    buyingPrice: '',
    supplier: '',
    outs: 1,
    prodDim: '',
    matlPrice: '',
  },
});

export const defaultConsumables = () => [
  { id: uid(), name: 'PHOTOPOLYMER', charge: '', totalArea: '' },
  { id: uid(), name: 'INK', charge: '', totalArea: '' },
  { id: uid(), name: 'WAX', charge: '', totalArea: '' },
  { id: uid(), name: 'GLUE', charge: '', totalArea: '' },
  { id: uid(), name: 'STAPLE', charge: '', totalArea: '' },
];

export const defaultOthersSpec = () => ({
  bladeMold: '',
  overhead: '',
  overheadRoute: '',
  overheadRate: '',
  overheadFreq: '',
  safetyFactorPct: 12,
  safetyFactorManual: '',
  othersPct: 12,
  othersCost: '',
});

export const newConsumableRow = () => ({ id: uid(), name: '', charge: '', totalArea: '' });

export const defaultToolingRows = () => [
  { id: uid(), label: 'vertical', size: '', qty: '' },
  { id: uid(), label: 'horizontal', size: '', qty: '' },
];
export const newToolingRow = () => ({ id: uid(), label: '', size: '', qty: '' });
export const defaultRscBox = () => ({ L: '', W: '', H: '' });

export const defaultNpdRequests = () => [
  { id: uid(), type: 'Quotation', signToProceed: '', dateReq: '', dateNeeded: '', dateServed: '', incharge: '' },
  { id: uid(), type: 'Drawing', signToProceed: '', dateReq: '', dateNeeded: '', dateServed: '', incharge: '' },
  { id: uid(), type: 'Sample', signToProceed: '', dateReq: '', dateNeeded: '', dateServed: '', incharge: '' },
  { id: uid(), type: 'BOM', signToProceed: '', dateReq: '', dateNeeded: '', dateServed: '', incharge: '' },
  { id: uid(), type: 'WI', signToProceed: '', dateReq: '', dateNeeded: '', dateServed: '', incharge: '' },
];

export const defaultNpdForm = () => ({
  title: 'NEW PRODUCT DEVELOPMENT',
  contactPerson: '',
  email: '',
  businessType: '',
  taxStatus: '',
  itemDescription2: '',
  materialRequired: '',
  requests: defaultNpdRequests(),
  preparedByRole: 'CS/Sales Dept.',
  approvedByRole: 'General Manager',
  formCode: 'CSFO02-03A',
  dateRevised: '2021-05-20',
  dateEffective: '2021-05-20',
  retentionPeriod: '5 YEARS',
});

export const newCosting = (settings = DEFAULT_SETTINGS) => {
  const now = new Date().toISOString();
  return {
    id: uid(),
    title: '',
    client: '',
    rfqNo: '',
    location: '',
    projectName: '',
    partNumber: '',
    date: todayISO(),
    batchSize: 1,
    notes: '',
    materialTypes: { foam: false, carton: true, others: false },
    materialSpecs: defaultMaterialSpecs(),
    materials: [newMaterialRow()],
    labor: [newLaborRow()],
    consumables: defaultConsumables(),
    othersSpec: defaultOthersSpec(),
    overhead: [newOverheadRow()],
    costingCategory: 'NEW ITEM',
    targetPrice: '',
    quotedPrice: '',
    quotationNo: '',
    toolingCost: '',
    toolingRows: defaultToolingRows(),
    rscBox: defaultRscBox(),
    npd: defaultNpdForm(),
    suggestedMarginNote: '',
    suggestedMarginValue: '',
    preparedBy: settings.preparedBy ?? '',
    reviewedBy: settings.reviewedBy ?? '',
    approvedBy: settings.approvedBy ?? '',
    formTitle: 'COSTING BREAKDOWN FORM',
    formCode: settings.formCode ?? DEFAULT_SETTINGS.formCode,
    dateRevised: settings.dateRevised ?? DEFAULT_SETTINGS.dateRevised,
    dateEffective: settings.dateEffective ?? DEFAULT_SETTINGS.dateEffective,
    retentionPeriod: settings.retentionPeriod ?? DEFAULT_SETTINGS.retentionPeriod,
    printOptions: {
      scale: 100,
      showNpdForm: true,
      showCostingForm: true,
      showMaterialSpecs: true,
      showExtraMaterials: true,
      showProcessGrid: true,
      showSuggestedMargin: true,
      showDocControl: true,
      showSignatories: true,
    },
    pricing: {
      mode: 'markup', // 'markup' | 'margin'
      value: settings.defaultMarkup,
      discountType: 'percent', // 'percent' | 'flat'
      discount: 0,
      taxRate: settings.defaultTax,
    },
    createdAt: now,
    updatedAt: now,
  };
};

/** Normalize older saved records so newly added fields always exist. */
export const normalizeCosting = (c, settings = DEFAULT_SETTINGS) => {
  const base = newCosting(settings);
  return {
    ...base,
    ...c,
    materialTypes: { ...base.materialTypes, ...(c.materialTypes ?? {}) },
    materialSpecs: {
      foam: { ...base.materialSpecs.foam, ...(c.materialSpecs?.foam ?? {}) },
      carton: { ...base.materialSpecs.carton, ...(c.materialSpecs?.carton ?? {}) },
      others: { ...base.materialSpecs.others, ...(c.materialSpecs?.others ?? {}) },
    },
    consumables: Array.isArray(c.consumables) ? c.consumables : base.consumables,
    toolingRows: Array.isArray(c.toolingRows) ? c.toolingRows : base.toolingRows,
    rscBox: { ...base.rscBox, ...(c.rscBox ?? {}) },
    npd: {
      ...base.npd,
      ...(c.npd ?? {}),
      requests: Array.isArray(c.npd?.requests) ? c.npd.requests : base.npd.requests,
    },
    othersSpec: { ...base.othersSpec, ...(c.othersSpec ?? {}) },
    printOptions: { ...base.printOptions, ...(c.printOptions ?? {}) },
    pricing: { ...base.pricing, ...(c.pricing ?? {}) },
  };
};

/** Deep copy with fresh ids — used for "Duplicate / use as template". */
export const duplicateCosting = (c) => {
  const now = new Date().toISOString();
  const reId = (rows) => (rows ?? []).map((r) => ({ ...r, id: uid() }));
  return {
    ...structuredClone(c),
    id: uid(),
    title: `${c.title || 'Untitled costing'} (Copy)`,
    date: todayISO(),
    materials: reId(c.materials),
    labor: reId(c.labor),
    consumables: reId(c.consumables),
    toolingRows: reId(c.toolingRows),
    overhead: reId(c.overhead),
    npd: c.npd ? { ...structuredClone(c.npd), requests: reId(c.npd.requests) } : defaultNpdForm(),
    createdAt: now,
    updatedAt: now,
  };
};

export const isBlankRow = (r) =>
  !String(r.name ?? '').trim() && !Number(r.qty) && !Number(r.unitCost) && !Number(r.cost);

export const UNITS = [
  'pcs', 'sheets', 'kg', 'g', 'm', 'm²', 'cm', 'roll', 'liter', 'set', 'box', 'pallet', 'hrs', 'days',
];
export const LABOR_UNITS = ['hrs', 'days'];
