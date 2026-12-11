import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Plus, Search, Sparkles, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, PromoBadge } from "@/components/admin/StatusBadge";
import { hasExtendedSchema, updateShoe } from "@/lib/admin-api";
import { brandsOf, shoesQuery } from "@/lib/catalog";
import { discountPct, formatDT, totalStock } from "@/lib/format";
import type { Shoe } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/produits/")({ component: ProductsPage });

function ProductsPage() {
  const qc = useQueryClient();
  const { data: shoes = [], isLoading } = useQuery(shoesQuery());
  const { data: extended = false } = useQuery({
    queryKey: ["admin", "extended"],
    queryFn: hasExtendedSchema,
    staleTime: Infinity,
  });
  const [q, setQ] = useState("");
  const [brand, setBrand] = useState("");
  const [filter, setFilter] = useState<"all" | "rupture" | "faible">("all");

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return shoes.filter((s) => {
      if (brand && s.brand !== brand) return false;
      if (t && !`${s.brand} ${s.name}`.toLowerCase().includes(t)) return false;
      const st = totalStock(s);
      if (filter === "rupture" && st > 0) return false;
      if (filter === "faible" && (st === 0 || st > 5)) return false;
      return true;
    });
  }, [shoes, q, brand, filter]);

  const toggle = async (s: Shoe, key: "is_new" | "is_featured" | "is_original") => {
    const value = !s[key];
    qc.setQueryData<Shoe[]>(["shoes"], (l) =>
      l?.map((x) => (x.id === s.id ? { ...x, [key]: value } : x)),
    );
    try {
      await updateShoe(s.id, { [key]: value });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
    qc.invalidateQueries({ queryKey: ["shoes"] });
    qc.invalidateQueries({ queryKey: ["shoe", s.id] });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Produits</h1>
          <p className="text-sm text-muted-foreground">
            {shoes.length} modèles · {shoes.reduce((a, s) => a + totalStock(s), 0)} paires en stock
          </p>
        </div>
        <Button asChild className="bg-accent text-accent-foreground hover:bg-accent/90">
          <Link to="/admin/produits/$id" params={{ id: "nouveau" }}>
            <Plus className="h-4 w-4" /> Nouveau
          </Link>
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un modèle…"
            className="h-10 bg-background pl-9"
          />
        </div>
        <select
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          aria-label="Marque"
        >
          <option value="">Toutes les marques</option>
          {brandsOf(shoes).map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          aria-label="Stock"
        >
          <option value="all">Tout le stock</option>
          <option value="faible">Stock faible (≤ 5)</option>
          <option value="rupture">En rupture</option>
        </select>
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-background" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-xl border border-border bg-background">
          <Empty>Aucun produit.</Empty>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => {
            const st = totalStock(s);
            const pct = discountPct(s);
            return (
              <div
                key={s.id}
                className="group relative flex gap-3 rounded-xl border border-border bg-background p-3 transition hover:border-foreground/40 hover:shadow-sm"
              >
                <Link
                  to="/admin/produits/$id"
                  params={{ id: s.id }}
                  className="absolute inset-0 z-0"
                  aria-label={`Modifier ${s.name}`}
                />
                {s.image_url ? (
                  <img
                    src={s.image_url}
                    alt=""
                    className="h-24 w-24 shrink-0 rounded-lg bg-surface object-cover"
                  />
                ) : (
                  <div className="h-24 w-24 shrink-0 rounded-lg bg-surface" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {s.brand}
                  </p>
                  <p className="truncate font-semibold">{s.name}</p>
                  <p className="text-sm">
                    <b>{formatDT(s.price)}</b>
                    {pct > 0 && <span className="ml-2 text-xs text-accent">-{pct} %</span>}
                    {s.promo_state !== "none" && s.promo_state !== "active" && (
                      <span className="ml-2 align-middle">
                        <PromoBadge state={s.promo_state} />
                      </span>
                    )}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-semibold",
                        st === 0
                          ? "bg-destructive/15 text-destructive"
                          : st <= 5
                            ? "bg-amber-500/15 text-amber-600"
                            : "bg-secondary",
                      )}
                    >
                      {st === 0 ? "Rupture" : `${st} en stock`}
                    </span>
                    <span className="flex -space-x-1">
                      {s.colors.slice(0, 5).map((c) => (
                        <span
                          key={c.id}
                          className="h-3.5 w-3.5 rounded-full border border-background"
                          style={{ backgroundColor: c.color_code }}
                          title={c.color_name}
                        />
                      ))}
                    </span>
                    {s.colors.length === 0 && (
                      <span className="text-destructive">Aucune couleur</span>
                    )}
                  </div>
                  <div className="relative z-10 mt-2 flex gap-1">
                    <Flag
                      on={s.is_original}
                      onClick={() => toggle(s, "is_original")}
                      Icon={BadgeCheck}
                      label="Original"
                    />
                    {extended && (
                      <Flag
                        on={s.is_new}
                        onClick={() => toggle(s, "is_new")}
                        Icon={Sparkles}
                        label="Nouveau"
                      />
                    )}
                    {extended && (
                      <Flag
                        on={s.is_featured}
                        onClick={() => toggle(s, "is_featured")}
                        Icon={Star}
                        label="Vedette"
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Flag({
  on,
  onClick,
  Icon,
  label,
}: {
  on: boolean;
  onClick: () => void;
  Icon: typeof Star;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      title={label}
      className={cn(
        "flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition",
        on
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted-foreground hover:border-foreground",
      )}
    >
      <Icon className="h-3 w-3" /> {label}
    </button>
  );
}
