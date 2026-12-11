import { useState } from 'react';
import { evalCellInput } from '../lib/formula.js';

/**
 * Numeric input that also understands Excel-style formulas.
 * Type "=105/300" and press Tab/Enter (or click away) → it becomes 0.35.
 * While the text starts with "=", it is kept as typed so it can be edited.
 */
export default function NumberField({ value, onChange, className = '', ...rest }) {
  const [draft, setDraft] = useState(null);
  const invalid = draft !== null && draft.trim().length > 1 && evalCellInput(draft) === null;

  const commit = () => {
    if (draft === null) return;
    const n = evalCellInput(draft);
    if (n !== null) onChange(String(Number(n.toFixed(6))));
    setDraft(null);
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      title={rest.title ?? 'Numbers or formulas, e.g. =105/300'}
      aria-invalid={invalid || undefined}
      className={`${className} ${invalid ? '!border-red-500 !ring-1 !ring-red-400' : ''}`}
      value={draft ?? (value ?? '')}
      onChange={(e) => {
        const v = e.target.value;
        if (v.trim().startsWith('=')) {
          setDraft(v);
        } else {
          setDraft(null);
          if (v === '' || /^-?\d*\.?\d*$/.test(v)) onChange(v);
        }
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Tab') commit();
        rest.onKeyDown?.(e);
      }}
    />
  );
}
