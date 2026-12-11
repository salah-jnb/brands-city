import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { ProductCard } from "@/components/shop/ProductCard";
import { shoesQuery } from "@/lib/catalog";
import { favStore } from "@/lib/store";
import type { Shoe } from "@/lib/types";

export const Route = createFileRoute("/favoris")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shoesQuery()),
  head: () => ({
    meta: [{ title: "Mes favoris — Brands City" }, { name: "robots", content: "noindex" }],
  }),
  component: Favorites,
});

function Favorites() {
  const { data: shoes } = useSuspenseQuery(shoesQuery());
  const ids = favStore.use();
  const list = ids.map((id) => shoes.find((s) => s.id === id)).filter((s): s is Shoe => !!s);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-14">
      <h1 className="font-display text-5xl md:text-7xl">Mes favoris</h1>
      {list.length === 0 ? (
        <div className="flex flex-col items-center py-24 text-center">
          <Heart className="h-12 w-12 text-muted-foreground" strokeWidth={1.4} />
          <p className="mt-4 text-muted-foreground">
            Touche le cœur d'un produit pour le retrouver ici.
          </p>
          <Link
            to="/boutique/{-$categorie}"
            params={{}}
            className="mt-6 rounded-md bg-primary px-6 py-3 font-bold text-primary-foreground"
          >
            Voir la boutique
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
          {list.map((s) => (
            <ProductCard key={s.id} shoe={s} />
          ))}
        </div>
      )}
    </div>
  );
}
