'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export interface BasketItem {
  id: string;
  qty: string;
  note: string;
}

interface StoreContextType {
  basket: BasketItem[];
  inBasket: (id: string) => boolean;
  addToBasket: (id: string) => void;
  removeFromBasket: (id: string) => void;
  updateBasket: (id: string, patch: Partial<BasketItem>) => void;
  clearBasket: () => void;
}

const StoreContext = createContext<StoreContextType | null>(null);

const STORAGE_KEY = 'stoneclub.basket.v1';

// Read the persisted basket on first render only (client-side; SSR has no
// localStorage, so this always starts empty on the server and hydrates once
// mounted — matches how the rest of the app already treats client-only state).
function readStoredBasket(): BasketItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is BasketItem =>
        x && typeof x.id === 'string' && typeof x.qty === 'string' && typeof x.note === 'string'
    );
  } catch {
    return [];
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  // Start empty so the server-rendered markup and the client's first render
  // match exactly (Next.js SSRs this 'use client' component too — reading
  // localStorage in the initializer here would mismatch server vs. client
  // and trigger a hydration warning). The stored basket is loaded right
  // after mount instead, in the effect below.
  const [basket, setBasket] = useState<BasketItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setBasket(readStoredBasket());
    setHydrated(true);
  }, []);

  // Persist on every change (add/remove/qty/note edits) so a refresh keeps
  // the customer's selections instead of losing them (see TODO 2.1). Skip
  // the very first run, before hydration has loaded the stored value —
  // otherwise it would overwrite the stored basket with `[]`.
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(basket));
    } catch {
      // Storage may be unavailable (private browsing, quota) — losing
      // persistence here is non-fatal, the basket still works in-memory.
    }
  }, [basket, hydrated]);

  const inBasket = (id: string) => basket.some(b => b.id === id);

  const addToBasket = (id: string) =>
    setBasket(b => b.some(x => x.id === id) ? b : [...b, { id, qty: '50–200 sqm', note: '' }]);

  const removeFromBasket = (id: string) =>
    setBasket(b => b.filter(x => x.id !== id));

  const updateBasket = (id: string, patch: Partial<BasketItem>) =>
    setBasket(b => b.map(x => x.id === id ? { ...x, ...patch } : x));

  const clearBasket = () => setBasket([]);

  return (
    <StoreContext.Provider value={{ basket, inBasket, addToBasket, removeFromBasket, updateBasket, clearBasket }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}

export const QTY_OPTS = [
  'Under 50 sqm',
  '50–200 sqm',
  '200–500 sqm',
  '500–1,000 sqm',
  'Over 1,000 sqm',
];
