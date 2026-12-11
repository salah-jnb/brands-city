import { Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useShoes } from "@/lib/catalog";
import { formatDT } from "@/lib/format";
import { pushSearch, searchStore } from "@/lib/store";

const POPULAR = ["Nike", "New Balance", "Running", "Blanc", "Promo", "Adidas"];

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const recent = searchStore.use();
  const SHOES = useShoes();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return SHOES.filter((s) =>
      [
        s.name,
        s.brand,
        s.category ?? "",
        s.compare_at_price ? "promo" : "",
        ...s.colors.map((c) => c.color_name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(t),
    ).slice(0, 8);
  }, [q, SHOES]);
  if (!open) return null;
  const pick = () => {
    if (q.trim()) pushSearch(q.trim());
    onClose();
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recherche"
      className="fixed inset-0 z-[60] overflow-y-auto bg-background animate-fade-up"
    >
      <div className="mx-auto max-w-4xl px-4 py-6 md:py-10">
        <div className="flex items-center gap-3 border-b-2 border-foreground pb-3">
          <Search className="h-6 w-6 shrink-0" />
          <input
            ref={ref}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher un modèle, une marque…"
            aria-label="Rechercher"
            className="min-w-0 flex-1 bg-transparent text-xl font-medium outline-hidden md:text-3xl"
          />
          <button onClick={onClose} aria-label="Fermer la recherche" className="p-2">
            <X className="h-6 w-6" />
          </button>
        </div>
        {!q && (
          <div className="mt-8 space-y-8">
            <div>
              <p className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                Recherches populaires
              </p>
              <div className="flex flex-wrap gap-2">
                {POPULAR.map((p) => (
                  <button
                    key={p}
                    onClick={() => setQ(p)}
                    className="rounded-full border border-border px-4 py-2 text-sm hover:border-foreground"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            {recent.length > 0 && (
              <div>
                <p className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Recherches récentes
                </p>
                <div className="flex flex-wrap gap-2">
                  {recent.map((p) => (
                    <button
                      key={p}
                      onClick={() => setQ(p)}
                      className="rounded-full bg-secondary px-4 py-2 text-sm"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {q && (
          <div className="mt-6">
            <p className="mb-3 text-sm text-muted-foreground">
              {results.length} résultat{results.length > 1 ? "s" : ""}
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {results.map((s) => (
                <li key={s.id}>
                  <Link
                    to="/produit/$id"
                    params={{ id: s.id }}
                    onClick={pick}
                    className="flex items-center gap-3 rounded-md p-2 hover:bg-secondary"
                  >
                    <img
                      src={s.image_url}
                      alt=""
                      className="h-16 w-16 rounded-md bg-surface object-cover"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                        {s.brand}
                      </p>
                      <p className="truncate font-medium">{s.name}</p>
                      <p className="text-sm font-bold">{formatDT(s.price)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
