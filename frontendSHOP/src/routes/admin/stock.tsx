import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Empty } from "@/components/admin/StatusBadge";
import { setSizeQuantity } from "@/lib/admin-api";
import { shoesQuery } from "@/lib/catalog";
import type { Shoe } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/stock")({
  validateSearch: z.object({
    filtre: z.enum(["tout", "faible", "rupture"]).optional().catch(undefined),
  }),
  component: StockPage,
});

const LOW = 2;

function StockPage() {
  const { filtre = "tout" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const { data: shoes = [], isLoading } = useQuery(shoesQuery());
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return shoes
      .flatMap((s) => s.colors.flatMap((c) => c.sizes.map((z) => ({ shoe: s, color: c, size: z }))))
      .filter((r) =>
        filtre === "rupture"
          ? r.size.quantity === 0
          : filtre === "faible"
            ? r.size.quantity > 0 && r.size.quantity <= LOW
            : true,
      )
      .filter(
        (r) =>
          !t ||
          `${r.shoe.brand} ${r.shoe.name} ${r.color.color_name} ${r.size.size}`
            .toLowerCase()
            .includes(t),
      );
  }, [shoes, filtre, q]);

  const all = shoes.flatMap((s) => s.colors.flatMap((c) => c.sizes));
  const counts = {
    tout: all.length,
    faible: all.filter((z) => z.quantity > 0 && z.quantity <= LOW).length,
    rupture: all.filter((z) => z.quantity === 0).length,
  };

  const save = async (shoe: Shoe, sizeId: string, value: number, prev: number) => {
    if (value === prev) return;
    qc.setQueryData<Shoe[]>(["shoes"], (l) =>
      l?.map((s) =>
        s.id !== shoe.id
          ? s
          : {
              ...s,
              colors: s.colors.map((c) => ({
                ...c,
                sizes: c.sizes.map((z) => (z.id === sizeId ? { ...z, quantity: value } : z)),
              })),
            },
      ),
    );
    try {
      await setSizeQuantity(sizeId, value);
      toast.success("Stock mis à jour", { duration: 1200 });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    }
    qc.invalidateQueries({ queryKey: ["shoes"] });
    qc.invalidateQueries({ queryKey: ["shoe", shoe.id] });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Stock</h1>
        <p className="text-sm text-muted-foreground">
          Modifie une quantité puis quitte le champ (ou Entrée) : c'est enregistré.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="scrollbar-none flex gap-2 overflow-x-auto">
          {(["tout", "faible", "rupture"] as const).map((k) => (
            <button
              key={k}
              onClick={() => navigate({ search: { filtre: k === "tout" ? undefined : k } })}
              className={cn(
                "whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-medium sm:px-4",
                filtre === k
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background",
              )}
            >
              {k === "tout" ? "Tout" : k === "faible" ? `Faible (≤ ${LOW})` : "Rupture"}{" "}
              <span className="ml-1 opacity-60">{counts[k]}</span>
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Modèle, couleur, taille…"
            className="h-10 bg-background pl-9"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-background">
        {isLoading ? (
          <Empty>Chargement…</Empty>
        ) : rows.length === 0 ? (
          <Empty>Rien à afficher.</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map(({ shoe, color, size }) => (
              <li key={size.id} className="flex items-center gap-3 px-3 py-2">
                <img
                  src={color.image_url}
                  alt=""
                  className="h-11 w-11 rounded-md bg-surface object-cover"
                />
                <Link
                  to="/admin/produits/$id"
                  params={{ id: shoe.id }}
                  className="min-w-0 flex-1 hover:underline"
                >
                  <p className="truncate text-sm font-medium">
                    {shoe.brand} {shoe.name}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-border"
                      style={{ backgroundColor: color.color_code }}
                    />
                    {color.color_name}
                  </p>
                </Link>
                <span className="w-14 text-center text-sm font-semibold">T{size.size}</span>
                <input
                  key={`${size.id}-${size.quantity}`}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  defaultValue={size.quantity}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                  onBlur={(e) =>
                    save(
                      shoe,
                      size.id,
                      Math.max(0, Math.floor(Number(e.target.value) || 0)),
                      size.quantity,
                    )
                  }
                  className={cn(
                    "h-10 w-16 rounded-md border text-center tabular-nums",
                    size.quantity === 0
                      ? "border-destructive/40 text-destructive"
                      : size.quantity <= LOW
                        ? "border-amber-500/50 text-amber-600"
                        : "border-input",
                  )}
                  aria-label={`Stock ${shoe.name} ${color.color_name} taille ${size.size}`}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
