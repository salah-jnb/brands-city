import { queryOptions, useQuery } from "@tanstack/react-query";
import { imageUrl, supabase } from "./supabase";
import type { Gender, PromoState, Shoe, ShoeColor } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

// La table shoe_images (galerie) vient de la migration 07 : tant qu'elle n'existe pas,
// on retombe sur la requête sans galerie.
let galleryAvailable = true;

const byNum = (a: any, b: any) => Number(a.id) - Number(b.id);

// Même règle que public.effective_price() côté base (migration 08) :
// price = prix promo, compare = prix normal ; hors fenêtre de dates, le prix normal s'applique.
export function promoOf(
  price: number,
  compare: number | null,
  start: string | null,
  end: string | null,
  now = Date.now(),
) {
  if (compare == null || compare <= price)
    return { price, compare: null, state: "none" as PromoState };
  if (start && new Date(start).getTime() > now)
    return { price: compare, compare: null, state: "scheduled" as PromoState };
  if (end && new Date(end).getTime() <= now)
    return { price: compare, compare: null, state: "ended" as PromoState };
  return { price, compare, state: "active" as PromoState };
}

export function mapShoe(row: any): Shoe {
  const id = String(row.id);
  const sizes: any[] = row.shoe_sizes ?? [];
  const gallery: any[] = [...(row.shoe_images ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );
  const colors: ShoeColor[] = [...(row.shoe_colors ?? [])].sort(byNum).map((c: any) => {
    const cid = String(c.id);
    const main = imageUrl(c.image_url) || imageUrl(row.image_url);
    const extra = gallery.filter((g) => String(g.color_id) === cid).map((g) => imageUrl(g.url));
    return {
      id: cid,
      shoe_id: id,
      color_name: c.color_name,
      color_code: c.color_code,
      image_url: main,
      images: [...new Set([main, ...extra].filter(Boolean))],
      sizes: sizes
        .filter((s) => String(s.color_id) === cid)
        .sort((a, b) => a.size - b.size)
        .map((s) => ({
          id: String(s.id),
          shoe_id: id,
          color_id: cid,
          size: s.size,
          quantity: s.quantity,
        })),
    };
  });
  // Images de galerie sans couleur : ajoutées à toutes les couleurs
  const shared = gallery.filter((g) => g.color_id == null).map((g) => imageUrl(g.url));
  if (shared.length) colors.forEach((c) => (c.images = [...new Set([...c.images, ...shared])]));

  const raw_price = Number(row.price);
  const raw_compare = row.compare_at_price != null ? Number(row.compare_at_price) : null;
  const promo = promoOf(
    raw_price,
    raw_compare,
    row.promo_starts_at ?? null,
    row.promo_ends_at ?? null,
  );

  return {
    id,
    name: row.name,
    brand: row.brand,
    price: promo.price,
    image_url: colors[0]?.image_url || imageUrl(row.image_url),
    is_original: !!row.is_original,
    compare_at_price: promo.compare,
    raw_price,
    raw_compare_at_price: raw_compare,
    promo_starts_at: row.promo_starts_at ?? null,
    promo_ends_at: row.promo_ends_at ?? null,
    promo_state: promo.state,
    description: row.description ?? null,
    category: row.category ?? null,
    gender: (row.gender as Gender) ?? null,
    is_new: !!row.is_new,
    is_featured: !!row.is_featured,
    created_at: row.created_at ?? "",
    colors,
  };
}

export async function fetchShoes(filter?: { id?: string }): Promise<Shoe[]> {
  const run = (withGallery: boolean) => {
    let q = supabase
      .from("shoes")
      .select(`*, shoe_colors(*), shoe_sizes(*)${withGallery ? ", shoe_images(*)" : ""}`)
      .order("id", { ascending: false });
    if (filter?.id) q = q.eq("id", filter.id);
    return q;
  };
  let res = await run(galleryAvailable);
  if (res.error && galleryAvailable) {
    galleryAvailable = false;
    res = await run(false);
  }
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? []).map(mapShoe);
}

export const shoesQuery = () =>
  queryOptions({ queryKey: ["shoes"], queryFn: () => fetchShoes(), staleTime: 60_000 });

export const shoeQuery = (id: string) =>
  queryOptions({
    queryKey: ["shoe", id],
    queryFn: async () => (/^\d+$/.test(id) ? ((await fetchShoes({ id }))[0] ?? null) : null),
    staleTime: 30_000,
  });

export const useShoes = () => useQuery(shoesQuery()).data ?? [];

export const CATEGORIES: { slug: string; label: string }[] = [
  { slug: "sneakers", label: "Sneakers" },
  { slug: "running", label: "Running" },
  { slug: "basket", label: "Basket" },
  { slug: "sandales", label: "Sandales & claquettes" },
];
export const ALL_SIZES = [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46];

export const brandsOf = (shoes: Shoe[]) => [...new Set(shoes.map((s) => s.brand))].sort();
export const useBrands = () => brandsOf(useShoes());

// Catégories qui ont au moins un produit (ou toutes si aucun produit n'est encore classé).
export function useCategories() {
  const shoes = useShoes();
  const used = new Set(shoes.map((s) => s.category).filter(Boolean));
  return used.size ? CATEGORIES.filter((c) => used.has(c.slug)) : [];
}

export const slugBrand = (b: string) =>
  b
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const brandFromSlug = (shoes: Shoe[], slug: string) =>
  brandsOf(shoes).find((b) => slugBrand(b) === slug) ?? null;

export function findLine(shoes: Shoe[], shoeId: string, colorId: string, size: number) {
  const shoe = shoes.find((s) => s.id === shoeId);
  const color = shoe?.colors.find((c) => c.id === colorId);
  const sz = color?.sizes.find((x) => x.size === size);
  return shoe && color ? { shoe, color, stock: sz?.quantity ?? 0 } : null;
}

// Commande sans compte : RPC atomique côté Postgres (vérifie et décrémente le stock).
export async function createGuestOrder(p: {
  p_name: string;
  p_phone: string;
  p_address: string;
  p_note: string;
  p_items: { shoeId: string; colorId: string; size: number; quantity: number }[];
  p_promo_code?: string | undefined;
}): Promise<string> {
  const { p_promo_code, ...rest } = p;
  const { data, error } = await supabase.rpc("create_guest_order", {
    ...rest,
    // Paramètre envoyé seulement s'il y a un code : compatible avec une base sans migration 08
    ...(p_promo_code ? { p_promo_code } : {}),
    p_items: p.p_items.map((i) => ({
      shoeId: Number(i.shoeId),
      colorId: Number(i.colorId),
      size: i.size,
      quantity: i.quantity,
    })),
  });
  if (error) throw new Error(error.message);
  return String(data);
}

// Vérifie un code promo (RPC check_promo_code, migration 08). Le serveur recalcule tout à la commande.
export async function checkPromoCode(
  code: string,
  subtotal: number,
): Promise<{ code: string; discount: number }> {
  const { data, error } = await supabase.rpc("check_promo_code", {
    p_code: code,
    p_subtotal: subtotal,
  });
  if (error)
    throw new Error(
      error.code === "PGRST202" ? "Les codes promo ne sont pas encore activés" : error.message,
    );
  const r = data as { valid: boolean; code?: string; discount?: number; message?: string };
  if (!r.valid) throw new Error(r.message ?? "Code promo invalide");
  return { code: r.code ?? code.toUpperCase(), discount: Number(r.discount ?? 0) };
}
