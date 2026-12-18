import { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck, WifiOff } from 'lucide-react';
import appIconUrl from '../assets/app-icon.png';
import { clearPasscode, hasPasscode, savePasscode, verifyPasscode } from '../lib/passcode.js';

const PIN_LEN = 4;
const KEYS = [
  { label: '1', sub: '' },
  { label: '2', sub: 'ABC' },
  { label: '3', sub: 'DEF' },
  { label: '4', sub: 'GHI' },
  { label: '5', sub: 'JKL' },
  { label: '6', sub: 'MNO' },
  { label: '7', sub: 'PQRS' },
  { label: '8', sub: 'TUV' },
  { label: '9', sub: 'WXYZ' },
];

/**
 * Phone-lockscreen style 4-digit Passcode screen for offline-first Mobile / APK access.
 * Works 100% offline with zero internet required.
 */
export default function MobilePasscodeScreen({ onUnlocked, initialMode }) {
  const [mode, setMode] = useState(() => initialMode || (hasPasscode() ? 'unlock' : 'setup')); // 'setup' | 'confirm' | 'unlock'
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);

  const triggerError = useCallback((msg) => {
    setError(msg);
    setShaking(true);
    setTimeout(() => {
      setPin('');
      setShaking(false);
    }, 420);
  }, []);

  const handleDigit = useCallback(
    async (digit) => {
      if (shaking || pin.length >= PIN_LEN) return;
      setError('');
      const next = pin + digit;
      setPin(next);

      if (next.length < PIN_LEN) return;

      if (mode === 'setup') {
        setTimeout(() => {
          setFirstPin(next);
          setPin('');
          setMode('confirm');
        }, 120);
      } else if (mode === 'confirm') {
        if (next === firstPin) {
          await savePasscode(next);
          setTimeout(() => onUnlocked?.(), 120);
        } else {
          triggerError('Passcodes did not match. Try again.');
          setTimeout(() => {
            setFirstPin('');
            setMode('setup');
          }, 460);
        }
      } else {
        const ok = await verifyPasscode(next);
        if (ok) {
          setTimeout(() => onUnlocked?.(), 100);
        } else {
          triggerError('Incorrect passcode');
        }
      }
    },
    [shaking, pin, mode, firstPin, onUnlocked, triggerError],
  );

  const handleBackspace = useCallback(() => {
    if (shaking) return;
    setError('');
    setPin((p) => p.slice(0, -1));
  }, [shaking]);

  const handleClear = useCallback(() => {
    if (shaking) return;
    setError('');
    setPin('');
  }, [shaking]);

  // Allow hardware keyboard digits & backspace too
  useEffect(() => {
    const onKey = (e) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDigit, handleBackspace, handleClear]);

  const handleForgot = () => {
    if (!window.confirm('Reset passcode on this device? Your saved costings will stay safe.')) return;
    clearPasscode();
    setFirstPin('');
    setPin('');
    setError('');
    setMode('setup');
  };

  const title =
    mode === 'setup'
      ? 'Create Passcode'
      : mode === 'confirm'
        ? 'Confirm Passcode'
        : 'Enter Passcode';

  const subtitle =
    mode === 'setup'
      ? 'Set a 4-digit PIN to unlock CostPad offline'
      : mode === 'confirm'
        ? 'Re-enter your 4-digit passcode to confirm'
        : 'Unlock CostPad on this device';

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-between bg-slate-950 px-6 py-10 text-white select-none"
      style={{
        paddingTop: 'max(2.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(2rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Brand + Status */}
      <div className="animate-fade-up flex flex-col items-center text-center">
        <img src={appIconUrl} alt="CostPad" className="mb-3 h-14 w-14 rounded-2xl object-cover shadow-lg ring-2 ring-slate-800" />
        <h1 className="text-xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-1 text-xs text-slate-400">{subtitle}</p>

        {/* 4 PIN Dots */}
        <div className={`mt-6 flex items-center gap-4 ${shaking ? 'animate-shake' : ''}`} aria-label={`Entered ${pin.length} of ${PIN_LEN} digits`}>
          {Array.from({ length: PIN_LEN }).map((_, i) => {
            const filled = i < pin.length;
            return (
              <span
                key={i}
                className={`h-4 w-4 rounded-full border-2 transition-all duration-150 ${
                  error
                    ? 'border-red-400 bg-red-400'
                    : filled
                      ? 'scale-110 border-amber-400 bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                      : 'border-slate-600 bg-transparent'
                }`}
              />
            );
          })}
        </div>

        <div className="mt-3 h-5 text-xs font-semibold text-red-400">{error}</div>
      </div>

      {/* Phone-Style 3×4 Keypad */}
      <div className="animate-fade-up grid w-full max-w-[18.5rem] grid-cols-3 place-items-center gap-4">
        {KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => handleDigit(k.label)}
            className="flex h-[4.5rem] w-[4.5rem] flex-col items-center justify-center rounded-full border border-slate-800 bg-slate-900/90 text-white shadow-md transition-all duration-100 active:scale-90 active:border-amber-400 active:bg-amber-500 active:text-slate-950"
          >
            <span className="text-2xl font-bold leading-none">{k.label}</span>
            {k.sub && <span className="mt-0.5 text-[9px] font-semibold tracking-widest text-slate-400">{k.sub}</span>}
          </button>
        ))}

        {/* Bottom Row: Clear · 0 · Backspace */}
        <button
          type="button"
          onClick={handleClear}
          className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full text-xs font-bold text-slate-400 transition-all active:scale-90 active:bg-slate-800 active:text-white"
        >
          Clear
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="flex h-[4.5rem] w-[4.5rem] flex-col items-center justify-center rounded-full border border-slate-800 bg-slate-900/90 text-white shadow-md transition-all duration-100 active:scale-90 active:border-amber-400 active:bg-amber-500 active:text-slate-950"
        >
          <span className="text-2xl font-bold leading-none">0</span>
        </button>

        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Delete digit"
          className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full text-slate-300 transition-all active:scale-90 active:bg-slate-800 active:text-white"
        >
          <Delete size={22} />
        </button>
      </div>

      {/* Bottom Footer: Offline Ready + Forgot Passcode */}
      <div className="mt-6 flex flex-col items-center gap-2 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-semibold text-slate-400">
          {mode === 'unlock' ? <Lock size={12} className="text-amber-400" /> : <ShieldCheck size={12} className="text-emerald-400" />}
          <WifiOff size={12} className="text-slate-500" />
          <span>Works 100% offline · Cloud sync optional</span>
        </div>

        {mode === 'unlock' && (
          <button
            type="button"
            onClick={handleForgot}
            className="text-xs font-semibold text-slate-400 underline-offset-2 hover:text-amber-400 hover:underline"
          >
            Forgot passcode?
          </button>
        )}
        {mode === 'confirm' && (
          <button
            type="button"
            onClick={() => {
              setFirstPin('');
              setPin('');
              setError('');
              setMode('setup');
            }}
            className="text-xs font-semibold text-slate-400 underline-offset-2 hover:text-amber-400 hover:underline"
          >
            Start over
          </button>
        )}
      </div>
    </div>
  );
}
