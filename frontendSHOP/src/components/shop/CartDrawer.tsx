import { Link } from "@tanstack/react-router";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { findLine, useShoes } from "@/lib/catalog";
import { formatDT } from "@/lib/format";
import { useShop } from "@/lib/site";
import { cartStore, setQty, uiStore } from "@/lib/store";

export function useCartLines() {
  const cart = cartStore.use();
  const shoes = useShoes();
  const lines = cart.flatMap((it) => {
    const l = findLine(shoes, it.shoeId, it.colorId, it.size);
    return l ? [{ ...it, ...l }] : [];
  });
  const subtotal = lines.reduce((a, l) => a + l.shoe.price * l.quantity, 0);
  const count = lines.reduce((a, l) => a + l.quantity, 0);
  return { lines, subtotal, count };
}

export function FreeShippingBar({ subtotal }: { subtotal: number }) {
  const shop = useShop();
  // Livraison toujours offerte, ou jamais offerte : pas de barre de progression
  if (shop.shippingFee <= 0 || shop.freeShippingThreshold <= 0) return null;
  const left = shop.freeShippingThreshold - subtotal;
  const pct = Math.min(100, (subtotal / shop.freeShippingThreshold) * 100);
  return (
    <div className="rounded-md bg-secondary p-3">
      <p className="text-sm">
        {left > 0 ? (
          <>
            Plus que <b>{formatDT(left)}</b> pour la livraison gratuite
          </>
        ) : (
          <b>🎉 Livraison gratuite offerte !</b>
        )}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
        <div
          className="h-full bg-accent transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function CartLines({ compact = false }: { compact?: boolean }) {
  const { lines } = useCartLines();
  return (
    <ul className="divide-y divide-border">
      {lines.map((l) => (
        <li key={`${l.shoeId}-${l.colorId}-${l.size}`} className="flex gap-3 py-4">
          <img
            src={l.color.image_url}
            alt=""
            className={`${compact ? "h-20 w-20" : "h-24 w-24"} shrink-0 rounded-md bg-surface object-cover`}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              {l.shoe.brand}
            </p>
            <p className="truncate text-sm font-medium">{l.shoe.name}</p>
            <p className="text-xs text-muted-foreground">
              {l.color.color_name} · Taille {l.size}
            </p>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center rounded-md border border-border">
                <button
                  aria-label="Diminuer"
                  className="p-1.5"
                  onClick={() => setQty(l, l.quantity - 1)}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-7 text-center text-sm">{l.quantity}</span>
                <button
                  aria-label="Augmenter"
                  className="p-1.5 disabled:opacity-30"
                  disabled={l.quantity >= l.stock}
                  onClick={() => setQty(l, l.quantity + 1)}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="text-sm font-bold">{formatDT(l.shoe.price * l.quantity)}</span>
            </div>
          </div>
          <button
            aria-label="Supprimer"
            className="self-start p-1 text-muted-foreground hover:text-destructive"
            onClick={() => setQty(l, 0)}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CartDrawer() {
  const { cartOpen } = uiStore.use();
  const { lines, subtotal, count } = useCartLines();
  const close = () => uiStore.set({ cartOpen: false });
  return (
    <Sheet open={cartOpen} onOpenChange={(o) => uiStore.set({ cartOpen: o })}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5">
          <SheetTitle className="font-display text-2xl">Panier ({count})</SheetTitle>
        </SheetHeader>
        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <ShoppingBag className="h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">Ton panier est vide.</p>
            <Button asChild onClick={close}>
              <Link to="/boutique/{-$categorie}" params={{}}>
                Découvrir la boutique
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="p-5 pb-0">
              <FreeShippingBar subtotal={subtotal} />
            </div>
            <div className="flex-1 overflow-y-auto px-5">
              <CartLines compact />
            </div>
            <div className="space-y-3 border-t border-border p-5">
              <div className="flex justify-between font-bold">
                <span>Sous-total</span>
                <span>{formatDT(subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Paiement à la livraison · Livraison 24–72h
              </p>
              <Button
                asChild
                size="lg"
                className="w-full bg-accent text-accent-foreground hover:bg-accent/90"
                onClick={close}
              >
                <Link to="/commande">Commander</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full" onClick={close}>
                <Link to="/panier">Voir le panier</Link>
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
