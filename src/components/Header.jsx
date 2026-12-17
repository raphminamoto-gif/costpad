import { BookOpen, Building2, Cloud, FilePenLine, FolderOpen, Settings, Sigma, Smartphone } from 'lucide-react';

const Tab = ({ active, onClick, icon: Icon, label, badge, testId }) => (
  <button
    onClick={onClick}
    data-testid={testId}
    aria-current={active ? 'page' : undefined}
    title={label}
    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-semibold transition-colors sm:px-3 ${
      active ? 'bg-amber-500 text-slate-900' : 'text-slate-200 hover:bg-slate-700'
    }`}
  >
    <Icon size={16} aria-hidden />
    <span className="sr-only sm:not-sr-only">{label}</span>
    {badge !== undefined && (
      <span className={`rounded-full px-1.5 text-xs font-bold ${active ? 'bg-slate-900 text-amber-400' : 'bg-slate-700 text-slate-100'}`}>{badge}</span>
    )}
  </button>
);

export default function Header({ view, onView, savedCount, syncConfigured, syncing, onOpenSync, onOpenLibrary, onOpenClients, onOpenFormulas, onOpenSettings }) {
  return (
    <header
      className="no-print sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-1.5 px-2.5 py-2 sm:gap-2 sm:px-6">
        <div className="flex shrink-0 items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-amber-500 text-slate-900"><Smartphone size={18} /></div>
          <span className="text-sm font-extrabold tracking-tight sm:text-base">CostPad</span>
        </div>
        <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Main">
          <Tab testId="nav-paper" active={view === 'paper'} onClick={() => onView('paper')} icon={FilePenLine} label="Costing paper" />
          <Tab testId="nav-saved" active={view === 'saved'} onClick={() => onView('saved')} icon={FolderOpen} label="Saved costings" badge={savedCount} />
          <Tab testId="nav-library" active={false} onClick={onOpenLibrary} icon={BookOpen} label="Item Library" />
          <Tab testId="nav-clients" active={false} onClick={onOpenClients} icon={Building2} label="Client Directory" />
          <Tab testId="nav-formulas" active={false} onClick={onOpenFormulas} icon={Sigma} label="Formulas" />
          <button
            onClick={onOpenSync}
            aria-label="Cloud Sync"
            title={syncConfigured ? 'Cloud Sync (connected)' : 'Cloud Sync (setup)'}
            className="relative rounded-md p-2 text-slate-200 hover:bg-slate-700"
          >
            <Cloud size={18} className={syncing ? 'animate-pulse text-amber-400' : syncConfigured ? 'text-emerald-400' : ''} />
            {syncConfigured && !syncing && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-400" />
            )}
          </button>
          <button
            onClick={onOpenSettings}
            aria-label="Settings"
            title="Settings"
            className="rounded-md p-2 text-slate-200 hover:bg-slate-700"
          >
            <Settings size={18} />
          </button>
        </nav>
      </div>
    </header>
  );
}
