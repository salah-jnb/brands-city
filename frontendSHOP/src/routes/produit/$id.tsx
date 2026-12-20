import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  RefreshCcw,
  ShoppingBag,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ProductCard } from "@/components/shop/ProductCard";
import { SizeGuide } from "@/components/shop/SizeGuide";
import { PromoCountdown } from "@/components/shop/PromoCountdown";
import { CATEGORIES, shoeQuery, shoesQuery, slugBrand } from "@/lib/catalog";
import { colorStock, discountPct, formatDT } from "@/lib/format";
import { shippingText, siteQuery, telHref, useShop, waHref } from "@/lib/site";
import { breadcrumbLd, clip, productLd, seo, SITE_NAME } from "@/lib/seo";
import { addToCart, favStore, pushRecent, recentStore, toggleFav } from "@/lib/store";
import type { Shoe } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/produit/$id")({
  validateSearch: z.object({ couleur: z.string().optional() }),
  loader: async ({ context, params }) => {
    const [shoe, site] = await Promise.all([
      context.queryClient.ensureQueryData(shoeQuery(params.id)),
      context.queryClient.ensureQueryData(siteQuery()),
    ]);
    if (!shoe) throw notFound();
    void context.queryClient.prefetchQuery(shoesQuery());
    const name = `${shoe.brand} ${shoe.name}`;
    const cat = CATEGORIES.find((c) => c.slug === shoe.category);
    const promo = shoe.compare_at_price && shoe.compare_at_price > shoe.price;
    const lead = shoe.description
      ? clip(shoe.description, 90)
      : `${name}${promo ? " en promo" : ""} à ${formatDT(shoe.price)}.`;
    return {
      seo: seo({
        title: `${name} — Prix en Tunisie | ${SITE_NAME}`,
        description: clip(
          `${lead} Livraison partout en Tunisie en 24–72h, paiement à la livraison, échange sous 7 jours.`,
        ),
        path: `/produit/${shoe.id}`,
        image: shoe.image_url,
        imageAlt: name,
        type: "product",
        jsonLd: [
          productLd(shoe, site.settings),
          breadcrumbLd([
            { name: "Accueil", path: "/" },
            cat
              ? { name: cat.label, path: `/boutique/${cat.slug}` }
              : { name: "Boutique", path: "/boutique" },
            { name: shoe.brand, path: `/marque/${slugBrand(shoe.brand)}` },
            { name, path: `/produit/${shoe.id}` },
          ]),
        ],
      }),
    };
  },
  head: ({ loaderData }) => loaderData?.seo ?? { meta: [{ title: `Produit — ${SITE_NAME}` }] },
  notFoundComponent: () => (
    <div className="mx-auto max-w-md py-28 text-center">
      <h1 className="font-display text-4xl">Produit introuvable</h1>
      <p className="mt-2 text-muted-foreground">Ce modèle n'est plus disponible.</p>
      <Link
        to="/boutique/{-$categorie}"
        params={{}}
        className="mt-6 inline-block rounded-md bg-primary px-6 py-3 font-bold text-primary-foreground"
      >
        Voir la boutique
      </Link>
    </div>
  ),
  component: ProductPage,
});

function ProductPage() {
  const SHOP = useShop();
  const { id } = Route.useParams();
  const { couleur } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(shoeQuery(id));
  const shoe = data as Shoe;

  const color =
    shoe.colors.find((c) => c.id === couleur) ??
    shoe.colors.find((c) => colorStock(c) > 0) ??
    shoe.colors[0];
  const [size, setSize] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [error, setError] = useState(false);
  const favs = favStore.use();
  const fav = favs.includes(shoe.id);
  const pct = discountPct(shoe);
  const ctaRef = useRef<HTMLDivElement>(null);
  const [ctaVisible, setCtaVisible] = useState(true);

  useEffect(() => pushRecent(shoe.id), [shoe.id]);
  useEffect(() => {
    setSize(null);
    setQty(1);
    setImg(0);
  }, [color?.id]);
  useEffect(() => {
    const el = ctaRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setCtaVisible(!!e?.isIntersecting), {
      rootMargin: "0px 0px -60px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const images = color?.images.length ? color.images : [shoe.image_url].filter(Boolean);
  const sel = color?.sizes.find((s) => s.size === size);
  const stockOfSel = sel?.quantity ?? 0;
  const outOfStock = !color || colorStock(color) === 0;

  const add = () => {
    if (!color) return;
    if (!sel) {
      setError(true);
      document.getElementById("tailles")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    addToCart({ shoeId: shoe.id, colorId: color.id, size: sel.size, quantity: qty }, sel.quantity);
  };
  const waText = `Bonjour Brands City, je veux commander : ${shoe.brand} ${shoe.name}${color ? ` — ${color.color_name}` : ""}${size ? ` — taille ${size}` : ""} (${formatDT(shoe.price)}).`;

  return (
    <div className="pb-24 md:pb-0">
      <nav
        aria-label="Fil d'Ariane"
        className="mx-auto max-w-7xl px-4 pt-6 text-xs text-muted-foreground md:px-8"
      >
        <Link to="/" className="hover:text-foreground">
          Accueil
        </Link>{" "}
        /{" "}
        <Link to="/boutique/{-$categorie}" params={{}} className="hover:text-foreground">
          Boutique
        </Link>{" "}
        /{" "}
        <Link
          to="/marque/$brand"
          params={{ brand: slugBrand(shoe.brand) }}
          className="hover:text-foreground"
        >
          {shoe.brand}
        </Link>{" "}
        / <span className="text-foreground">{shoe.name}</span>
      </nav>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-6 md:grid-cols-[1.2fr_1fr] md:gap-14 md:px-8 md:py-10">
        {/* Galerie */}
        <div className="md:sticky md:top-24 md:self-start">
          <div className="relative overflow-hidden rounded-lg bg-surface">
            <div
              className="flex aspect-square snap-x snap-mandatory overflow-x-auto scrollbar-none"
              onScroll={(e) => {
                const el = e.currentTarget;
                setImg(Math.round(el.scrollLeft / el.clientWidth));
              }}
              id="gallery"
            >
              {images.map((src, k) => (
                <button
                  key={src + k}
                  onClick={() => {
                    setImg(k);
                    setZoom(true);
                  }}
                  className="h-full w-full shrink-0 snap-center cursor-zoom-in"
                  aria-label="Agrandir l'image"
                >
                  <img
                    src={src}
                    alt={`${shoe.brand} ${shoe.name} — ${color?.color_name ?? ""}`}
                    loading={k === 0 ? "eager" : "lazy"}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
            <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1">
              {pct > 0 && (
                <span className="rounded-sm bg-accent px-2 py-1 text-xs font-bold text-accent-foreground">
                  -{pct} %
                </span>
              )}
              {shoe.is_new && (
                <span className="rounded-sm bg-ink px-2 py-1 text-xs font-bold uppercase text-ink-foreground">
                  Nouveau
                </span>
              )}
            </div>
            {images.length > 1 && (
              <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden">
                {images.map((_, k) => (
                  <span
                    key={k}
                    className={cn(
                      "h-1.5 rounded-full bg-foreground/30 transition-all",
                      k === img ? "w-5 bg-foreground" : "w-1.5",
                    )}
                  />
                ))}
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-3 hidden gap-2 md:flex">
              {images.map((src, k) => (
                <button
                  key={src + k}
                  onClick={() => {
                    setImg(k);
                    const g = document.getElementById("gallery");
                    g?.scrollTo({ left: k * g.clientWidth, behavior: "smooth" });
                  }}
                  className={cn(
                    "h-20 w-20 overflow-hidden rounded-md border-2 bg-surface",
                    k === img ? "border-foreground" : "border-transparent",
                  )}
                  aria-label={`Image ${k + 1}`}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Infos */}
        <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1>
                <Link
                  to="/marque/$brand"
                  params={{ brand: slugBrand(shoe.brand) }}
                  className="block text-xs font-bold uppercase tracking-[0.25em] text-muted-foreground hover:text-foreground"
                >
                  {shoe.brand}
                </Link>
                <span className="mt-2 block font-display text-4xl md:text-5xl">{shoe.name}</span>
              </h1>
            </div>
            <button
              onClick={() => toggleFav(shoe.id)}
              aria-pressed={fav}
              aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border transition hover:border-foreground"
            >
              <Heart className={cn("h-5 w-5", fav && "fill-accent text-accent")} />
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className={cn("text-3xl font-extrabold", pct > 0 && "text-accent")}>
              {formatDT(shoe.price)}
            </span>
            {pct > 0 && shoe.compare_at_price && (
              <>
                <span className="text-lg text-muted-foreground line-through">
                  {formatDT(shoe.compare_at_price)}
                </span>
                <span className="rounded-sm bg-accent/10 px-2 py-0.5 text-sm font-bold text-accent">
                  Tu économises {formatDT(shoe.compare_at_price - shoe.price)}
                </span>
              </>
            )}
          </div>
          {pct > 0 && shoe.promo_ends_at && (
            <div className="mt-2">
              <PromoCountdown endsAt={shoe.promo_ends_at} long className="text-sm" />
            </div>
          )}
          {shoe.is_original && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-success">
              <BadgeCheck className="h-4 w-4" /> Produit 100 % original
            </p>
          )}

          {/* Couleurs */}
          {shoe.colors.length > 0 && (
            <div className="mt-8">
              <p className="mb-3 text-sm">
                <span className="font-bold">Couleur :</span> {color?.color_name}
              </p>
              <div className="flex flex-wrap gap-2">
                {shoe.colors.map((c) => {
                  const empty = colorStock(c) === 0;
                  return (
                    <button
                      key={c.id}
                      onClick={() =>
                        navigate({ search: { couleur: c.id }, replace: true, resetScroll: false })
                      }
                      title={c.color_name + (empty ? " (épuisé)" : "")}
                      aria-label={c.color_name}
                      aria-pressed={c.id === color?.id}
                      className={cn(
                        "relative h-16 w-16 overflow-hidden rounded-md border-2 bg-surface transition",
                        c.id === color?.id
                          ? "border-foreground"
                          : "border-transparent hover:border-border",
                        empty && "opacity-50",
                      )}
                    >
                      {c.image_url ? (
                        <img src={c.image_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span
                          className="block h-full w-full"
                          style={{ backgroundColor: c.color_code }}
                        />
                      )}
                      <span
                        className="absolute bottom-1 right-1 h-3 w-3 rounded-full border border-white"
                        style={{ backgroundColor: c.color_code }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tailles */}
          <div className="mt-8" id="tailles">
            <div className="mb-3 flex items-center justify-between">
              <p className={cn("text-sm font-bold", error && !size && "text-destructive")}>
                {error && !size ? "Choisis ta taille" : "Taille (EU)"}
              </p>
              <SizeGuide />
            </div>
            {color && color.sizes.length > 0 ? (
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
                {color.sizes.map((s) => (
                  <button
                    key={s.id}
                    disabled={s.quantity === 0}
                    onClick={() => {
                      setSize(s.size);
                      setQty(1);
                      setError(false);
                    }}
                    aria-pressed={size === s.size}
                    className={cn(
                      "rounded-md border py-3 text-sm font-semibold transition",
                      size === s.size
                        ? "border-foreground bg-foreground text-background"
                        : "border-border hover:border-foreground",
                      s.quantity === 0 &&
                        "cursor-not-allowed bg-secondary text-muted-foreground line-through hover:border-border",
                      error && !size && "border-destructive/50",
                    )}
                  >
                    {s.size}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aucune taille disponible pour cette couleur.
              </p>
            )}
            <p className="mt-3 min-h-5 text-sm font-semibold text-accent" aria-live="polite">
              {sel && sel.quantity <= 3
                ? `Plus que ${sel.quantity} paire${sel.quantity > 1 ? "s" : ""} en taille ${sel.size} !`
                : ""}
            </p>
          </div>

          {/* CTA */}
          <div ref={ctaRef} className="mt-4 flex gap-3">
            <div className="flex items-center rounded-md border border-border">
              <button
                aria-label="Diminuer"
                className="p-3 disabled:opacity-30"
                disabled={qty <= 1}
                onClick={() => setQty((q) => q - 1)}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-semibold">{qty}</span>
              <button
                aria-label="Augmenter"
                className="p-3 disabled:opacity-30"
                disabled={!sel || qty >= stockOfSel}
                onClick={() => setQty((q) => q + 1)}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button
              onClick={add}
              disabled={outOfStock}
              className="flex flex-1 items-center justify-center gap-2 rounded-md bg-accent px-6 py-4 text-sm font-bold uppercase tracking-wider text-accent-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            >
              <ShoppingBag className="h-4 w-4" /> {outOfStock ? "Épuisé" : "Ajouter au panier"}
            </button>
          </div>
          <a
            href={waHref(SHOP, waText)}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-md border border-foreground py-3.5 text-sm font-bold uppercase tracking-wider transition hover:bg-foreground hover:text-background"
          >
            Commander sur WhatsApp
          </a>

          <ul className="mt-8 grid grid-cols-3 gap-2 text-center text-xs">
            <li className="rounded-md bg-secondary p-3">
              <Wallet className="mx-auto mb-1 h-5 w-5 text-accent" />
              Paiement à la livraison
            </li>
            <li className="rounded-md bg-secondary p-3">
              <Truck className="mx-auto mb-1 h-5 w-5 text-accent" />
              Livraison 24–72h
            </li>
            <li className="rounded-md bg-secondary p-3">
              <RefreshCcw className="mx-auto mb-1 h-5 w-5 text-accent" />
              Échange 7 jours
            </li>
          </ul>

          <Accordion type="single" collapsible defaultValue="desc" className="mt-8">
            <AccordionItem value="desc">
              <AccordionTrigger className="font-bold">Description</AccordionTrigger>
              <AccordionContent className="leading-relaxed text-muted-foreground">
                {shoe.description ||
                  `${shoe.brand} ${shoe.name}${shoe.is_original ? ", 100 % original," : ""} livrée dans sa boîte d'origine. Une paire pensée pour le quotidien, confortable et facile à porter.`}
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="livraison">
              <AccordionTrigger className="font-bold">Livraison & paiement</AccordionTrigger>
              <AccordionContent className="leading-relaxed text-muted-foreground">
                Livraison partout en Tunisie en 24 à 72h. Tu paies en espèces au livreur à la
                réception. {shippingText(SHOP)}
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="echange">
              <AccordionTrigger className="font-bold">Échanges</AccordionTrigger>
              <AccordionContent className="leading-relaxed text-muted-foreground">
                La taille ne convient pas ? Échange possible sous 7 jours, paire non portée et dans
                sa boîte d'origine. Contacte-nous au {SHOP.phone} ou sur WhatsApp.
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>

      <Related shoe={shoe} />
      <Recent currentId={shoe.id} />

      {/* Barre sticky mobile */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-border bg-background/95 px-4 pt-3 backdrop-blur transition-transform md:hidden pb-safe",
          ctaVisible ? "translate-y-full" : "translate-y-0",
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted-foreground">
            {shoe.name}
            {size ? ` · ${size}` : ""}
          </p>
          <p className="font-extrabold">{formatDT(shoe.price)}</p>
        </div>
        <button
          onClick={add}
          disabled={outOfStock}
          className="rounded-md bg-accent px-6 py-3 text-sm font-bold uppercase text-accent-foreground disabled:bg-muted disabled:text-muted-foreground"
        >
          {outOfStock ? "Épuisé" : size ? "Ajouter" : "Choisir la taille"}
        </button>
      </div>

      {zoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image agrandie"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-background animate-fade-up"
          onClick={() => setZoom(false)}
        >
          <button
            className="absolute right-4 top-4 rounded-full bg-secondary p-3"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
          {images.length > 1 && (
            <>
              <button
                className="absolute left-2 rounded-full bg-secondary p-3 md:left-6"
                aria-label="Précédente"
                onClick={(e) => {
                  e.stopPropagation();
                  setImg((img - 1 + images.length) % images.length);
                }}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                className="absolute right-2 rounded-full bg-secondary p-3 md:right-6"
                aria-label="Suivante"
                onClick={(e) => {
                  e.stopPropagation();
                  setImg((img + 1) % images.length);
                }}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
          <img
            src={images[img]}
            alt=""
            className="max-h-[90vh] max-w-[92vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

function Related({ shoe }: { shoe: Shoe }) {
  const { data: shoes = [] } = useQuery(shoesQuery());
  const list = useMemo(() => {
    const others = shoes.filter((s) => s.id !== shoe.id);
    const score = (s: Shoe) =>
      (s.brand === shoe.brand ? 2 : 0) + (shoe.category && s.category === shoe.category ? 1 : 0);
    return [...others].sort((a, b) => score(b) - score(a)).slice(0, 4);
  }, [shoes, shoe]);
  if (!list.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 py-14 md:px-8">
      <h2 className="mb-8 font-display text-4xl md:text-5xl">Tu aimeras aussi</h2>
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4">
        {list.map((s) => (
          <ProductCard key={s.id} shoe={s} />
        ))}
      </div>
    </section>
  );
}

function Recent({ currentId }: { currentId: string }) {
  const ids = recentStore.use();
  const { data: shoes = [] } = useQuery(shoesQuery());
  const list = ids
    .filter((x) => x !== currentId)
    .map((x) => shoes.find((s) => s.id === x))
    .filter((s): s is Shoe => !!s)
    .slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="mx-auto max-w-7xl border-t border-border px-4 py-14 md:px-8">
      <h2 className="mb-8 font-display text-4xl md:text-5xl">Vus récemment</h2>
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4">
        {list.map((s) => (
          <ProductCard key={s.id} shoe={s} />
        ))}
      </div>
    </section>
  );
}
