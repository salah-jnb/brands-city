import { CATEGORIES } from "./catalog";
import { IMG } from "./images";
import { colorStock } from "./format";
import { DEFAULT_SITE, type ShopSettings } from "./site";
import type { Shoe } from "./types";

// Référencement : URL publique, balises de partage et données structurées (schema.org).
// Domaine définitif : définir VITE_SITE_URL (ex. https://brandscity.tn) dans l'hébergeur.

export const SITE_URL = (
  (import.meta.env.VITE_SITE_URL as string | undefined) || "https://brands-city.vercel.app"
).replace(/\/$/, "");
export const SITE_NAME = "Brands City";

export const absUrl = (path: string) =>
  /^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;

export const DEFAULT_IMAGE = absUrl(IMG.hero);

/** Coupe proprement un texte pour une meta description (~155 caractères). */
export function clip(text: string, max = 155) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : cut.length)}…`;
}

type Meta = Record<string, unknown>;

/** Titre, description, URL canonique, Open Graph et Twitter pour une page publique. */
export function seo(p: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  imageAlt?: string;
  type?: "website" | "product";
  noindex?: boolean;
  jsonLd?: object[];
}) {
  const url = absUrl(p.path);
  const image = p.image ? absUrl(p.image) : DEFAULT_IMAGE;
  const meta: Meta[] = [
    { title: p.title },
    { name: "description", content: p.description },
    {
      name: "robots",
      content: p.noindex
        ? "noindex, follow"
        : "index, follow, max-image-preview:large, max-snippet:-1",
    },
    { property: "og:title", content: p.title },
    { property: "og:description", content: p.description },
    { property: "og:url", content: url },
    { property: "og:type", content: p.type ?? "website" },
    { property: "og:image", content: image },
    { property: "og:image:alt", content: p.imageAlt ?? p.title },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: p.title },
    { name: "twitter:description", content: p.description },
    { name: "twitter:image", content: image },
    ...(p.jsonLd ?? []).map((j) => ({ "script:ld+json": j })),
  ];
  return { meta, links: [{ rel: "canonical", href: url }] };
}

export const sameAs = (s: ShopSettings) =>
  [s.facebook, s.instagram, s.tiktok].filter((u) => /^https?:\/\//.test(u));

export function organizationLd(s: ShopSettings = DEFAULT_SITE.settings) {
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: absUrl("/icons/icon-512.png"),
    image: DEFAULT_IMAGE,
    description:
      "Boutique de sneakers en Tunisie : Nike, Adidas, New Balance… Livraison dans les 24 gouvernorats, paiement à la livraison.",
    telephone: `+216${s.phone.replace(/\D/g, "").slice(-8)}`,
    areaServed: { "@type": "Country", name: "Tunisie" },
    currenciesAccepted: "TND",
    paymentAccepted: "Espèces à la livraison",
    sameAs: sameAs(s),
    contactPoint: {
      "@type": "ContactPoint",
      telephone: `+216${s.phone.replace(/\D/g, "").slice(-8)}`,
      contactType: "customer service",
      areaServed: "TN",
      availableLanguage: ["French"],
    },
  };
}

export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    inLanguage: "fr-TN",
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absUrl(it.path),
    })),
  };
}

const GENDER: Record<string, string> = {
  homme: "male",
  femme: "female",
  unisexe: "unisex",
};

/** Fiche produit pour les résultats enrichis Google (prix, stock, livraison, échanges). */
export function productLd(shoe: Shoe, s: ShopSettings) {
  const url = absUrl(`/produit/${shoe.id}`);
  const images = [
    ...new Set(
      [shoe.image_url, ...shoe.colors.flatMap((c) => [c.image_url, ...(c.images ?? [])])].filter(
        Boolean,
      ),
    ),
  ].slice(0, 10);
  const inStock = shoe.colors.some((c) => colorStock(c) > 0);
  const sizes = [...new Set(shoe.colors.flatMap((c) => c.sizes.map((z) => String(z.size))))];
  const fee =
    s.freeShippingThreshold > 0 && shoe.price >= s.freeShippingThreshold ? 0 : s.shippingFee;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: `${shoe.brand} ${shoe.name}`,
    url,
    sku: shoe.id,
    image: images,
    description: clip(
      shoe.description ||
        `${shoe.brand} ${shoe.name}, livrée partout en Tunisie en 24 à 72h. Paiement à la livraison.`,
      500,
    ),
    brand: { "@type": "Brand", name: shoe.brand },
    ...(shoe.category
      ? { category: CATEGORIES.find((c) => c.slug === shoe.category)?.label ?? shoe.category }
      : {}),
    ...(shoe.colors.length ? { color: shoe.colors.map((c) => c.color_name).join(", ") } : {}),
    ...(sizes.length ? { size: sizes } : {}),
    ...(shoe.gender && GENDER[shoe.gender]
      ? { audience: { "@type": "PeopleAudience", suggestedGender: GENDER[shoe.gender] } }
      : {}),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "TND",
      price: shoe.price.toFixed(2),
      ...(shoe.promo_state === "active" && shoe.promo_ends_at
        ? { priceValidUntil: shoe.promo_ends_at.slice(0, 10) }
        : {}),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": `${SITE_URL}/#organization` },
      acceptedPaymentMethod: "https://schema.org/Cash",
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: fee.toFixed(2), currency: "TND" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "TN" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" },
        },
      },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "TN",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 7,
        refundType: "https://schema.org/ExchangeRefund",
      },
    },
  };
}
