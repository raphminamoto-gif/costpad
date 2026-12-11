const T = '2026-12-01T08:00:00.000Z';
const mat = (id, name, qty, unit, unitCost) => ({ id, name, qty, unit, unitCost });

/** Starter Item Library for a packaging business. category: 'material' | 'labor' */
export const SEED_LIBRARY = [
  { id: 'lib-m1', category: 'material', name: 'Kraft Liner Board 150gsm', unit: 'kg', unitCost: 38.5 },
  { id: 'lib-m2', category: 'material', name: 'Corrugating Medium 120gsm', unit: 'kg', unitCost: 29 },
  { id: 'lib-m3', category: 'material', name: 'Corn Starch Adhesive', unit: 'kg', unitCost: 24 },
  { id: 'lib-m4', category: 'material', name: 'Flexo Ink (water-based)', unit: 'kg', unitCost: 420 },
  { id: 'lib-m5', category: 'material', name: 'Stitching Wire', unit: 'kg', unitCost: 95 },
  { id: 'lib-m6', category: 'material', name: 'SBS Board 350gsm (parent sheet)', unit: 'sheets', unitCost: 14.8 },
  { id: 'lib-m7', category: 'material', name: 'Offset Printing Plate', unit: 'pcs', unitCost: 1850 },
  { id: 'lib-m8', category: 'material', name: 'Gloss Lamination Film', unit: 'm²', unitCost: 11.5 },
  { id: 'lib-m9', category: 'material', name: 'UV Varnish', unit: 'kg', unitCost: 380 },
  { id: 'lib-m10', category: 'material', name: 'PVA Glue', unit: 'kg', unitCost: 160 },
  { id: 'lib-m11', category: 'material', name: 'Stretch Film', unit: 'roll', unitCost: 350 },
  { id: 'lib-m12', category: 'material', name: 'Wooden Pallet', unit: 'pcs', unitCost: 280 },
  { id: 'lib-l1', category: 'labor', name: 'Corrugator Operator', unit: 'hrs', unitCost: 95 },
  { id: 'lib-l2', category: 'labor', name: 'Press Operator', unit: 'hrs', unitCost: 120 },
  { id: 'lib-l3', category: 'labor', name: 'Die-cut / Slotter Operator', unit: 'hrs', unitCost: 100 },
  { id: 'lib-l4', category: 'labor', name: 'Folder-Gluer Operator', unit: 'hrs', unitCost: 95 },
  { id: 'lib-l5', category: 'labor', name: 'Packer / Loader', unit: 'hrs', unitCost: 80 },
  { id: 'lib-l6', category: 'labor', name: 'Quality Inspector', unit: 'hrs', unitCost: 110 },
  { id: 'lib-l7', category: 'labor', name: 'Prepress Designer', unit: 'hrs', unitCost: 250 },
];

/** Starter Client Directory (Company / Info Library) for autocomplete on Costing & NPD forms. */
export const SEED_CLIENTS = [
  {
    id: 'cli-1',
    companyName: 'DYNAMIC PRECISION',
    contactPerson: 'SIR EISYL NIZA',
    email: 'purchasing@dynamicprecision.ph',
    location: 'ANGELES PAMPANGA',
    businessType: 'Electronics Manufacturing',
    taxStatus: 'zerorated',
  },
  {
    id: 'cli-2',
    companyName: 'SHINSEI',
    contactPerson: '',
    email: '',
    location: 'LISP DIEZMO CABUYAO',
    businessType: 'Manufacturing',
    taxStatus: 'vatable',
  },
  {
    id: 'cli-3',
    companyName: 'Mina Moto Enterprises',
    contactPerson: '',
    email: '',
    location: 'FPIP, Tanauan Batangas',
    businessType: 'Industrial Packaging',
    taxStatus: 'vatable',
  },
];

export const BUSINESS_TYPES = [
  'Electronics Manufacturing',
  'Manufacturing',
  'Food & Beverage',
  'Industrial Packaging',
  'Pharmaceutical',
  'Automotive',
  'Logistics / Export',
  'Retail / Trading',
];

/** Starter Item Descriptions for dropdown autocomplete on Costing & NPD forms. */
export const SEED_DESCRIPTIONS = [
  { id: 'desc-1', text: 'LA 30/60 INSERT E' },
  { id: 'desc-2', text: 'RSC BOX NO PRINT, 535 X 440 X 230MM' },
  { id: 'desc-3', text: 'STYLOPHONE BEAT [BLUE] WITH INSERT' },
  { id: 'desc-4', text: 'RSC Shipping Carton 18x12x10 — 3-ply C-flute' },
  { id: 'desc-5', text: 'Die-Cut Corrugated Insert / Partition' },
  { id: 'desc-6', text: 'PE Foam Protection Pad' },
];

/**
 * Calamba - Point of Destination delivery/trucking rates (all updated with +1,000).
 * Divided automatically by MOQ when selected in the Overhead dropdown.
 */
export const TRUCKING_RATES = [
  { id: 'trk-cpip', name: 'CPIP Batino', rate: 4100 }, // 3100 + 1000
  { id: 'trk-lisp-real', name: 'LISP Real', rate: 4500 }, // 3500 + 1000
  { id: 'trk-cip1', name: 'Canlubang Calamba CIP 1', rate: 4800 }, // 3800 + 1000
  { id: 'trk-cip2', name: 'Tulo CIP 2', rate: 4800 }, // 3800 + 1000
  { id: 'trk-fpip', name: 'FPIP Batangas', rate: 5000 }, // 4000 + 1000
  { id: 'trk-lisp3', name: 'LISP 3 Sto. Tomas', rate: 5500 }, // 4500 + 1000
  { id: 'trk-lti', name: 'LTI / Greenfield Sta. Rosa Biñan', rate: 5600 }, // 4600 + 1000
  { id: 'trk-lima', name: 'LIMA Batangas', rate: 6000 }, // 5000 + 1000
  { id: 'trk-sez-alt', name: 'SEZ Carmona Cavite (₱5,800 base)', rate: 6800 }, // 5800 + 1000
  { id: 'trk-sez', name: 'SEZ Carmona Cavite (₱6,300 base)', rate: 7300 }, // 6300 + 1000
  { id: 'trk-bgc', name: 'BGC Taguig', rate: 7400 }, // 6400 + 1000
  { id: 'trk-fcie', name: 'FCIE Dasmariñas', rate: 7500 }, // 6500 + 1000
  { id: 'trk-gateway', name: 'Gateway Gen. Trias', rate: 7500 }, // 6500 + 1000
  { id: 'trk-naia', name: 'NAIA Pasay City', rate: 7500 }, // 6500 + 1000
  { id: 'trk-epza', name: 'EPZA Rosario Cavite', rate: 7800 }, // 6800 + 1000
  { id: 'trk-subic', name: 'Subic', rate: 9700 }, // 8700 + 1000
];

export const SEED_COSTINGS = [
  {
    id: 'seed-la-30-60-insert',
    title: 'LA 30/60 INSERT E',
    client: 'SHINSEI',
    rfqNo: '',
    location: 'LISP DIEZMO CABUYAO',
    projectName: '',
    partNumber: 'KDO355-5',
    date: '2026-09-02',
    batchSize: 100,
    notes: '',
    materialTypes: { foam: false, carton: true, others: false },
    materialSpecs: {
      foam: {
        type: '',
        density: '',
        matlSize: '',
        buyingPrice: '',
        supplier: '',
        outs: '',
        prodDim: '',
        matlPrice: '',
      },
      carton: {
        fluteType: 'e',
        paperComb: '150/125/150',
        matlSizeW: '1400',
        matlSizeL: '1400',
        buyingPrice: 2.66,
        supplier: 'TRIPLE',
        outs: 80,
        prodDim: '108 X 114',
        matlPrice: 0.73,
      },
      others: {
        type: '',
        totalVolume: '',
        matlSize: '',
        buyingPrice: '',
        supplier: '',
        outs: '',
        prodDim: '',
        matlPrice: '',
      },
    },
    materials: [],
    labor: [
      mat('s0l1', 'creasing', 1, 'pcs', 0.11),
      mat('s0l2', 'clapper', 1, 'pcs', 0.32),
      mat('s0l3', 'assy', 1, 'pcs', ''),
      mat('s0l4', 'gluing', 1, 'pcs', ''),
      mat('s0l5', 'Packing', 1, 'pcs', 0.15),
    ],
    consumables: [
      { id: 's0c1', name: 'PHOTOPOLYMER', charge: '', totalArea: '' },
      { id: 's0c2', name: 'INK', charge: '', totalArea: '' },
      { id: 's0c3', name: 'WAX', charge: '', totalArea: '' },
      { id: 's0c4', name: 'GLUE', charge: '', totalArea: '' },
      { id: 's0c5', name: 'STAPLE', charge: '', totalArea: '' },
    ],
    othersSpec: {
      bladeMold: '',
      overhead: 15.0,
      overheadFreq: '',
      safetyFactorPct: 10,
      safetyFactorManual: '',
      othersCost: 0.06,
    },
    overhead: [],
    costingCategory: 'NEW ITEM',
    targetPrice: '',
    quotedPrice: '',
    quotationNo: '',
    toolingCost: '3223.62',
    suggestedMarginNote: '27% NPD from existing customer',
    suggestedMarginValue: '27',
    preparedBy: '',
    reviewedBy: '',
    approvedBy: '',
    pricing: { mode: 'margin', value: 27, discountType: 'percent', discount: 0, taxRate: 12 },
    createdAt: '2026-12-09T08:00:00.000Z',
    updatedAt: '2026-12-09T08:00:00.000Z',
  },
  {
    id: 'seed-rsc-box',
    title: 'RSC Shipping Carton 18x12x10 — 3-ply C-flute',
    client: 'Mabuhay Foods Inc.',
    date: '2026-11-24',
    batchSize: 5000,
    notes: 'Sample record. 2-color flexo print on one side. Includes ~4% trim waste in board weight. Delivery within Metro Manila.',
    materials: [
      mat('s1m1', 'Kraft Liner Board 150gsm', 1850, 'kg', 38.5),
      mat('s1m2', 'Corrugating Medium 120gsm', 1200, 'kg', 29),
      mat('s1m3', 'Corn Starch Adhesive', 140, 'kg', 24),
      mat('s1m4', 'Flexo Ink (water-based)', 18, 'kg', 420),
      mat('s1m5', 'Stitching Wire', 12, 'kg', 95),
      mat('s1m6', 'Stretch Film', 10, 'roll', 350),
      mat('s1m7', 'Wooden Pallet', 25, 'pcs', 280),
    ],
    labor: [
      mat('s1l1', 'Corrugator Operator', 48, 'hrs', 95),
      mat('s1l2', 'Press Operator', 24, 'hrs', 120),
      mat('s1l3', 'Die-cut / Slotter Operator', 16, 'hrs', 100),
      mat('s1l4', 'Packer / Loader', 20, 'hrs', 80),
      mat('s1l5', 'Quality Inspector', 8, 'hrs', 110),
    ],
    overhead: [
      { id: 's1o1', name: 'Electricity & utilities', cost: 18500 },
      { id: 's1o2', name: 'Machine depreciation & maintenance', cost: 12000 },
      { id: 's1o3', name: 'Delivery (truck, Metro Manila)', cost: 8500 },
      { id: 's1o4', name: 'Packaging & strapping supplies', cost: 3200 },
    ],
    pricing: { mode: 'markup', value: 25, discountType: 'percent', discount: 0, taxRate: 12 },
    createdAt: T,
    updatedAt: T,
  },
  {
    id: 'seed-folding-carton',
    title: 'Folding Carton — Cosmetics Retail Box (SBS 350gsm, 4-color)',
    client: 'Luna Beauty Co.',
    date: '2026-12-02',
    batchSize: 3000,
    notes: 'Sample record. 4-color offset + gloss lamination + spot UV. Customer die supplied by us (one-time). 5% volume discount agreed for repeat order. Priced on a 30% target margin.',
    materials: [
      mat('s2m1', 'SBS Board 350gsm (parent sheet)', 3300, 'sheets', 14.8),
      mat('s2m2', 'Offset Printing Plate', 4, 'pcs', 1850),
      mat('s2m3', 'Gloss Lamination Film', 1100, 'm²', 11.5),
      mat('s2m4', 'UV Varnish', 25, 'kg', 380),
      mat('s2m5', 'PVA Glue', 15, 'kg', 160),
      mat('s2m6', 'Custom Cutting Die (one-time)', 1, 'pcs', 6500),
    ],
    labor: [
      mat('s2l1', 'Prepress Designer', 6, 'hrs', 250),
      mat('s2l2', 'Press Operator', 14, 'hrs', 120),
      mat('s2l3', 'Die-cut / Slotter Operator', 12, 'hrs', 100),
      mat('s2l4', 'Folder-Gluer Operator', 16, 'hrs', 95),
    ],
    overhead: [
      { id: 's2o1', name: 'Electricity & utilities', cost: 6800 },
      { id: 's2o2', name: 'Delivery', cost: 4200 },
      { id: 's2o3', name: 'Spoilage / make-ready buffer', cost: 3500 },
    ],
    pricing: { mode: 'margin', value: 30, discountType: 'percent', discount: 5, taxRate: 12 },
    createdAt: T,
    updatedAt: T,
  },
];
