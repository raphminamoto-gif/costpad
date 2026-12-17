import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';

/**
 * Company Name input with a Client Directory dropdown.
 * Selecting a company calls onPick(client) so the caller can auto-fill
 * Company Name, Location, Contact Person, Email, Business Type & Tax Status.
 */
export function ClientAutocomplete({
  value,
  onChange,
  onPick,
  className = 'input',
  placeholder = '',
  ariaLabel = 'Company Name',
  id,
}) {
  const { clients = [] } = useApp();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);

  const q = String(value ?? '').trim().toLowerCase();
  const matches = useMemo(() => {
    const filtered = clients.filter((c) => {
      if (!q) return true;
      return [c.companyName, c.contactPerson, c.location, c.email, c.businessType]
        .filter(Boolean)
        .some((f) => f.toLowerCase().includes(q));
    });
    return filtered.slice(0, 8);
  }, [clients, q]);

  const visible = open && matches.length > 0;

  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const pick = (client) => {
    setOpen(false);
    setActive(-1);
    onPick(client);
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
    <div ref={wrapRef} className="relative w-full min-w-0">
      <span className={`hidden break-words print:block ${className}`}>{value ?? ''}</span>
      <input
        id={id}
        type="text"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value ?? ''}
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        className={`${className} print:hidden`}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(e.target.value.trim() ? 0 : -1);
        }}
        onFocus={() => {
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      {visible && (
        <ul
          role="listbox"
          className="no-print animate-pop-in absolute left-0 top-full z-50 mt-1 max-h-64 w-full min-w-[17rem] origin-top-left overflow-auto rounded-lg border border-slate-300 bg-white py-1 text-left shadow-xl"
        >
          <li className="px-3 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Client Directory (click to auto-fill)
          </li>
          {matches.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-1.5 ${
                i === active ? 'bg-amber-100 text-slate-900' : 'text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="truncate">{c.companyName}</span>
                {c.businessType && (
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {c.businessType}
                  </span>
                )}
              </div>
              {(c.location || c.contactPerson || c.email) && (
                <div className="mt-0.5 truncate text-[11px] text-slate-500">
                  {[c.contactPerson, c.location, c.email].filter(Boolean).join(' · ')}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Simple text input with a styled dropdown of string suggestions
 * (used for Item Description, Contact Person, Email, Location, Business Type).
 * If `onAdd` is passed and the typed value isn't already in `options`, shows
 * a "+ Add ..." action right inside the dropdown.
 */
export function ComboInput({
  value,
  onChange,
  onAdd,
  options = [],
  heading = 'Saved values',
  addLabel = 'Add',
  className = 'sheet-input',
  placeholder = '',
  ariaLabel,
  id,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);

  const raw = String(value ?? '').trim();
  const q = raw.toLowerCase();
  const uniq = useMemo(
    () => Array.from(new Set(options.map((x) => String(x ?? '').trim()).filter(Boolean))),
    [options],
  );
  const matches = useMemo(
    () => uniq.filter((x) => !q || x.toLowerCase().includes(q)).slice(0, 10),
    [uniq, q],
  );
  const exactExists = raw !== '' && uniq.some((x) => x.toLowerCase() === q);
  const canAdd = Boolean(onAdd && raw && !exactExists);

  const visible = open && (matches.length > 0 || canAdd);

  useEffect(() => {
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const pick = (val) => {
    setOpen(false);
    setActive(-1);
    onChange(val);
  };

  const addNew = () => {
    if (!canAdd) return;
    onAdd(raw);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && visible) {
      setOpen(false);
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      if (matches.length > 0) setActive((a) => (a + 1) % matches.length);
    } else if (e.key === 'ArrowUp' && visible && matches.length > 0) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? matches.length - 1 : a - 1));
    } else if (e.key === 'Enter' && visible && active >= 0 && matches[active]) {
      e.preventDefault();
      pick(matches[active]);
    }
  };

  return (
    <div ref={wrapRef} className="relative w-full min-w-0">
      <span className={`hidden break-words print:block ${className}`}>{value ?? ''}</span>
      <input
        id={id}
        type="text"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value ?? ''}
        autoComplete="off"
        role="combobox"
        aria-expanded={visible}
        className={`${className} print:hidden`}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(e.target.value.trim() ? 0 : -1);
        }}
        onFocus={() => {
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      {visible && (
        <ul
          role="listbox"
          className="no-print animate-pop-in absolute left-0 top-full z-50 mt-1 max-h-60 w-full min-w-[14rem] origin-top-left overflow-auto rounded-lg border border-slate-300 bg-white py-1 text-left shadow-xl"
        >
          <li className="px-3 pb-1 pt-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            {heading}
          </li>
          {matches.map((opt, i) => (
            <li
              key={opt}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(opt);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer truncate px-3 py-1.5 text-xs ${
                i === active ? 'bg-amber-100 font-semibold text-slate-900' : 'text-slate-800'
              }`}
            >
              {opt}
            </li>
          ))}
          {canAdd && (
            <li
              role="option"
              aria-selected={false}
              onMouseDown={(e) => {
                e.preventDefault();
                addNew();
              }}
              className="mt-0.5 cursor-pointer border-t border-slate-200 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-50"
            >
              + {addLabel} “{raw}”
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
