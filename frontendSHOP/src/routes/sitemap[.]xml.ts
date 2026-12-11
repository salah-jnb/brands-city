import { createFileRoute } from "@tanstack/react-router";
import { brandsOf, CATEGORIES, fetchShoes, slugBrand } from "@/lib/catalog";

// Plan du site pour Google : https://ton-domaine/sitemap.xml
// (à déclarer une fois dans Google Search Console)
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin =
          (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, "") ||
          new URL(request.url).origin;
        const shoes = await fetchShoes().catch(() => []);
        const today = new Date().toISOString().slice(0, 10);
        const day = (d: string) => (d ? d.slice(0, 10) : today);
        const usedCats = new Set(shoes.map((s) => s.category).filter(Boolean));

        const urls: { loc: string; lastmod?: string; priority: string; freq: string }[] = [
          { loc: "/", priority: "1.0", freq: "daily", lastmod: today },
          { loc: "/boutique", priority: "0.9", freq: "daily", lastmod: today },
          ...CATEGORIES.filter((c) => usedCats.has(c.slug)).map((c) => ({
            loc: `/boutique/${c.slug}`,
            priority: "0.8",
            freq: "daily",
          })),
          ...brandsOf(shoes).map((b) => ({
            loc: `/marque/${slugBrand(b)}`,
            priority: "0.7",
            freq: "weekly",
          })),
          ...shoes.map((s) => ({
            loc: `/produit/${s.id}`,
            priority: "0.8",
            freq: "weekly",
            lastmod: day(s.created_at),
          })),
          { loc: "/aide", priority: "0.3", freq: "monthly" },
        ];
        const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
        const body =
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          urls
            .map(
              (u) =>
                `  <url><loc>${esc(origin + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}<changefreq>${u.freq}</changefreq><priority>${u.priority}</priority></url>`,
            )
            .join("\n") +
          `\n</urlset>\n`;
        return new Response(body, {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
