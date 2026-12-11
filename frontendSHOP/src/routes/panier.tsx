import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { CartLines, FreeShippingBar, useCartLines } from "@/components/shop/CartDrawer";
import { shoesQuery } from "@/lib/catalog";
import { formatDT } from "@/lib/format";
import { shippingFor, useShop } from "@/lib/site";

export const Route = createFileRoute("/panier")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shoesQuery()),
  head: () => ({
    meta: [{ title: "Mon panier — Brands City" }, { name: "robots", content: "noindex" }],
  }),
  component: CartPage,
});

function CartPage() {
  const { lines, subtotal, count } = useCartLines();
  const tooMany = lines.filter((l) => l.quantity > l.stock);
  const shipping = shippingFor(subtotal, useShop());

  if (lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-4 py-28 text-center">
        <ShoppingBag className="h-14 w-14 text-muted-foreground" strokeWidth={1.4} />
        <h1 className="mt-6 font-display text-5xl">Panier vide</h1>
        <p className="mt-2 text-muted-foreground">
          Trouve la paire qu'il te faut dans la boutique.
        </p>
        <Link
          to="/boutique/{-$categorie}"
          params={{}}
          className="mt-8 inline-flex items-center gap-2 rounded-md bg-accent px-7 py-4 text-sm font-bold uppercase tracking-wider text-accent-foreground"
        >
          Découvrir la boutique <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-14">
      <h1 className="font-display text-5xl md:text-7xl">
        Panier <span className="text-muted-foreground">({count})</span>
      </h1>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          {tooMany.length > 0 && (
            <p className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              Le stock a changé pour{" "}
              {tooMany.map((l) => `${l.shoe.name} (taille ${l.size}, ${l.stock} dispo)`).join(", ")}
              . Ajuste la quantité avant de commander.
            </p>
          )}
          <CartLines />
        </div>
        <aside className="h-fit space-y-4 rounded-lg bg-secondary p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-2xl">Récapitulatif</h2>
          <FreeShippingBar subtotal={subtotal} />
          <div className="flex justify-between text-sm">
            <span>Sous-total</span>
            <span className="font-semibold">{formatDT(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>Livraison</span>
            <span className="font-semibold">{shipping === 0 ? "Offerte" : formatDT(shipping)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-4 text-lg font-extrabold">
            <span>Total</span>
            <span>{formatDT(subtotal + shipping)}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            Paiement en espèces à la livraison. Code promo à saisir à l'étape suivante.
          </p>
          <Link
            to="/commande"
            disabled={tooMany.length > 0}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-accent py-4 text-sm font-bold uppercase tracking-wider text-accent-foreground transition hover:brightness-110 aria-disabled:pointer-events-none aria-disabled:opacity-50"
          >
            Passer la commande <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/boutique/{-$categorie}"
            params={{}}
            className="block text-center text-sm underline underline-offset-4"
          >
            Continuer mes achats
          </Link>
        </aside>
      </div>
    </div>
  );
}
