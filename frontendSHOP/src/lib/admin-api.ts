import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  STORAGE_BUCKET,
  STORAGE_PUBLIC_PREFIX,
  imageUrl,
  storagePathFromUrl,
  supabase,
} from "./supabase";
import { compressImage } from "./image";
import { fetchShoes } from "./catalog";

/* eslint-disable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------- Auth
export type AdminAuth =
  | { state: "loading" }
  | { state: "anon" }
  | { state: "forbidden"; email: string }
  | { state: "admin"; email: string; session: Session };

async function resolve(session: Session | null): Promise<AdminAuth> {
  if (!session) return { state: "anon" };
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();
  const email = session.user.email ?? "";
  return data?.role === "Admin"
    ? { state: "admin", email, session }
    : { state: "forbidden", email };
}

export function useAdminAuth(): AdminAuth {
  const [auth, setAuth] = useState<AdminAuth>({ state: "loading" });
  useEffect(() => {
    let alive = true;
    supabase.auth
      .getSession()
      .then(async ({ data }) => alive && setAuth(await resolve(data.session)));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        resolve(session).then((a) => alive && setAuth(a));
      }
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return auth;
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error("Email ou mot de passe incorrect");
}
export const signOut = () => supabase.auth.signOut();

// ---------------------------------------------------------------- Commandes
export type OrderStatus = "Pending" | "Confirmed" | "Shipped" | "Delivered" | "Cancelled";
export const STATUSES: { v: OrderStatus; l: string; tone: string }[] = [
  { v: "Pending", l: "En attente", tone: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  { v: "Confirmed", l: "Confirmée", tone: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  { v: "Shipped", l: "Expédiée", tone: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  { v: "Delivered", l: "Livrée", tone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  { v: "Cancelled", l: "Annulée", tone: "bg-zinc-500/15 text-zinc-500" },
];
export const statusOf = (s: OrderStatus) => STATUSES.find((x) => x.v === s) ?? STATUSES[0]!;

export interface OrderItem {
  shoeId: string;
  name: string;
  brand: string;
  colorName: string;
  image: string;
  size: number;
  quantity: number;
  price: number;
}
export interface Order {
  id: string;
  date: string;
  status: OrderStatus;
  total: number;
  subtotal: number | null;
  discount: number;
  shipping: number;
  promoCode: string | null;
  name: string;
  phone: string;
  address: string;
  note: string;
  userId: string | null;
  items: OrderItem[];
}

const ORDER_SELECT =
  "*, order_items(*, shoes(name, brand, image_url), shoe_colors(color_name, image_url))";

const mapOrder = (r: any): Order => ({
  id: String(r.id),
  date: r.order_date,
  status: r.status,
  total: Number(r.total_amount),
  subtotal: r.subtotal != null ? Number(r.subtotal) : null,
  discount: Number(r.discount_amount ?? 0),
  shipping: Number(r.shipping_fee ?? 0),
  promoCode: r.promo_code ?? null,
  name: r.customer_name ?? "Client en ligne",
  phone: r.customer_phone ?? "",
  address: r.customer_address ?? "",
  note: r.customer_note ?? "",
  userId: r.user_id ?? null,
  items: (r.order_items ?? []).map((i: any) => ({
    shoeId: String(i.shoe_id),
    name: i.shoes?.name ?? "Produit supprimé",
    brand: i.shoes?.brand ?? "",
    colorName: i.shoe_colors?.color_name ?? "",
    image: imageUrl(i.shoe_colors?.image_url ?? i.shoes?.image_url),
    size: i.size,
    quantity: i.quantity,
    price: Number(i.price),
  })),
});

export const ordersQueryKey = ["admin", "orders"] as const;
export const shoesAdminKey = ["shoes"] as const;

export async function fetchOrders(): Promise<Order[]> {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .order("order_date", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(mapOrder);
}

export async function updateOrderStatus(id: string, status: OrderStatus) {
  // Migration 07 : RPC qui remet le stock en cas d'annulation (et le reprend si on ré-active).
  const rpc = await supabase.rpc("admin_set_order_status", {
    p_order_id: Number(id),
    p_status: status,
  });
  if (!rpc.error) return;
  if (rpc.error.code !== "PGRST202") throw new Error(rpc.error.message);
  const { data, error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Modification refusée");
}

// ---------------------------------------------------------------- Produits
export const adminShoes = () => fetchShoes();

// La migration 07 ajoute les champs enrichis : on détecte leur présence pour adapter le formulaire.
let extendedCache: boolean | null = null;
export async function hasExtendedSchema(): Promise<boolean> {
  if (extendedCache !== null) return extendedCache;
  const { error } = await supabase.from("shoes").select("compare_at_price, is_featured").limit(1);
  extendedCache = !error;
  return extendedCache;
}
let galleryCache: boolean | null = null;
export async function hasGallery(): Promise<boolean> {
  if (galleryCache !== null) return galleryCache;
  const { error } = await supabase.from("shoe_images").select("id").limit(1);
  galleryCache = !error;
  return galleryCache;
}

export interface ShoeInput {
  name: string;
  brand: string;
  price: number;
  is_original: boolean;
  compare_at_price?: number | null;
  description?: string | null;
  category?: string | null;
  gender?: string | null;
  is_new?: boolean;
  is_featured?: boolean;
  promo_starts_at?: string | null;
  promo_ends_at?: string | null;
}

// Migration 08 : dates de promo, codes promo, contenu du site
let promoCache: boolean | null = null;
export async function hasPromoSchema(): Promise<boolean> {
  if (promoCache !== null) return promoCache;
  const { error } = await supabase.from("shoes").select("promo_ends_at").limit(1);
  promoCache = !error;
  return promoCache;
}

async function cleanInput(input: Partial<ShoeInput>) {
  const ext = await hasExtendedSchema();
  const out: Record<string, unknown> = {};
  const base = ["name", "brand", "price", "is_original"] as const;
  const extra = [
    "compare_at_price",
    "description",
    "category",
    "gender",
    "is_new",
    "is_featured",
  ] as const;
  for (const k of base) if (input[k] !== undefined) out[k] = input[k];
  if (await hasPromoSchema())
    for (const k of ["promo_starts_at", "promo_ends_at"] as const)
      if (input[k] !== undefined) out[k] = input[k] || null;
  if (ext)
    for (const k of extra) if (input[k] !== undefined) out[k] = input[k] === "" ? null : input[k];
  return out;
}

export async function createShoe(input: ShoeInput): Promise<string> {
  const { data, error } = await supabase
    .from("shoes")
    .insert(await cleanInput(input))
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return String(data.id);
}

export async function updateShoe(id: string, input: Partial<ShoeInput>) {
  const { data, error } = await supabase
    .from("shoes")
    .update(await cleanInput(input))
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Modification refusée");
}

export async function deleteShoe(id: string) {
  const { data: row } = await supabase
    .from("shoes")
    .select("image_url, shoe_colors(image_url)")
    .eq("id", id)
    .maybeSingle();
  let gallery: string[] = [];
  if (await hasGallery()) {
    const { data } = await supabase.from("shoe_images").select("url").eq("shoe_id", id);
    gallery = (data ?? []).map((g) => g.url);
  }
  const { error } = await supabase.from("shoes").delete().eq("id", id);
  if (error) throw new Error(error.message);
  const urls = [
    row?.image_url,
    ...((row?.shoe_colors as { image_url: string | null }[] | undefined) ?? []).map(
      (c) => c.image_url,
    ),
    ...gallery,
  ];
  await removeFromStorage(urls);
}

async function removeFromStorage(urls: (string | null | undefined)[]) {
  const paths = [
    ...new Set(
      urls
        .filter(
          (u): u is string => !!u && (u.startsWith(STORAGE_PUBLIC_PREFIX) || !/^https?:/.test(u)),
        )
        .map((u) => storagePathFromUrl(u)!),
    ),
  ];
  if (paths.length) await supabase.storage.from(STORAGE_BUCKET).remove(paths);
}

export async function uploadImage(original: File, label = "image"): Promise<string> {
  const file = await compressImage(original);
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const slug =
    label
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "image";
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const path = `images/${slug}_${stamp}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { contentType: file.type || undefined, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function addColor(
  shoeId: string,
  input: { name: string; code: string; image: string; sizes: number[] },
) {
  const { data, error } = await supabase
    .from("shoe_colors")
    .insert({
      shoe_id: Number(shoeId),
      color_name: input.name,
      color_code: input.code,
      image_url: input.image,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  if (input.sizes.length) {
    const { error: e2 } = await supabase.from("shoe_sizes").insert(
      input.sizes.map((size) => ({
        shoe_id: Number(shoeId),
        color_id: data.id,
        size,
        quantity: 0,
      })),
    );
    if (e2) {
      await supabase.from("shoe_colors").delete().eq("id", data.id);
      throw new Error(e2.message);
    }
  }
  await supabase
    .from("shoes")
    .update({ image_url: input.image })
    .eq("id", shoeId)
    .is("image_url", null);
  return String(data.id);
}

export async function updateColor(
  colorId: string,
  patch: { color_name?: string; color_code?: string; image_url?: string },
  oldImage?: string,
) {
  const { error } = await supabase.from("shoe_colors").update(patch).eq("id", colorId);
  if (error) throw new Error(error.message);
  if (patch.image_url && oldImage && oldImage !== patch.image_url)
    await removeFromStorage([oldImage]);
}

export async function deleteColor(shoeId: string, colorId: string) {
  const { data: c } = await supabase
    .from("shoe_colors")
    .select("image_url")
    .eq("id", colorId)
    .maybeSingle();
  let gallery: string[] = [];
  if (await hasGallery()) {
    const { data } = await supabase.from("shoe_images").select("url").eq("color_id", colorId);
    gallery = (data ?? []).map((g) => g.url);
  }
  const { error } = await supabase
    .from("shoe_colors")
    .delete()
    .eq("id", colorId)
    .eq("shoe_id", shoeId);
  if (error) throw new Error(error.message);
  await removeFromStorage([c?.image_url, ...gallery]);
}

export async function addGalleryImage(
  shoeId: string,
  colorId: string,
  url: string,
  position: number,
) {
  const { error } = await supabase
    .from("shoe_images")
    .insert({ shoe_id: Number(shoeId), color_id: Number(colorId), url, position });
  if (error) throw new Error(error.message);
}
export async function deleteGalleryImage(url: string) {
  const { error } = await supabase.from("shoe_images").delete().eq("url", url);
  if (error) throw new Error(error.message);
  await removeFromStorage([url]);
}

// Matrice de stock : upsert (couleur, taille) → quantité ; suppression des tailles retirées.
export async function saveStock(
  shoeId: string,
  rows: { colorId: string; size: number; quantity: number }[],
  removedSizes: number[],
) {
  if (rows.length) {
    const { error } = await supabase.from("shoe_sizes").upsert(
      rows.map((r) => ({
        shoe_id: Number(shoeId),
        color_id: Number(r.colorId),
        size: r.size,
        quantity: Math.max(0, Math.floor(r.quantity)),
      })),
      { onConflict: "color_id,size" },
    );
    if (error) throw new Error(error.message);
  }
  if (removedSizes.length) {
    const { error } = await supabase
      .from("shoe_sizes")
      .delete()
      .eq("shoe_id", shoeId)
      .in("size", removedSizes);
    if (error) throw new Error(error.message);
  }
}

export async function setSizeQuantity(sizeId: string, quantity: number) {
  const { error } = await supabase
    .from("shoe_sizes")
    .update({ quantity: Math.max(0, Math.floor(quantity)) })
    .eq("id", sizeId);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------- Push
export const pushApi = {
  async save(sub: PushSubscription, userId: string) {
    const j = sub.toJSON();
    if (!j.endpoint || !j.keys?.["p256dh"] || !j.keys?.["auth"])
      throw new Error("Abonnement invalide");
    const { error } = await supabase
      .from("push_subscriptions")
      .upsert(
        { user_id: userId, endpoint: j.endpoint, p256dh: j.keys["p256dh"], auth: j.keys["auth"] },
        { onConflict: "endpoint" },
      );
    if (error) throw new Error(error.message);
  },
  async remove(endpoint: string) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  },
};

// ---------------------------------------------------------------- Codes promo
export interface PromoCode {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  min_subtotal: number;
  starts_at: string | null;
  ends_at: string | null;
  max_uses: number | null;
  uses: number;
  active: boolean;
}
export type PromoCodeInput = Omit<PromoCode, "id" | "uses">;

export async function fetchPromoCodes(): Promise<PromoCode[]> {
  const { data, error } = await supabase
    .from("promo_codes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r: any) => ({
    ...r,
    id: String(r.id),
    value: Number(r.value),
    min_subtotal: Number(r.min_subtotal),
  }));
}

const promoError = (m: string) =>
  m.includes("duplicate key")
    ? "Ce code existe déjà"
    : m.includes("promo_codes_code_check")
      ? "Code : 3 à 30 caractères"
      : m;

export async function savePromoCode(input: PromoCodeInput, id?: string) {
  const row = { ...input, code: input.code.trim().toUpperCase() };
  const { error } = id
    ? await supabase.from("promo_codes").update(row).eq("id", id)
    : await supabase.from("promo_codes").insert(row);
  if (error) throw new Error(promoError(error.message));
}

export async function deletePromoCode(id: string) {
  const { error } = await supabase.from("promo_codes").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
