import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { formatDT } from "@/lib/format";
import { telHref, useShop, waHref } from "@/lib/site";

export const Route = createFileRoute("/merci/$id")({
  head: () => ({
    meta: [
      { title: "Merci pour ta commande — Brands City" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ThankYou,
});

type Summary = {
  id: string;
  name: string;
  total: number;
  subtotal?: number;
  discount?: number;
  shipping?: number;
  promoCode?: string | null;
  items: {
    name: string;
    color: string;
    size: number;
    quantity: number;
    price: number;
    image: string;
  }[];
};

function ThankYou() {
  const SHOP = useShop();
  const { id } = Route.useParams();
  const [order, setOrder] = useState<Summary | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("bc_last_order");
      const o = raw ? (JSON.parse(raw) as Summary) : null;
      if (o && o.id === id) setOrder(o);
    } catch {
      /* ignore */
    }
  }, [id]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center md:py-24">
      <CheckCircle2 className="mx-auto h-16 w-16 text-success animate-pop" strokeWidth={1.5} />
      <p className="mt-6 text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
        Commande n° {id}
      </p>
      <h1 className="mt-3 font-display text-5xl md:text-7xl">
        Merci{order ? ` ${order.name.split(" ")[0]}` : ""} !
      </h1>
      <p className="mx-auto mt-4 max-w-md text-muted-foreground">
        Ta commande est bien enregistrée. Nous t'appelons très vite pour la confirmer, puis elle
        part en livraison (24–72h). Tu paies au livreur.
      </p>

      {order && (
        <div className="mt-10 rounded-lg bg-secondary p-5 text-left">
          <ul className="space-y-3">
            {order.items.map((it, k) => (
              <li key={k} className="flex items-center gap-3 text-sm">
                <img
                  src={it.image}
                  alt=""
                  className="h-14 w-14 rounded-md bg-surface object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{it.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {it.color} · Taille {it.size} · x{it.quantity}
                  </p>
                </div>
                <span className="font-semibold">{formatDT(it.price * it.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1 border-t border-border pt-4 text-sm">
            {order.subtotal != null && (order.discount || order.shipping) ? (
              <>
                <div className="flex justify-between">
                  <span>Sous-total</span>
                  <span>{formatDT(order.subtotal)}</span>
                </div>
                {!!order.discount && (
                  <div className="flex justify-between text-success">
                    <span>Réduction {order.promoCode}</span>
                    <span>-{formatDT(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Livraison</span>
                  <span>{order.shipping ? formatDT(order.shipping) : "Offerte"}</span>
                </div>
              </>
            ) : null}
            <div className="flex justify-between pt-1 text-lg font-extrabold">
              <span>Total à payer</span>
              <span>{formatDT(order.total)}</span>
            </div>
          </div>
        </div>
      )}

      <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
        <a
          href={waHref(SHOP, `Bonjour Brands City, je viens de passer la commande n° ${id}.`)}
          target="_blank"
          rel="noreferrer"
          className="rounded-md bg-success px-6 py-4 text-sm font-bold uppercase tracking-wider text-white"
        >
          Suivre sur WhatsApp
        </a>
        <a
          href={telHref(SHOP.phone)}
          className="flex items-center justify-center gap-2 rounded-md border border-foreground px-6 py-4 text-sm font-bold uppercase tracking-wider"
        >
          <Phone className="h-4 w-4" /> {SHOP.phone}
        </a>
      </div>
      <Link
        to="/boutique/{-$categorie}"
        params={{}}
        className="mt-8 inline-block text-sm underline underline-offset-4"
      >
        Continuer mes achats
      </Link>
    </div>
  );
}
