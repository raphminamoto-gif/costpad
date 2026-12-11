import { useState } from 'react';

const toIsoDate = (val) => {
  if (!val) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

export const fmtLongDate = (val) => {
  if (!val) return '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(val) ? new Date(`${val}T00:00:00`) : new Date(val);
  return Number.isNaN(d.getTime())
    ? val
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: '2-digit' });
};

export const fmtShortDate = (val) => {
  if (!val) return '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(val) ? new Date(`${val}T00:00:00`) : new Date(val);
  if (Number.isNaN(d.getTime())) return val;
  const day = String(d.getDate()).padStart(2, '0');
  const mon = d.toLocaleDateString('en-US', { month: 'short' });
  const yr = String(d.getFullYear()).slice(-2);
  return `${day}-${mon}-${yr}`;
};

/**
 * Date input that stays completely blank (no "dd/mm/yyyy" placeholder) when empty.
 * Clicking or focusing switches to the native date picker; blurring shows the
 * formatted date (or blank if unset). Prints cleanly as formatted text.
 */
export default function BlankDateInput({
  value,
  onChange,
  format = 'short', // 'short' (26-Oct-26) | 'long' (May 20, 2021)
  className = '',
  ariaLabel,
}) {
  const [editing, setEditing] = useState(false);
  const iso = toIsoDate(value);
  const display = format === 'long' ? fmtLongDate(value) : fmtShortDate(value);

  return (
    <>
      <span className={`hidden print:inline ${className}`}>{display}</span>
      {editing ? (
        <input
          type="date"
          autoFocus
          aria-label={ariaLabel}
          className={`sheet-input print:hidden ${className}`}
          value={iso}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || e.key === 'Enter') setEditing(false);
          }}
        />
      ) : (
        <input
          type="text"
          readOnly
          aria-label={ariaLabel}
          placeholder=""
          className={`sheet-input cursor-pointer print:hidden ${className}`}
          value={display}
          onFocus={() => setEditing(true)}
          onClick={() => setEditing(true)}
        />
      )}
    </>
  );
}
