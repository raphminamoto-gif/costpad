export const CURRENCIES = [
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
];

export const symbolFor = (code) => CURRENCIES.find((c) => c.code === code)?.symbol ?? code;

const money2 = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

/** 1234.5 → "1,234.50" */
export const fmtNumber2 = (n) => Number(n || 0).toLocaleString('en-US', money2);

/** 1234.5 → "₱1,234.50"; negatives → "-₱1,234.50" */
export const fmtMoney = (n, symbol = '₱') => {
  const v = Number(n || 0);
  return `${v < 0 ? '-' : ''}${symbol}${Math.abs(v).toLocaleString('en-US', money2)}`;
};

/** Quantities: up to 4 decimals, thousands separators. */
export const fmtQty = (n) =>
  Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 4 });

export const fmtPercent = (n) => `${Number(n || 0).toLocaleString('en-US', money2)}%`;

export const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
};
