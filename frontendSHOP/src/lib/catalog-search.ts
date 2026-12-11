import { z } from "zod";
import type { Shoe } from "./types";
import { colorStock } from "./format";

export const catalogSearch = z.object({
  sort: z.string().default("new").catch("new"),
  marques: z.array(z.string()).default([]).catch([]),
  tailles: z.array(z.number()).default([]).catch([]),
  couleurs: z.array(z.string()).default([]).catch([]),
  min: z.number().optional().catch(undefined),
  max: z.number().optional().catch(undefined),
  genre: z.string().optional().catch(undefined),
  promo: z.boolean().optional().catch(undefined),
  stock: z.boolean().optional().catch(undefined),
  page: z.number().default(1).catch(1),
});
// Valeurs par défaut retirées de l'URL (stripSearchParams)
export const SEARCH_DEFAULTS = {
  sort: "new",
  marques: [] as string[],
  tailles: [] as number[],
  couleurs: [] as string[],
  page: 1,
};
export type CatalogSearch = z.infer<typeof catalogSearch>;

export function applyFilters(
  shoes: Shoe[],
  s: CatalogSearch,
  fixed: { category?: string; brand?: string },
) {
  let r = shoes.filter((x) => {
    if (fixed.category && x.category !== fixed.category) return false;
    if (fixed.brand && x.brand !== fixed.brand) return false;
    if (s.marques.length && !s.marques.includes(x.brand)) return false;
    if (s.genre && x.gender && x.gender !== s.genre && x.gender !== "unisexe") return false;
    if (s.promo && !(x.compare_at_price && x.compare_at_price > x.price)) return false;
    if (s.min !== undefined && x.price < s.min) return false;
    if (s.max !== undefined && x.price > s.max) return false;
    const colors = s.couleurs.length
      ? x.colors.filter((c) => s.couleurs.includes(c.color_code))
      : x.colors;
    if (!colors.length) return false;
    if (
      s.tailles.length &&
      !colors.some((c) => c.sizes.some((z) => s.tailles.includes(z.size) && z.quantity > 0))
    )
      return false;
    if (s.stock && !colors.some((c) => colorStock(c) > 0)) return false;
    return true;
  });
  r = [...r].sort((a, b) => {
    if (s.sort === "asc") return a.price - b.price;
    if (s.sort === "desc") return b.price - a.price;
    if (s.sort === "promo")
      return (
        (b.compare_at_price ? 1 - b.price / b.compare_at_price : 0) -
        (a.compare_at_price ? 1 - a.price / a.compare_at_price : 0)
      );
    return b.created_at.localeCompare(a.created_at) || Number(b.id) - Number(a.id);
  });
  return r;
}
