// Mirrors the existing Supabase schema (shoes, shoe_colors, shoe_sizes, shoe_images).
export type Gender = "homme" | "femme" | "unisexe" | "enfant";

export interface ShoeSize {
  id: string;
  shoe_id: string;
  color_id: string;
  size: number;
  quantity: number;
}

export interface ShoeColor {
  id: string;
  shoe_id: string;
  color_name: string;
  color_code: string;
  image_url: string;
  images: string[];
  sizes: ShoeSize[];
}

export type PromoState = "none" | "active" | "scheduled" | "ended";

export interface Shoe {
  id: string;
  name: string;
  brand: string;
  /** Prix payé aujourd'hui (promo appliquée si elle est en cours). */
  price: number;
  image_url: string;
  is_original: boolean;
  /** Prix barré affiché, seulement quand une promo est en cours. */
  compare_at_price: number | null;
  /** Valeurs brutes en base (pour l'admin). */
  raw_price: number;
  raw_compare_at_price: number | null;
  promo_starts_at: string | null;
  promo_ends_at: string | null;
  promo_state: PromoState;
  description: string | null;
  category: string | null;
  gender: Gender | null;
  is_new: boolean;
  is_featured: boolean;
  created_at: string;
  colors: ShoeColor[];
}

export interface CartItem {
  shoeId: string;
  colorId: string;
  size: number;
  quantity: number;
}
