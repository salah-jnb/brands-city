import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { colorStock, discountPct, formatDT, totalStock } from "@/lib/format";
import { addToCart, favStore, toggleFav } from "@/lib/store";
import type { Shoe } from "@/lib/types";
import { PromoCountdown } from "./PromoCountdown";

export function Badge({
  children,
  tone = "ink",
}: {
  children: React.ReactNode;
  tone?: "ink" | "accent" | "light" | "muted";
}) {
  return (
    <span
      className={cn(
        "rounded-sm px-2 py-1 text-[10px] font-bold uppercase tracking-wider",
        tone === "ink" && "bg-ink text-ink-foreground",
        tone === "accent" && "bg-accent text-accent-foreground",
        tone === "light" && "bg-background text-foreground",
        tone === "muted" && "bg-muted-foreground text-background",
      )}
    >
      {children}
    </span>
  );
}

export function ProductCard({ shoe, priority = false }: { shoe: Shoe; priority?: boolean }) {
  const favs = favStore.use();
  const fav = favs.includes(shoe.id);
  const first = shoe.colors[0];
  const hoverImg = first?.images[1] ?? shoe.colors[1]?.image_url;
  const stock = totalStock(shoe);
  const pct = discountPct(shoe);
  const [added, setAdded] = useState<number | null>(null);

  return (
    <div className="group relative">
      <div className="relative aspect-square overflow-hidden rounded-md bg-surface">
        <Link to="/produit/$id" params={{ id: shoe.id }} aria-label={`${shoe.brand} ${shoe.name}`}>
          <img
            src={shoe.image_url}
            alt={`${shoe.brand} ${shoe.name}`}
            loading={priority ? "eager" : "lazy"}
            className={cn(
              "absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105",
              hoverImg && "group-hover:opacity-0",
            )}
          />
          {hoverImg && (
            <img
              src={hoverImg}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full scale-105 object-cover opacity-0 transition duration-500 group-hover:opacity-100"
            />
          )}
        </Link>
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1">
          {stock === 0 && <Badge tone="muted">Épuisé</Badge>}
          {pct > 0 && <Badge tone="accent">-{pct} %</Badge>}
          {shoe.is_new && <Badge>Nouveau</Badge>}
          {shoe.is_original && <Badge tone="light">Original</Badge>}
          {stock > 0 && stock <= 3 && <Badge tone="light">Dernières paires</Badge>}
        </div>
        <button
          onClick={() => toggleFav(shoe.id)}
          aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"}
          aria-pressed={fav}
          className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-background/90 transition hover:scale-110"
        >
          <Heart className={cn("h-4 w-4", fav && "fill-accent text-accent")} />
        </button>
        {first && stock > 0 && (
          <div className="absolute inset-x-2 bottom-2 hidden translate-y-3 rounded-md bg-background/95 p-3 opacity-0 shadow-sm backdrop-blur transition group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 md:block">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider">
              {added ? `Taille ${added} ajoutée ✓` : "Ajout rapide"}
            </p>
            <div className="flex flex-wrap gap-1">
              {first.sizes.map((s) => (
                <button
                  key={s.id}
                  disabled={s.quantity === 0}
                  onClick={() => {
                    addToCart(
                      { shoeId: shoe.id, colorId: first.id, size: s.size, quantity: 1 },
                      s.quantity,
                    );
                    setAdded(s.size);
                  }}
                  className="min-w-9 rounded-sm border border-border px-1.5 py-1 text-xs font-medium transition hover:border-foreground hover:bg-foreground hover:text-background disabled:cursor-not-allowed disabled:text-muted-foreground disabled:line-through disabled:hover:border-border disabled:hover:bg-transparent"
                >
                  {s.size}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="mt-3 space-y-1">
        {shoe.colors.length > 1 && (
          <div className="flex items-center gap-1.5">
            {shoe.colors.slice(0, 4).map((c) => (
              <span
                key={c.id}
                title={c.color_name}
                className={cn(
                  "h-3.5 w-3.5 rounded-full border border-border",
                  colorStock(c) === 0 && "opacity-40",
                )}
                style={{ backgroundColor: c.color_code }}
              />
            ))}
            {shoe.colors.length > 4 && (
              <span className="text-xs text-muted-foreground">+{shoe.colors.length - 4}</span>
            )}
          </div>
        )}
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {shoe.brand}
        </p>
        <Link
          to="/produit/$id"
          params={{ id: shoe.id }}
          className="block text-sm font-medium leading-snug hover:underline"
        >
          {shoe.name}
        </Link>
        <p className="flex items-baseline gap-2">
          <span className={cn("font-bold", pct > 0 && "text-accent")}>{formatDT(shoe.price)}</span>
          {pct > 0 && shoe.compare_at_price && (
            <span className="text-sm text-muted-foreground line-through">
              {formatDT(shoe.compare_at_price)}
            </span>
          )}
        </p>
        {pct > 0 && shoe.promo_ends_at && (
          <PromoCountdown endsAt={shoe.promo_ends_at} className="text-xs" />
        )}
      </div>
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="space-y-3">
      <div className="aspect-square animate-pulse rounded-md bg-surface" />
      <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
      <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
    </div>
  );
}
