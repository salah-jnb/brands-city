import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

// Contenu et réglages éditables depuis /admin/contenu et /admin/parametres
// (table site_content, migration 08). Les valeurs ci-dessous servent de repli.

export interface ShopSettings {
  phone: string; // affiché, ex. "24 123 875"
  whatsapp: string; // chiffres internationaux, ex. "21624123875"
  facebook: string;
  instagram: string;
  tiktok: string;
  maps: string;
  freeShippingThreshold: number; // 0 = jamais gratuit
  shippingFee: number; // 0 = toujours gratuit
}

export interface HeroSlide {
  image: string;
  kicker: string;
  title: string; // retour à la ligne avec "\n"
  ctaLabel: string;
  ctaLink: string; // chemin interne, ex. "/boutique?promo=true"
}

export interface Campaign {
  enabled: boolean;
  kicker: string;
  title: string;
  text: string;
  ctaLabel: string;
  ctaLink: string;
  image: string; // vide = produit en vedette
}

export interface SiteContent {
  settings: ShopSettings;
  announcement: string[];
  hero: HeroSlide[]; // vide = diapositives automatiques
  campaign: Campaign;
}

export const DEFAULT_SITE: SiteContent = {
  settings: {
    phone: "24 123 875",
    whatsapp: "21624123875",
    facebook: "https://www.facebook.com/share/1EQMiuoUuG/",
    instagram: "https://www.instagram.com/brands.city.sneakers",
    tiktok: "https://www.tiktok.com/@brands.city1",
    maps: "https://www.google.com/maps/search/?api=1&query=Brands+City+Tunisie",
    freeShippingThreshold: 300,
    shippingFee: 0,
  },
  announcement: [
    "Paiement à la livraison partout en Tunisie",
    "Livraison 24–72h",
    "Produits 100 % originaux",
    "Échange sous 7 jours",
  ],
  hero: [],
  campaign: {
    enabled: true,
    kicker: "Brands City",
    title: "100 %\noriginal.",
    text: "Chaque paire est authentique et livrée dans sa boîte d'origine. Tu vérifies, tu essaies, puis tu paies au livreur.",
    ctaLabel: "Explorer la boutique",
    ctaLink: "/boutique",
    image: "",
  },
};

export type SiteKey = keyof SiteContent;

let tableAvailable = true;

export async function fetchSite(): Promise<SiteContent & { available: boolean }> {
  if (!tableAvailable) return { ...DEFAULT_SITE, available: false };
  const { data, error } = await supabase.from("site_content").select("key, value");
  if (error) {
    tableAvailable = false;
    return { ...DEFAULT_SITE, available: false };
  }
  const rows = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  return {
    settings: { ...DEFAULT_SITE.settings, ...(rows["settings"] ?? {}) },
    announcement: Array.isArray(rows["announcement"])
      ? rows["announcement"]
      : DEFAULT_SITE.announcement,
    hero: Array.isArray(rows["hero"]) ? rows["hero"] : DEFAULT_SITE.hero,
    campaign: { ...DEFAULT_SITE.campaign, ...(rows["campaign"] ?? {}) },
    available: true,
  };
}

export const siteQuery = () =>
  queryOptions({ queryKey: ["site"], queryFn: fetchSite, staleTime: 5 * 60_000 });

export const useSite = () => useQuery(siteQuery()).data ?? { ...DEFAULT_SITE, available: false };
export const useShop = () => useSite().settings;

export async function saveSite<K extends SiteKey>(key: K, value: SiteContent[K]) {
  const { error } = await supabase
    .from("site_content")
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(error.message);
}

// Frais de livraison (même règle que private.shipping_fee côté base)
export const shippingFor = (amount: number, s: ShopSettings) =>
  s.freeShippingThreshold > 0 && amount >= s.freeShippingThreshold ? 0 : s.shippingFee;

export const telHref = (phone: string) => `tel:+216${phone.replace(/\D/g, "").slice(-8)}`;
export const waHref = (s: ShopSettings, text: string) =>
  `https://wa.me/${s.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

// Phrase de livraison selon les réglages
export function shippingText(s: ShopSettings) {
  const dt = (n: number) => `${Math.round(n)} DT`;
  if (s.shippingFee <= 0) return "La livraison est offerte.";
  if (s.freeShippingThreshold > 0)
    return `Frais de livraison : ${dt(s.shippingFee)}, offerts dès ${dt(s.freeShippingThreshold)} d'achat.`;
  return `Frais de livraison : ${dt(s.shippingFee)}.`;
}
