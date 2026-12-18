import { useState } from 'react';
import { BookOpen, Building2, Cloud, FilePenLine, FolderOpen, Lock, Menu, Moon, Settings, Sigma, Sun, X } from 'lucide-react';
import appIconUrl from '../assets/app-icon.png';
import { hasPasscode } from '../lib/passcode.js';

const Tab = ({ active, onClick, icon: Icon, label, badge, testId }) => (
  <button
    onClick={onClick}
    data-testid={testId}
    aria-current={active ? 'page' : undefined}
    title={label}
    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-semibold transition-all duration-150 ease-out active:scale-[0.97] sm:px-3 ${
      active ? 'bg-amber-500 text-slate-900 shadow-sm' : 'text-slate-200 hover:bg-slate-700'
    }`}
  >
    <Icon size={16} aria-hidden />
    <span>{label}</span>
    {badge !== undefined && (
      <span className={`rounded-full px-1.5 text-xs font-bold ${active ? 'bg-slate-900 text-amber-400' : 'bg-slate-700 text-slate-100'}`}>
        {badge}
      </span>
    )}
  </button>
);

export default function Header({
  view,
  onView,
  savedCount,
  darkMode = false,
  onToggleDark,
  syncConfigured,
  syncing,
  onOpenSync,
  onOpenLibrary,
  onOpenClients,
  onOpenFormulas,
  onOpenSettings,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const runAndClose = (fn) => {
    setMenuOpen(false);
    fn?.();
  };

  return (
    <header
      className="no-print sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
        <button
          type="button"
          onClick={() => runAndClose(() => onView('paper'))}
          className="flex shrink-0 items-center gap-2 text-left"
        >
          <img
            src={appIconUrl}
            alt="CostPad"
            className="h-8 w-8 rounded-lg object-cover shadow-sm"
          />
          <span className="text-base font-extrabold tracking-tight">CostPad</span>
        </button>

        {/* Desktop Navigation (lg+) */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          <Tab testId="nav-paper" active={view === 'paper'} onClick={() => onView('paper')} icon={FilePenLine} label="Costing paper" />
          <Tab testId="nav-saved" active={view === 'saved'} onClick={() => onView('saved')} icon={FolderOpen} label="Saved" badge={savedCount} />
          <Tab testId="nav-library" active={false} onClick={onOpenLibrary} icon={BookOpen} label="Items" />
          <Tab testId="nav-clients" active={false} onClick={onOpenClients} icon={Building2} label="Clients" />
          <Tab testId="nav-formulas" active={false} onClick={onOpenFormulas} icon={Sigma} label="Formulas" />
          <button
            onClick={onOpenSync}
            aria-label="Cloud Sync"
            title={syncConfigured ? 'Cloud Sync (connected)' : 'Cloud Sync'}
            className="relative rounded-md p-2 text-slate-200 transition-all duration-150 hover:bg-slate-700 active:scale-95"
          >
            <Cloud size={18} className={syncing ? 'animate-pulse text-amber-400' : syncConfigured ? 'text-emerald-400' : ''} />
            {syncConfigured && !syncing && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-400" />
            )}
          </button>
          {onToggleDark && (
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to night mode'}
              title={darkMode ? 'Light mode' : 'Night mode'}
              className="rounded-md p-2 text-slate-200 transition-all duration-150 hover:bg-slate-700 active:scale-95"
            >
              {darkMode ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
            </button>
          )}
          <button
            onClick={onOpenSettings}
            aria-label="Settings"
            title="Settings"
            className="rounded-md p-2 text-slate-200 transition-all duration-150 hover:bg-slate-700 active:scale-95"
          >
            <Settings size={18} />
          </button>
        </nav>

        {/* Clean, Uncluttered Mobile & Tablet Portrait Header (<lg) */}
        <div className="flex items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={() => runAndClose(() => onView(view === 'saved' ? 'paper' : 'saved'))}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all duration-150 active:scale-95 ${
              view === 'saved' ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-100'
            }`}
          >
            {view === 'saved' ? <FilePenLine size={15} /> : <FolderOpen size={15} />}
            <span>{view === 'saved' ? 'Paper' : 'Saved'}</span>
            {view !== 'saved' && (
              <span className="rounded-full bg-slate-700 px-1.5 text-[10px] font-extrabold text-amber-300">{savedCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => runAndClose(onOpenSync)}
            aria-label="Cloud Sync"
            className="relative rounded-lg bg-slate-800 p-2 text-slate-200 transition-all duration-150 active:scale-95"
          >
            <Cloud size={17} className={syncing ? 'animate-pulse text-amber-400' : syncConfigured ? 'text-emerald-400' : ''} />
            {syncConfigured && !syncing && (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
            )}
          </button>

          {onToggleDark && (
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to night mode'}
              className="rounded-lg bg-slate-800 p-2 text-slate-200 transition-all duration-150 active:scale-95"
            >
              {darkMode ? <Sun size={17} className="text-amber-400" /> : <Moon size={17} />}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="rounded-lg bg-slate-800 p-2 text-slate-100 transition-all duration-150 active:scale-95"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Slide-Down Menu Drawer */}
      {menuOpen && (
        <>
          <div className="animate-fade-in fixed inset-0 top-14 z-30 bg-slate-900/50 backdrop-blur-[2px] lg:hidden" onClick={() => setMenuOpen(false)} />
          <nav
            aria-label="Mobile menu"
            className="animate-slide-down relative z-40 border-t border-slate-800 bg-slate-900 px-3 pb-4 pt-2 shadow-xl lg:hidden"
          >
            <div className="grid gap-1">
              {[
                { icon: FilePenLine, label: 'Costing Paper', active: view === 'paper', onClick: () => onView('paper') },
                { icon: FolderOpen, label: `Saved Costings (${savedCount})`, active: view === 'saved', onClick: () => onView('saved') },
                { icon: BookOpen, label: 'Item Library & Descriptions', onClick: onOpenLibrary },
                { icon: Building2, label: 'Client Directory', onClick: onOpenClients },
                { icon: Sigma, label: 'Formulas', onClick: onOpenFormulas },
                { icon: Cloud, label: 'Cloud Sync & Account', onClick: onOpenSync },
                { icon: darkMode ? Sun : Moon, label: darkMode ? 'Switch to Light Mode' : 'Switch to Night Mode', onClick: onToggleDark },
                ...(hasPasscode()
                  ? [{ icon: Lock, label: 'Lock App (Passcode)', onClick: () => window.dispatchEvent(new CustomEvent('costpad:lock')) }]
                  : []),
                { icon: Settings, label: 'Settings', onClick: onOpenSettings },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => runAndClose(item.onClick)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                      item.active ? 'bg-amber-500 text-slate-900' : 'text-slate-100 hover:bg-slate-800'
                    }`}
                  >
                    <Icon size={17} className={item.active ? 'text-slate-900' : 'text-amber-400'} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
