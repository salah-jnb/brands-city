import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, Empty, PromoBadge } from "@/components/admin/StatusBadge";
import {
  deletePromoCode,
  fetchPromoCodes,
  hasPromoSchema,
  savePromoCode,
  type PromoCode,
  type PromoCodeInput,
} from "@/lib/admin-api";
import { shoesQuery } from "@/lib/catalog";
import { formatDT, timeLeft } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/promos")({ component: PromosPage });

const KEY = ["admin", "promo-codes"] as const;

function codeState(c: PromoCode) {
  const now = Date.now();
  if (!c.active) return { l: "Désactivé", tone: "bg-zinc-500/15 text-zinc-500" };
  if (c.starts_at && new Date(c.starts_at).getTime() > now)
    return { l: "Programmé", tone: "bg-sky-500/15 text-sky-600" };
  if (c.ends_at && new Date(c.ends_at).getTime() <= now)
    return { l: "Expiré", tone: "bg-zinc-500/15 text-zinc-500" };
  if (c.max_uses != null && c.uses >= c.max_uses)
    return { l: "Épuisé", tone: "bg-amber-500/15 text-amber-600" };
  return { l: "Actif", tone: "bg-emerald-500/15 text-emerald-600" };
}

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : null;

function PromosPage() {
  const { data: ready, isLoading: probing } = useQuery({
    queryKey: ["admin", "promo-schema"],
    queryFn: hasPromoSchema,
    staleTime: Infinity,
  });
  const { data: codes = [], isLoading } = useQuery({
    queryKey: KEY,
    queryFn: fetchPromoCodes,
    enabled: !!ready,
  });
  const { data: shoes = [] } = useQuery(shoesQuery());
  const [editing, setEditing] = useState<PromoCode | "new" | null>(null);
  const onSale = shoes.filter((s) => s.promo_state !== "none");

  if (probing) return null;
  if (!ready) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Promos</h1>
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
          Exécute <code>supabase/08_content_promos.sql</code> dans Supabase → SQL Editor pour
          activer les codes promo et les promos programmées.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Promos</h1>
          <p className="text-sm text-muted-foreground">Codes promo et produits en réduction.</p>
        </div>
        <Button
          className="bg-accent text-accent-foreground hover:bg-accent/90"
          onClick={() => setEditing("new")}
        >
          <Plus className="h-4 w-4" /> Nouveau code
        </Button>
      </div>

      <Card title={`Codes promo (${codes.length})`}>
        {isLoading ? (
          <Empty>Chargement…</Empty>
        ) : codes.length === 0 ? (
          <Empty>Aucun code. Crée par exemple « BIENVENUE10 » pour -10 %.</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {codes.map((c) => {
              const st = codeState(c);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(c.code);
                      toast.success("Code copié");
                    }}
                    className="flex items-center gap-1.5 rounded-md border border-dashed border-foreground/40 px-2.5 py-1 font-mono text-sm font-bold"
                    title="Copier"
                  >
                    {c.code} <Copy className="h-3 w-3 opacity-50" />
                  </button>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold">
                      {c.kind === "percent" ? `-${c.value} %` : `-${formatDT(c.value)}`}
                      {c.min_subtotal > 0 && (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          dès {formatDT(c.min_subtotal)}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.uses} utilisation{c.uses > 1 ? "s" : ""}
                      {c.max_uses != null && ` / ${c.max_uses}`}
                      {c.ends_at && ` · jusqu'au ${fmtDate(c.ends_at)}`}
                      {c.starts_at &&
                        new Date(c.starts_at).getTime() > Date.now() &&
                        ` · dès le ${fmtDate(c.starts_at)}`}
                    </p>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", st.tone)}>
                    {st.l}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setEditing(c)}
                    aria-label="Modifier"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DeleteCode code={c} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card title={`Produits en promo (${onSale.length})`}>
        {onSale.length === 0 ? (
          <Empty>
            Aucun produit en promo. Ouvre un produit et remplis « Ancien prix barré » (et une date
            de fin si tu veux).
          </Empty>
        ) : (
          <ul className="divide-y divide-border">
            {onSale.map((s) => (
              <li key={s.id}>
                <Link
                  to="/admin/produits/$id"
                  params={{ id: s.id }}
                  className="flex items-center gap-3 py-3 hover:bg-secondary/40"
                >
                  <img
                    src={s.image_url}
                    alt=""
                    className="h-12 w-12 rounded-md bg-surface object-cover"
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-medium">
                      {s.brand} {s.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDT(s.raw_price)} au lieu de {formatDT(s.raw_compare_at_price ?? 0)}
                      {s.promo_state === "active" &&
                        s.promo_ends_at &&
                        ` · fin dans ${timeLeft(s.promo_ends_at) ?? "—"}`}
                      {s.promo_state === "scheduled" &&
                        s.promo_starts_at &&
                        ` · commence le ${fmtDate(s.promo_starts_at)}`}
                    </p>
                  </div>
                  <PromoBadge state={s.promo_state} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {editing && (
        <CodeDialog code={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function DeleteCode({ code }: { code: PromoCode }) {
  const qc = useQueryClient();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          aria-label="Supprimer"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Supprimer le code {code.code} ?</AlertDialogTitle>
          <AlertDialogDescription>
            Les commandes déjà passées avec ce code ne changent pas. Pour l'arrêter temporairement,
            désactive-le plutôt.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Annuler</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={async () => {
              try {
                await deletePromoCode(code.id);
                toast.success("Code supprimé");
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Erreur");
              }
              qc.invalidateQueries({ queryKey: KEY });
            }}
          >
            Supprimer
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

function CodeDialog({ code, onClose }: { code: PromoCode | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    code: code?.code ?? "",
    kind: code?.kind ?? ("percent" as "percent" | "fixed"),
    value: code ? String(code.value) : "",
    min: code?.min_subtotal ? String(code.min_subtotal) : "",
    start: toLocal(code?.starts_at ?? null),
    end: toLocal(code?.ends_at ?? null),
    max: code?.max_uses != null ? String(code.max_uses) : "",
    active: code?.active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    const value = Number(f.value.replace(",", "."));
    const min = f.min ? Number(f.min.replace(",", ".")) : 0;
    const max = f.max ? Number(f.max) : null;
    if (!/^[A-Z0-9_-]{3,30}$/.test(f.code)) {
      toast.error("Code : 3 à 30 lettres, chiffres, - ou _");
      return;
    }
    if (!Number.isFinite(value) || value <= 0 || (f.kind === "percent" && value > 100)) {
      toast.error(f.kind === "percent" ? "Pourcentage entre 1 et 100" : "Montant invalide");
      return;
    }
    if (!Number.isFinite(min) || min < 0 || (max !== null && (!Number.isInteger(max) || max < 1))) {
      toast.error("Minimum ou nombre d'utilisations invalide");
      return;
    }
    const input: PromoCodeInput = {
      code: f.code,
      kind: f.kind,
      value,
      min_subtotal: min,
      starts_at: f.start ? new Date(f.start).toISOString() : null,
      ends_at: f.end ? new Date(f.end).toISOString() : null,
      max_uses: max,
      active: f.active,
    };
    if (input.starts_at && input.ends_at && input.ends_at <= input.starts_at) {
      toast.error("La date de fin doit être après le début");
      return;
    }
    setBusy(true);
    try {
      await savePromoCode(input, code?.id);
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success(code ? "Code mis à jour" : "Code créé");
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{code ? `Modifier ${code.code}` : "Nouveau code promo"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="pc-code">Code</Label>
            <Input
              id="pc-code"
              value={f.code}
              onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s/g, ""))}
              placeholder="BIENVENUE10"
              className="font-mono uppercase"
              maxLength={30}
              autoFocus
            />
          </div>
          <div>
            <Label>Type de réduction</Label>
            <div className="mt-1 flex rounded-md border border-input p-0.5">
              {(["percent", "fixed"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => set("kind", k)}
                  className={cn(
                    "flex-1 rounded px-3 py-1.5 text-sm font-medium",
                    f.kind === k ? "bg-foreground text-background" : "text-muted-foreground",
                  )}
                >
                  {k === "percent" ? "Pourcentage" : "Montant fixe"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label htmlFor="pc-value">
              {f.kind === "percent" ? "Réduction (%)" : "Réduction (DT)"}
            </Label>
            <Input
              id="pc-value"
              inputMode="decimal"
              value={f.value}
              onChange={(e) => set("value", e.target.value)}
              placeholder={f.kind === "percent" ? "10" : "20"}
            />
          </div>
          <div>
            <Label htmlFor="pc-min">Minimum d'achat (DT)</Label>
            <Input
              id="pc-min"
              inputMode="decimal"
              value={f.min}
              onChange={(e) => set("min", e.target.value)}
              placeholder="Aucun"
            />
          </div>
          <div>
            <Label htmlFor="pc-max">Utilisations max.</Label>
            <Input
              id="pc-max"
              inputMode="numeric"
              value={f.max}
              onChange={(e) => set("max", e.target.value.replace(/\D/g, ""))}
              placeholder="Illimité"
            />
          </div>
          <div>
            <Label htmlFor="pc-start">Début</Label>
            <Input
              id="pc-start"
              type="datetime-local"
              value={f.start}
              onChange={(e) => set("start", e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="pc-end">Fin</Label>
            <Input
              id="pc-end"
              type="datetime-local"
              value={f.end}
              onChange={(e) => set("end", e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <Switch checked={f.active} onCheckedChange={(v) => set("active", v)} /> Code actif
          </label>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : code ? (
              "Enregistrer"
            ) : (
              "Créer le code"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
