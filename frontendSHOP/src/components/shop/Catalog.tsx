import { useSuspenseQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { ALL_SIZES, brandsOf, shoesQuery } from "@/lib/catalog";
import { applyFilters, type CatalogSearch } from "@/lib/catalog-search";
import { formatDT } from "@/lib/format";
import { ProductCard } from "./ProductCard";

const PAGE = 8;
const GENRES = [
  { v: "homme", l: "Homme" },
  { v: "femme", l: "Femme" },
  { v: "enfant", l: "Enfant" },
];
const SORTS = [
  { v: "new", l: "Nouveautés" },
  { v: "asc", l: "Prix croissant" },
  { v: "desc", l: "Prix décroissant" },
  { v: "promo", l: "Meilleures promos" },
];

type Props = {
  title: string;
  subtitle?: string;
  search: CatalogSearch;
  setSearch: (s: Partial<CatalogSearch>) => void;
  fixed: { category?: string; brand?: string };
};

const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

export function Catalog({ title, subtitle, search, setSearch, fixed }: Props) {
  const { data: shoes } = useSuspenseQuery(shoesQuery());
  const [sheet, setSheet] = useState(false);
  const BRANDS = useMemo(() => brandsOf(shoes), [shoes]);
  const results = useMemo(() => applyFilters(shoes, search, fixed), [shoes, search, fixed]);
  const colors = useMemo(() => {
    const m = new Map<string, string>();
    shoes.forEach((s) =>
      s.colors.forEach((c) => m.set(c.color_code, c.color_name.split(" /")[0] ?? c.color_name)),
    );
    return [...m.entries()];
  }, [shoes]);
  const prices = shoes.length ? shoes.map((s) => s.price) : [0, 500];
  const pMin = Math.floor(Math.min(...prices) / 10) * 10;
  const pMax = Math.max(pMin + 10, Math.ceil(Math.max(...prices) / 10) * 10);
  const page = Math.max(1, search.page);
  const shown = results.slice(0, page * PAGE);
  const set = (p: Partial<CatalogSearch>) => setSearch({ ...p, page: 1 });

  const chips: { label: string; clear: () => void }[] = [
    ...search.marques.map((m) => ({
      label: m,
      clear: () => set({ marques: search.marques.filter((x) => x !== m) }),
    })),
    ...search.tailles.map((t) => ({
      label: `Taille ${t}`,
      clear: () => set({ tailles: search.tailles.filter((x) => x !== t) }),
    })),
    ...search.couleurs.map((c) => ({
      label: colors.find(([k]) => k === c)?.[1] ?? c,
      clear: () => set({ couleurs: search.couleurs.filter((x) => x !== c) }),
    })),
    ...(search.genre
      ? [
          {
            label: GENRES.find((g) => g.v === search.genre)?.l ?? search.genre,
            clear: () => set({ genre: undefined }),
          },
        ]
      : []),
    ...(search.promo ? [{ label: "En promo", clear: () => set({ promo: undefined }) }] : []),
    ...(search.stock ? [{ label: "En stock", clear: () => set({ stock: undefined }) }] : []),
    ...(search.min !== undefined || search.max !== undefined
      ? [
          {
            label: `${formatDT(search.min ?? pMin)} – ${formatDT(search.max ?? pMax)}`,
            clear: () => set({ min: undefined, max: undefined }),
          },
        ]
      : []),
  ];

  const filters = (
    <div className="space-y-8">
      <section>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-widest">Taille</h3>
        <div className="grid grid-cols-4 gap-2">
          {ALL_SIZES.map((s) => (
            <button
              key={s}
              aria-pressed={search.tailles.includes(s)}
              onClick={() => set({ tailles: toggle(search.tailles, s) })}
              className={cn(
                "rounded-sm border py-2 text-sm transition",
                search.tailles.includes(s)
                  ? "border-foreground bg-foreground text-background"
                  : "border-border hover:border-foreground",
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </section>
      {!fixed.brand && (
        <section>
          <h3 className="mb-3 text-xs font-bold uppercase tracking-widest">Marque</h3>
          <div className="space-y-2">
            {BRANDS.map((b) => (
              <label key={b} className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={search.marques.includes(b)}
                  onCheckedChange={() => set({ marques: toggle(search.marques, b) })}
                />{" "}
                {b}
              </label>
            ))}
          </div>
        </section>
      )}
      <section>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-widest">Couleur</h3>
        <div className="flex flex-wrap gap-2">
          {colors.map(([code, name]) => (
            <button
              key={code}
              title={name}
              aria-label={name}
              aria-pressed={search.couleurs.includes(code)}
              onClick={() => set({ couleurs: toggle(search.couleurs, code) })}
              className={cn(
                "h-8 w-8 rounded-full border border-border ring-offset-2 ring-offset-background transition",
                search.couleurs.includes(code) && "ring-2 ring-foreground",
              )}
              style={{ backgroundColor: code }}
            />
          ))}
        </div>
      </section>
      <section>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-widest">Prix</h3>
        <Slider
          min={pMin}
          max={pMax}
          step={10}
          value={[search.min ?? pMin, search.max ?? pMax]}
          onValueChange={([a, b]) =>
            set({ min: a === pMin ? undefined : a, max: b === pMax ? undefined : b })
          }
        />
        <div className="mt-2 flex justify-between text-sm text-muted-foreground">
          <span>{formatDT(search.min ?? pMin)}</span>
          <span>{formatDT(search.max ?? pMax)}</span>
        </div>
      </section>
      <section>
        <h3 className="mb-3 text-xs font-bold uppercase tracking-widest">Genre</h3>
        <div className="flex flex-wrap gap-2">
          {GENRES.map((g) => (
            <button
              key={g.v}
              aria-pressed={search.genre === g.v}
              onClick={() => set({ genre: search.genre === g.v ? undefined : g.v })}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm",
                search.genre === g.v
                  ? "border-foreground bg-foreground text-background"
                  : "border-border",
              )}
            >
              {g.l}
            </button>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={!!search.promo}
            onCheckedChange={(v) => set({ promo: v ? true : undefined })}
          />{" "}
          En promo
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox
            checked={!!search.stock}
            onCheckedChange={(v) => set({ stock: v ? true : undefined })}
          />{" "}
          En stock uniquement
        </label>
      </section>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
      <h1 className="font-display text-5xl md:text-7xl">{title}</h1>
      {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
      <div className="mt-8 flex items-center justify-between gap-3 border-y border-border py-3">
        <p className="text-sm text-muted-foreground">
          <b className="text-foreground">{results.length}</b> produit{results.length > 1 ? "s" : ""}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setSheet(true)}>
            <SlidersHorizontal className="h-4 w-4" /> Filtres
            {chips.length ? ` (${chips.length})` : ""}
          </Button>
          <Select value={search.sort} onValueChange={(v) => set({ sort: v })}>
            <SelectTrigger className="w-44" aria-label="Trier">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((s) => (
                <SelectItem key={s.v} value={s.v}>
                  {s.l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {chips.map((c) => (
            <button
              key={c.label}
              onClick={c.clear}
              className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm hover:bg-border"
            >
              {c.label}
              <X className="h-3.5 w-3.5" />
            </button>
          ))}
          <button
            onClick={() =>
              setSearch({
                marques: [],
                tailles: [],
                couleurs: [],
                min: undefined,
                max: undefined,
                genre: undefined,
                promo: undefined,
                stock: undefined,
                page: 1,
              })
            }
            className="px-2 text-sm underline"
          >
            Tout effacer
          </button>
        </div>
      )}
      <div className="mt-8 grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">{filters}</aside>
        <div>
          {shown.length === 0 ? (
            <div className="py-20 text-center text-muted-foreground">
              Aucun produit ne correspond à ces filtres.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
              {shown.map((s, i) => (
                <ProductCard key={s.id} shoe={s} priority={i < 4} />
              ))}
            </div>
          )}
          {shown.length < results.length && (
            <div className="mt-12 text-center">
              <p className="mb-3 text-sm text-muted-foreground">
                {shown.length} sur {results.length}
              </p>
              <Button variant="outline" size="lg" onClick={() => setSearch({ page: page + 1 })}>
                Charger plus
              </Button>
            </div>
          )}
        </div>
      </div>
      <Sheet open={sheet} onOpenChange={setSheet}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-xl">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">Filtres</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">{filters}</div>
          <div className="sticky bottom-0 bg-background p-4">
            <Button className="w-full" size="lg" onClick={() => setSheet(false)}>
              Voir {results.length} produits
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
