import { createContext, useContext, useMemo } from 'react';
import { fmtMoney, symbolFor } from '../lib/format.js';
import { resolveFormulas } from '../lib/formulaDefs.js';

const AppContext = createContext(null);

export function AppProvider({ settings, library, clients = [], descriptions = [], onAddDescription, children }) {
  const value = useMemo(() => {
    const symbol = symbolFor(settings.currency);
    return {
      settings,
      library,
      clients,
      descriptions,
      onAddDescription,
      symbol,
      // Excel defaults + any overrides saved on the Formulas screen
      formulas: resolveFormulas(settings.formulas),
      money: (n) => fmtMoney(n, symbol),
    };
  }, [settings, library, clients, descriptions, onAddDescription]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
