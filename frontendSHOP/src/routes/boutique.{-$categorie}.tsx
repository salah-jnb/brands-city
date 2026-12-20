import { stripSearchParams, createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Catalog } from "@/components/shop/Catalog";
import { CATEGORIES, shoesQuery } from "@/lib/catalog";
import { SEARCH_DEFAULTS, catalogSearch } from "@/lib/catalog-search";
import { breadcrumbLd, seo, SITE_NAME } from "@/lib/seo";

export const Route = createFileRoute("/boutique/{-$categorie}")({
  validateSearch: zodValidator(catalogSearch),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  loader: ({ context }) => context.queryClient.ensureQueryData(shoesQuery()),
  head: ({ params }) => {
    const c = CATEGORIES.find((x) => x.slug === params.categorie);
    const path = c ? `/boutique/${c.slug}` : "/boutique";
    const crumbs = [
      { name: "Accueil", path: "/" },
      { name: "Boutique", path: "/boutique" },
      ...(c ? [{ name: c.label, path }] : []),
    ];
    return seo({
      title: c
        ? `${c.label} homme & femme en Tunisie — ${SITE_NAME}`
        : `Boutique sneakers en Tunisie — Nike, Adidas, New Balance | ${SITE_NAME}`,
      description: c
        ? `${c.label} Nike, Adidas, New Balance… en Tunisie, nouveautés et promos. Livraison dans les 24 gouvernorats en 24–72h, paiement à la livraison.`
        : "Toutes nos sneakers en Tunisie : Nike, Adidas, New Balance, running, basket, sandales. Livraison 24–72h partout en Tunisie, paiement à la livraison.",
      // Filtres, tri et pagination : l'URL canonique reste la page de base.
      path,
      noindex: !!params.categorie && !c,
      jsonLd: [breadcrumbLd(crumbs)],
    });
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
