'use client';

import { createContext, createElement, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { CART_EVENT, CART_KEY, addCartLine, readCart, removeCartLine, type CartLine } from '../../lib/cart/store';

type CartApi = {
  lines: CartLine[];
  has: (id: string) => boolean;
  add: (line: CartLine) => void;
  remove: (id: string) => void;
};

const CartContext = createContext<CartApi | null>(null);

function subscribe(onStoreChange: () => void) {
  window.addEventListener(CART_EVENT, onStoreChange);
  window.addEventListener('storage', onStoreChange);
  return () => {
    window.removeEventListener(CART_EVENT, onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}

function snapshot() {
  try {
    return localStorage.getItem(CART_KEY) ?? '';
  } catch {
    return '';
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, snapshot, () => '');
  const lines = useMemo(() => readCart(raw || null), [raw]);
  const api = useMemo<CartApi>(() => ({
    lines,
    has: (id) => lines.some((line) => line.id === id),
    add: addCartLine,
    remove: removeCartLine,
  }), [lines]);
  return createElement(CartContext.Provider, { value: api }, children);
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart must be used within CartProvider');
  return cart;
}
