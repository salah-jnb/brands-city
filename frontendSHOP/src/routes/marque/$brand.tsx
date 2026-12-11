import { stripSearchParams, createFileRoute, notFound } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Catalog } from "@/components/shop/Catalog";
import { brandFromSlug, shoesQuery } from "@/lib/catalog";
import { SEARCH_DEFAULTS, catalogSearch } from "@/lib/catalog-search";

export const Route = createFileRoute("/marque/$brand")({
  validateSearch: zodValidator(catalogSearch),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  loader: async ({ context, params }) => {
    const shoes = await context.queryClient.ensureQueryData(shoesQuery());
    const brand = brandFromSlug(shoes, params.brand);
    if (!brand) throw notFound();
    return { brand };
  },
  head: ({ loaderData }) => {
    const t = `${loaderData?.brand ?? "Marque"} — Brands City`;
    const d = `Toutes les sneakers ${loaderData?.brand ?? ""} originales chez Brands City, livrées en Tunisie.`;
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
      subtitle="100 % original, garanti."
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
