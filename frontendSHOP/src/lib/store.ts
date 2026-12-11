import { useSyncExternalStore } from "react";
import type { CartItem } from "./types";

// Tiny localStorage-backed stores: cart, favorites, recently viewed, recent searches.
function createStore<T>(key: string, initial: T) {
  let state = initial;
  let loaded = false;
  const listeners = new Set<() => void>();
  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = localStorage.getItem(key);
      if (raw) state = JSON.parse(raw) as T;
    } catch {
      /* ignore */
    }
  };
  const set = (next: T | ((p: T) => T)) => {
    load();
    state = typeof next === "function" ? (next as (p: T) => T)(state) : next;
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* ignore */
    }
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const get = () => {
    load();
    return state;
  };
  const use = () => useSyncExternalStore(subscribe, get, () => initial);
  return { get, set, use };
}

export const cartStore = createStore<CartItem[]>("bc_cart", []);
export const favStore = createStore<string[]>("bc_favs", []);
export const recentStore = createStore<string[]>("bc_recent", []);
export const searchStore = createStore<string[]>("bc_searches", []);
export const uiStore = createStore<{ cartOpen: boolean }>("bc_ui", { cartOpen: false });

export const sameLine = (a: CartItem, b: Omit<CartItem, "quantity">) =>
  a.shoeId === b.shoeId && a.colorId === b.colorId && a.size === b.size;

export function addToCart(item: CartItem, max: number) {
  cartStore.set((c) => {
    const ex = c.find((x) => sameLine(x, item));
    if (ex)
      return c.map((x) =>
        x === ex ? { ...x, quantity: Math.min(max, x.quantity + item.quantity) } : x,
      );
    return [...c, { ...item, quantity: Math.min(max, item.quantity) }];
  });
  uiStore.set({ cartOpen: true });
}
export const setQty = (line: Omit<CartItem, "quantity">, q: number) =>
  cartStore.set((c) =>
    q <= 0
      ? c.filter((x) => !sameLine(x, line))
      : c.map((x) => (sameLine(x, line) ? { ...x, quantity: q } : x)),
  );
export const toggleFav = (id: string) =>
  favStore.set((f) => (f.includes(id) ? f.filter((x) => x !== id) : [id, ...f]));
export const pushRecent = (id: string) =>
  recentStore.set((r) => [id, ...r.filter((x) => x !== id)].slice(0, 12));
export const pushSearch = (q: string) =>
  searchStore.set((r) => [q, ...r.filter((x) => x !== q)].slice(0, 6));
