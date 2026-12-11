import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';

/**
 * Text input with a Item-Library dropdown.
 * - ↑/↓ move, Enter picks the highlighted entry, Esc closes.
 * - While typing, the first match is pre-highlighted so "type + Enter" picks it.
 * - When Enter is consumed here, the event is preventDefault()-ed so the table's
 *   "Enter = next row" handler skips it.
 */
export default function Autocomplete({ value, onChange, onPick, items, ...inputProps }) {
  const { money } = useApp();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);

  const q = String(value ?? '').trim().toLowerCase();
  const matches = useMemo(
    () => items.filter((i) => !q || i.name.toLowerCase().includes(q)).slice(0, 7),
    [items, q],
  );
  const visible = open && matches.length > 0;

  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const pick = (item) => {
    setOpen(false);
    setActive(-1);
    onPick(item);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && visible) {
      setOpen(false);
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      setActive((a) => (a + 1) % Math.max(matches.length, 1));
    } else if (e.key === 'ArrowUp' && visible) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? matches.length - 1 : a - 1));
    } else if (e.key === 'Enter' && visible && active >= 0 && matches[active]) {
      e.preventDefault();
      pick(matches[active]);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <input
        {...inputProps}
        value={value ?? ''}
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(e.target.value.trim() ? 0 : -1);
        }}
        onFocus={() => {
          setOpen(true);
          setActive(String(value ?? '').trim() ? 0 : -1);
        }}
        onKeyDown={onKeyDown}
        className="input"
      />
      {visible && (
        <ul
          role="listbox"
          className="absolute left-0 top-full z-40 mt-1 max-h-64 w-full min-w-64 overflow-auto rounded-lg border border-slate-300 bg-white py-1 shadow-xl"
        >
          <li className="px-3 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Item Library
          </li>
          {matches.map((item, i) => (
            <li
              key={item.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus in the input
                pick(item);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-1.5 text-sm ${
                i === active ? 'bg-amber-100 text-slate-900' : 'text-slate-800'
              }`}
            >
              <span className="truncate font-medium">{item.name}</span>
              <span className="shrink-0 text-xs tabular-nums text-slate-600">
                {money(item.unitCost)} / {item.unit}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
