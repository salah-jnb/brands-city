import type { Shoe, ShoeColor } from "./types";

export const formatDT = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} DT`;

export const discountPct = (s: Pick<Shoe, "price" | "compare_at_price">) =>
  s.compare_at_price && s.compare_at_price > s.price
    ? Math.round((1 - s.price / s.compare_at_price) * 100)
    : 0;

export const colorStock = (c: ShoeColor) => c.sizes.reduce((a, s) => a + s.quantity, 0);
export const totalStock = (s: Shoe) => s.colors.reduce((a, c) => a + colorStock(c), 0);

// Réglages de la boutique (téléphone, réseaux, livraison) : voir lib/site.ts (useShop).

// Compte à rebours lisible d'une promo : "2 j 5 h", "3 h 12 min"
export function timeLeft(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return null;
  const m = Math.floor(ms / 60000),
    h = Math.floor(m / 60),
    d = Math.floor(h / 24);
  if (d >= 1) return `${d} j ${h % 24} h`;
  if (h >= 1) return `${h} h ${m % 60} min`;
  return `${Math.max(1, m)} min`;
}

export const GOUVERNORATS = [
  "Ariana",
  "Béja",
  "Ben Arous",
  "Bizerte",
  "Gabès",
  "Gafsa",
  "Jendouba",
  "Kairouan",
  "Kasserine",
  "Kébili",
  "Le Kef",
  "Mahdia",
  "La Manouba",
  "Médenine",
  "Monastir",
  "Nabeul",
  "Sfax",
  "Sidi Bouzid",
  "Siliana",
  "Sousse",
  "Tataouine",
  "Tozeur",
  "Tunis",
  "Zaghouan",
];

export const isTunisianPhone = (v: string) => /^[2-9]\d{7}$/.test(v.replace(/\s/g, ""));
