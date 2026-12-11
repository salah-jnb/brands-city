import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, MapPin, RefreshCcw, Truck, Wallet } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ProductCard } from "@/components/shop/ProductCard";
import { SocialIcons } from "@/components/shop/SocialIcons";
import { brandsOf, shoesQuery, slugBrand } from "@/lib/catalog";
import { discountPct, totalStock } from "@/lib/format";
import { useShop, useSite, waHref } from "@/lib/site";
import { Lines, SmartLink } from "@/components/shop/SmartLink";
import { IMG } from "@/lib/images";
import type { Shoe } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shoesQuery()),
  head: () => ({
    meta: [
      { title: "Brands City — Sneakers 100 % originales en Tunisie" },
      {
        name: "description",
        content:
          "Nike, Adidas, New Balance… Sneakers originales livrées partout en Tunisie en 24–72h. Paiement à la livraison.",
      },
      { property: "og:title", content: "Brands City — Sneakers originales en Tunisie" },
      {
        property: "og:description",
        content: "Livraison partout en Tunisie, paiement à la livraison.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Index,
});

const byNewest = (a: Shoe, b: Shoe) =>
  b.created_at.localeCompare(a.created_at) || Number(b.id) - Number(a.id);

function Index() {
  const { data: shoes } = useSuspenseQuery(shoesQuery());
  const inStock = useMemo(() => shoes.filter((s) => totalStock(s) > 0), [shoes]);
  const newest = useMemo(() => [...inStock].sort(byNewest), [inStock]);
  const featured = useMemo(() => {
    const f = inStock.filter((s) => s.is_featured);
    return (f.length >= 4 ? f : newest).slice(0, 8);
  }, [inStock, newest]);

  return (
    <>
      <Hero shoes={newest} />
      <Reassurance />
      <CategoryTiles shoes={newest} />
      <NewArrivals shoes={newest} />
      <Campaign shoe={featured[0]} />
      <Brands shoes={shoes} />
      {featured.length > 0 && (
        <Section title="Best-sellers" link={{ label: "Tout voir", search: {} }}>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4">
            {featured.map((s) => (
              <ProductCard key={s.id} shoe={s} />
            ))}
          </div>
        </Section>
      )}
      <Store />
      <Social shoes={newest} />
    </>
  );
}

function Section({
  title,
  link,
  children,
  className,
}: {
  title: string;
  link?: { label: string; search: Record<string, unknown> };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mx-auto max-w-7xl px-4 py-14 md:px-8 md:py-20", className)}>
      <div className="mb-8 flex items-end justify-between gap-4">
        <h2 className="font-display text-4xl md:text-6xl">{title}</h2>
        {link && (
          <Link
            to="/boutique/{-$categorie}"
            params={{}}
            search={link.search}
            className="group flex shrink-0 items-center gap-1 text-sm font-bold uppercase tracking-wider hover:text-accent"
          >
            {link.label} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/* ---------------- Hero ---------------- */
function Hero({ shoes }: { shoes: Shoe[] }) {
  const custom = useSite().hero;
  const slides = useMemo(() => {
    // Diapositives saisies dans /admin/contenu ; sinon diapositives automatiques
    if (custom.length) return custom.map((h) => ({ ...h, img: h.image, product: false }));
    const promo = shoes.find((s) => discountPct(s) > 0);
    return [
      {
        img: IMG.hero,
        product: false,
        kicker: "Nouvelle collection",
        title: "Marche\navec style",
        ctaLabel: "Acheter maintenant",
        ctaLink: "/boutique",
      },
      promo
        ? {
            img: promo.image_url,
            product: true,
            kicker: `Jusqu'à -${Math.max(...shoes.map(discountPct))} %`,
            title: "Les promos\nsont là",
            ctaLabel: "Voir les promos",
            ctaLink: "/boutique?promo=true",
          }
        : {
            img: IMG.store2,
            product: false,
            kicker: "100 % original",
            title: "Les vraies\npaires",
            ctaLabel: "Découvrir",
            ctaLink: "/boutique",
          },
    ];
  }, [shoes, custom]);
  const [i, setI] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => {
    timer.current = setInterval(() => setI((x) => (x + 1) % slides.length), 6000);
    return () => clearInterval(timer.current);
  }, [slides.length]);

  return (
    <section
      className="relative h-[78vh] min-h-[480px] overflow-hidden bg-ink text-ink-foreground md:h-[86vh]"
      aria-roledescription="carrousel"
    >
      {slides.map((s, k) => (
        <div
          key={k}
          className={cn(
            "absolute inset-0 transition-opacity duration-1000",
            k === i ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          aria-hidden={k !== i}
        >
          <img
            src={s.img}
            alt=""
            fetchPriority={k === 0 ? "high" : "auto"}
            className={cn(
              "h-full w-full",
              s.product ? "object-contain p-16 md:p-24 bg-surface" : "object-cover",
              k === i && "animate-[heroZoom_7s_ease-out_both]",
            )}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-14 md:px-8 md:pb-20">
            <p
              hidden={!s.kicker}
              className={cn(
                "mb-3 inline-block bg-accent px-3 py-1 text-xs font-bold uppercase tracking-widest text-accent-foreground",
                k === i && "animate-fade-up",
              )}
            >
              {s.kicker}
            </p>
            <h1
              className={cn(
                "font-display text-[16vw] leading-[0.85] md:text-[9rem]",
                k === i && "animate-fade-up",
              )}
            >
              <Lines text={s.title} />
            </h1>
            <div className="mt-8 flex flex-wrap gap-3">
              {s.ctaLabel && (
                <SmartLink
                  href={s.ctaLink || "/boutique"}
                  className="inline-flex items-center gap-2 rounded-md bg-accent px-7 py-4 text-sm font-bold uppercase tracking-wider text-accent-foreground transition hover:brightness-110"
                >
                  {s.ctaLabel} <ArrowRight className="h-4 w-4" />
                </SmartLink>
              )}
              <Link
                to="/boutique/{-$categorie}"
                params={{}}
                search={{ sort: "new" }}
                className="inline-flex items-center rounded-md border border-white/40 px-7 py-4 text-sm font-bold uppercase tracking-wider backdrop-blur transition hover:bg-white hover:text-black"
              >
                Nouveautés
              </Link>
            </div>
          </div>
        </div>
      ))}
      <div className="absolute bottom-6 right-4 flex gap-2 md:right-8">
        {slides.map((_, k) => (
          <button
            key={k}
            aria-label={`Diapositive ${k + 1}`}
            onClick={() => {
              clearInterval(timer.current);
              setI(k);
            }}
            className={cn(
              "h-1.5 rounded-full bg-white/50 transition-all",
              k === i ? "w-10 bg-white" : "w-4",
            )}
          />
        ))}
      </div>
    </section>
  );
}

function Reassurance() {
  const items = [
    { Icon: Wallet, t: "Paiement à la livraison", d: "Tu paies en recevant ta paire" },
    { Icon: Truck, t: "Livraison 24–72h", d: "Partout en Tunisie" },
    { Icon: BadgeCheck, t: "100 % original", d: "Authenticité garantie" },
    { Icon: RefreshCcw, t: "Échange facile", d: "Sous 7 jours" },
  ];
  return (
    <section className="border-b border-border">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-px bg-border md:grid-cols-4">
        {items.map(({ Icon, t, d }) => (
          <div
            key={t}
            className="flex items-center gap-3 bg-background px-4 py-5 md:justify-center md:py-7"
          >
            <Icon className="h-7 w-7 shrink-0 text-accent" strokeWidth={1.6} />
            <div>
              <p className="text-sm font-bold">{t}</p>
              <p className="text-xs text-muted-foreground">{d}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Tuiles ---------------- */
function CategoryTiles({ shoes }: { shoes: Shoe[] }) {
  const pick = (f: (s: Shoe) => boolean, skip: Set<string>) => {
    const s =
      shoes.find((x) => f(x) && !skip.has(x.id)) ?? shoes.find((x) => !skip.has(x.id)) ?? shoes[0];
    if (s) skip.add(s.id);
    return s?.image_url;
  };
  const used = new Set<string>();
  const tiles = [
    { label: "Nouveautés", search: { sort: "new" }, img: pick(() => true, used), big: true },
    { label: "Homme", search: { genre: "homme" }, img: pick((s) => s.gender === "homme", used) },
    { label: "Femme", search: { genre: "femme" }, img: pick((s) => s.gender === "femme", used) },
    {
      label: "Promos",
      search: { promo: true },
      img: pick((s) => discountPct(s) > 0, used),
      accent: true,
    },
  ];
  if (!shoes.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 pt-14 md:px-8 md:pt-20">
      <div className="grid auto-rows-[180px] grid-cols-2 gap-3 md:auto-rows-[260px] md:grid-cols-4">
        {tiles.map((t) => (
          <Link
            key={t.label}
            to="/boutique/{-$categorie}"
            params={{}}
            search={t.search}
            className={cn(
              "group relative overflow-hidden rounded-lg bg-surface",
              t.big && "col-span-2 row-span-2",
            )}
          >
            {t.img && (
              <img
                src={t.img}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
            <div className="absolute inset-x-4 bottom-4 flex items-end justify-between text-white">
              <span
                className={cn(
                  "font-display",
                  t.big ? "text-5xl md:text-7xl" : "text-3xl md:text-4xl",
                  t.accent && "text-accent",
                )}
              >
                {t.label}
              </span>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-black transition group-hover:bg-accent group-hover:text-accent-foreground">
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Nouveautés (onglets + carrousel) ---------------- */
const TABS = [
  { k: "all", l: "Tout" },
  { k: "homme", l: "Homme" },
  { k: "femme", l: "Femme" },
  { k: "promo", l: "Promos" },
] as const;

function NewArrivals({ shoes }: { shoes: Shoe[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["k"]>("all");
  const list = useMemo(() => {
    const r = shoes.filter((s) =>
      tab === "all"
        ? true
        : tab === "promo"
          ? discountPct(s) > 0
          : !s.gender || s.gender === tab || s.gender === "unisexe",
    );
    return r.slice(0, 12);
  }, [shoes, tab]);
  const ref = useRef<HTMLDivElement>(null);
  if (!shoes.length) return null;
  return (
    <Section title="Les nouveautés" link={{ label: "Tout voir", search: { sort: "new" } }}>
      <div className="mb-6 flex gap-2 overflow-x-auto scrollbar-none" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.k}
            role="tab"
            aria-selected={tab === t.k}
            onClick={() => {
              setTab(t.k);
              ref.current?.scrollTo({ left: 0 });
            }}
            className={cn(
              "shrink-0 rounded-full border px-5 py-2 text-sm font-semibold transition",
              tab === t.k
                ? "border-foreground bg-foreground text-background"
                : "border-border hover:border-foreground",
            )}
          >
            {t.l}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="py-10 text-muted-foreground">Aucun produit pour le moment.</p>
      ) : (
        <div
          ref={ref}
          className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 scrollbar-none md:mx-0 md:px-0"
        >
          {list.map((s, k) => (
            <div key={s.id} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23.5%]">
              <ProductCard shoe={s} priority={k < 4} />
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

/* ---------------- Bannière campagne ---------------- */
function Campaign({ shoe }: { shoe?: Shoe | undefined }) {
  const c = useSite().campaign;
  if (!c.enabled) return null;
  return (
    <section className="bg-ink text-ink-foreground">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-14 md:grid-cols-2 md:px-8 md:py-20">
        <div>
          {c.kicker && (
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent">{c.kicker}</p>
          )}
          <h2 className="mt-4 font-display text-6xl md:text-8xl">
            <Lines text={c.title} />
          </h2>
          {c.text && <p className="mt-6 max-w-md text-lg opacity-75">{c.text}</p>}
          {c.ctaLabel && (
            <SmartLink
              href={c.ctaLink || "/boutique"}
              className="mt-8 inline-flex items-center gap-2 rounded-md bg-ink-foreground px-7 py-4 text-sm font-bold uppercase tracking-wider text-ink transition hover:bg-accent hover:text-accent-foreground"
            >
              {c.ctaLabel} <ArrowRight className="h-4 w-4" />
            </SmartLink>
          )}
        </div>
        {c.image ? (
          <SmartLink
            href={c.ctaLink || "/boutique"}
            className="group block aspect-square overflow-hidden rounded-xl bg-surface"
          >
            <img
              src={c.image}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
          </SmartLink>
        ) : shoe ? (
          <Link
            to="/produit/$id"
            params={{ id: shoe.id }}
            className="group relative aspect-square overflow-hidden rounded-xl bg-surface"
          >
            <img
              src={shoe.image_url}
              alt={`${shoe.brand} ${shoe.name}`}
              loading="lazy"
              className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
            <span className="absolute bottom-4 left-4 rounded-md bg-background px-4 py-2 text-sm font-bold text-foreground">
              {shoe.brand} {shoe.name} →
            </span>
          </Link>
        ) : (
          <img
            src={IMG.store1}
            alt=""
            loading="lazy"
            className="aspect-square rounded-xl object-cover"
          />
        )}
      </div>
    </section>
  );
}

/* ---------------- Marques ---------------- */
function Brands({ shoes }: { shoes: Shoe[] }) {
  const brands = brandsOf(shoes);
  if (brands.length < 2) return null;
  return (
    <Section title="Acheter par marque">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {brands.map((b) => (
          <Link
            key={b}
            to="/marque/$brand"
            params={{ brand: slugBrand(b) }}
            className="group grid h-24 place-items-center rounded-lg border border-border bg-background px-3 text-center transition hover:border-foreground hover:bg-foreground hover:text-background md:h-32"
          >
            <span className="font-display text-2xl md:text-3xl">{b}</span>
          </Link>
        ))}
      </div>
    </Section>
  );
}

/* ---------------- Magasin ---------------- */
function Store() {
  const SHOP = useShop();
  return (
    <section className="mx-auto max-w-7xl px-4 pb-14 md:px-8 md:pb-20">
      <div className="grid overflow-hidden rounded-xl bg-secondary md:grid-cols-2">
        <img
          src={IMG.store1}
          alt="Le magasin Brands City"
          loading="lazy"
          className="h-72 w-full object-cover md:h-full"
        />
        <div className="flex flex-col justify-center p-8 md:p-14">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent">Notre magasin</p>
          <h2 className="mt-3 font-display text-5xl md:text-6xl">Viens les essayer</h2>
          <p className="mt-4 text-muted-foreground">
            Passe nous voir pour essayer tes paires, ou réserve-la sur WhatsApp et récupère-la en
            boutique.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href={SHOP.maps}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-6 py-3.5 text-sm font-bold text-background hover:bg-accent hover:text-accent-foreground"
            >
              <MapPin className="h-4 w-4" /> Nous trouver
            </a>
            <a
              href={waHref(SHOP, "Bonjour Brands City, je voudrais passer au magasin.")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-md border border-foreground px-6 py-3.5 text-sm font-bold hover:bg-foreground hover:text-background"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Réseaux ---------------- */
function Social({ shoes }: { shoes: Shoe[] }) {
  const SHOP = useShop();
  const imgs = [IMG.store2, ...shoes.slice(0, 5).map((s) => s.image_url)].slice(0, 6);
  return (
    <section className="border-t border-border">
      <div className="mx-auto max-w-7xl px-4 py-14 text-center md:px-8 md:py-20">
        <h2 className="font-display text-4xl md:text-6xl">@brands.city.sneakers</h2>
        <p className="mt-3 text-muted-foreground">
          Les arrivages en avant-première sur Instagram et TikTok.
        </p>
        <div className="mt-6 flex justify-center">
          <SocialIcons />
        </div>
        <div className="mt-10 grid grid-cols-3 gap-2 md:grid-cols-6">
          {imgs.map((src, k) => (
            <a
              key={k}
              href={SHOP.instagram}
              target="_blank"
              rel="noreferrer"
              className="group relative aspect-square overflow-hidden rounded-md bg-surface"
              aria-label="Voir sur Instagram"
            >
              <img
                src={src}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
              />
              <span className="absolute inset-0 bg-black/0 transition group-hover:bg-black/30" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
