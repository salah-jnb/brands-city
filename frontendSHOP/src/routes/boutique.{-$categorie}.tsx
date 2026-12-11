import { stripSearchParams, createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Catalog } from "@/components/shop/Catalog";
import { CATEGORIES, shoesQuery } from "@/lib/catalog";
import { SEARCH_DEFAULTS, catalogSearch } from "@/lib/catalog-search";

export const Route = createFileRoute("/boutique/{-$categorie}")({
  validateSearch: zodValidator(catalogSearch),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  loader: ({ context }) => context.queryClient.ensureQueryData(shoesQuery()),
  head: ({ params }) => {
    const c = CATEGORIES.find((x) => x.slug === params.categorie);
    const t = `${c ? c.label : "Boutique"} — Brands City`;
    const d = "Sneakers originales livrées partout en Tunisie, paiement à la livraison.";
    return {
      meta: [
        { title: t },
        { name: "description", content: d },
        { property: "og:title", content: t },
        { property: "og:description", content: d },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: Page,
});

function Page() {
  const { categorie } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const cat = CATEGORIES.find((c) => c.slug === categorie);
  const title = search.promo
    ? "Promos"
    : search.genre === "homme"
      ? "Homme"
      : search.genre === "femme"
        ? "Femme"
        : cat
          ? cat.label
          : "Boutique";
  return (
    <Catalog
      title={title}
      subtitle="Paiement à la livraison partout en Tunisie."
      search={search}
      setSearch={(p) =>
        navigate({
          to: ".",
          search: (prev) => ({ ...prev, ...p }),
          replace: true,
          resetScroll: false,
        })
      }
      fixed={cat ? { category: cat.slug } : {}}
    />
  );
}
