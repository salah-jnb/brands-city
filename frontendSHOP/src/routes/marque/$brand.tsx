import { stripSearchParams, createFileRoute, notFound } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Catalog } from "@/components/shop/Catalog";
import { brandFromSlug, shoesQuery } from "@/lib/catalog";
import { SEARCH_DEFAULTS, catalogSearch } from "@/lib/catalog-search";
import { breadcrumbLd, seo, SITE_NAME } from "@/lib/seo";

export const Route = createFileRoute("/marque/$brand")({
  validateSearch: zodValidator(catalogSearch),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  loader: async ({ context, params }) => {
    const shoes = await context.queryClient.ensureQueryData(shoesQuery());
    const brand = brandFromSlug(shoes, params.brand);
    if (!brand) throw notFound();
    return { brand };
  },
  head: ({ loaderData, params }) => {
    const brand = loaderData?.brand;
    if (!brand) return { meta: [{ title: `Marque — ${SITE_NAME}` }] };
    const path = `/marque/${params.brand}`;
    return seo({
      title: `${brand} Tunisie — Sneakers ${brand} homme & femme | ${SITE_NAME}`,
      description: `Toutes les sneakers ${brand} en Tunisie chez ${SITE_NAME} : nouveautés et promos, livraison 24–72h dans les 24 gouvernorats, paiement à la livraison.`,
      path,
      jsonLd: [
        breadcrumbLd([
          { name: "Accueil", path: "/" },
          { name: "Boutique", path: "/boutique" },
          { name: brand, path },
        ]),
      ],
    });
  },
  notFoundComponent: () => <div className="py-24 text-center">Marque introuvable.</div>,
  errorComponent: () => (
    <div className="py-24 text-center">Impossible de charger cette marque.</div>
  ),
  component: Page,
});

function Page() {
  const { brand } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <Catalog
      title={brand}
      subtitle="Toute la sélection."
      search={search}
      fixed={{ brand }}
      setSearch={(p) =>
        navigate({
          to: ".",
          search: (prev) => ({ ...prev, ...p }),
          replace: true,
          resetScroll: false,
        })
      }
    />
  );
}
