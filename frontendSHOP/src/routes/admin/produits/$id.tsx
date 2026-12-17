import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, ImagePlus, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Card, PromoBadge } from "@/components/admin/StatusBadge";
import {
  addColor,
  addGalleryImage,
  createShoe,
  deleteColor,
  deleteGalleryImage,
  deleteShoe,
  hasExtendedSchema,
  hasPromoSchema,
  hasGallery,
  saveStock,
  updateColor,
  updateShoe,
  uploadImage,
  type ShoeInput,
} from "@/lib/admin-api";
import { brandsOf, CATEGORIES, shoeQuery, shoesQuery } from "@/lib/catalog";
import { colorStock, formatDT } from "@/lib/format";
import type { Shoe, ShoeColor } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/produits/$id")({ component: EditorPage });

const DEFAULT_SIZES = [39, 40, 41, 42, 43, 44, 45];

function useRefresh(id: string) {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["shoe", id] }),
      qc.invalidateQueries({ queryKey: ["shoes"] }),
    ]);
}

function EditorPage() {
  const { id } = Route.useParams();
  const isNew = id === "nouveau";
  const { data: shoe, isLoading } = useQuery({ ...shoeQuery(id), enabled: !isNew });
  const { data: extended = false } = useQuery({
    queryKey: ["admin", "extended"],
    queryFn: hasExtendedSchema,
    staleTime: Infinity,
  });

  if (!isNew && isLoading)
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  if (!isNew && !shoe)
    return (
      <p className="py-20 text-center text-muted-foreground">
        Produit introuvable.{" "}
        <Link to="/admin/produits" className="underline">
          Retour
        </Link>
      </p>
    );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon">
          <Link to="/admin/produits" aria-label="Retour">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold tracking-tight">
            {isNew ? "Nouveau produit" : `${shoe!.brand} ${shoe!.name}`}
          </h1>
          {!isNew && (
            <p className="text-sm text-muted-foreground">
              {shoe!.colors.length} couleur(s) ·{" "}
              {shoe!.colors.reduce((a, c) => a + colorStock(c), 0)} paires
            </p>
          )}
        </div>
        {!isNew && (
          <Button asChild variant="outline" size="sm">
            <a href={`/produit/${id}`} target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4" /> Voir
            </a>
          </Button>
        )}
      </div>

      {!extended && (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
          Ancien prix, description, catégorie, genre, « Nouveau » et « Vedette » s'activeront après
          l'exécution de <code>supabase/07_storefront.sql</code> dans Supabase.
        </p>
      )}

      <InfoForm shoe={shoe ?? null} extended={extended} key={shoe?.id ?? "new"} />
      {shoe && <Colors shoe={shoe} />}
      {shoe && shoe.colors.length > 0 && (
        <StockMatrix shoe={shoe} key={`m-${shoe.id}-${shoe.colors.length}`} />
      )}
      {shoe && <DangerZone shoe={shoe} />}
    </div>
  );
}

/* ------------------------------------------------ Infos */
// ISO → valeur d'un <input type="datetime-local"> (heure locale)
function toLocalInput(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function InfoForm({ shoe, extended }: { shoe: Shoe | null; extended: boolean }) {
  const navigate = useNavigate();
  const refresh = useRefresh(shoe?.id ?? "");
  const { data: all = [] } = useQuery(shoesQuery());
  const [f, setF] = useState({
    name: shoe?.name ?? "",
    brand: shoe?.brand ?? "",
    // Valeurs brutes (le prix affiché en boutique dépend des dates de promo)
    price: shoe ? String(shoe.raw_price) : "",
    compare: shoe?.raw_compare_at_price != null ? String(shoe.raw_compare_at_price) : "",
    promoStart: toLocalInput(shoe?.promo_starts_at),
    promoEnd: toLocalInput(shoe?.promo_ends_at),
    description: shoe?.description ?? "",
    category: shoe?.category ?? "",
    gender: shoe?.gender ?? "",
    is_original: shoe?.is_original ?? false,
    is_new: shoe?.is_new ?? !shoe,
    is_featured: shoe?.is_featured ?? false,
  });
  const { data: promoSchema = false } = useQuery({
    queryKey: ["admin", "promo-schema"],
    queryFn: hasPromoSchema,
    staleTime: Infinity,
  });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(f.price.replace(",", "."));
    const compare = f.compare ? Number(f.compare.replace(",", ".")) : null;
    if (f.name.trim().length < 2 || f.brand.trim().length < 1) {
      toast.error("Nom et marque obligatoires");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      toast.error("Prix invalide");
      return;
    }
    if (compare !== null && (!Number.isFinite(compare) || compare <= price)) {
      toast.error("L'ancien prix doit être supérieur au prix");
      return;
    }
    const promoStart = f.promoStart ? new Date(f.promoStart).toISOString() : null;
    const promoEnd = f.promoEnd ? new Date(f.promoEnd).toISOString() : null;
    if (promoStart && promoEnd && promoEnd <= promoStart) {
      toast.error("La fin de la promo doit être après le début");
      return;
    }
    const input: ShoeInput = {
      name: f.name.trim(),
      brand: f.brand.trim(),
      price,
      is_original: f.is_original,
      compare_at_price: compare,
      description: f.description.trim() || null,
      category: f.category || null,
      gender: f.gender || null,
      is_new: f.is_new,
      is_featured: f.is_featured,
      // Pas de promo → pas de dates
      promo_starts_at: compare !== null ? promoStart : null,
      promo_ends_at: compare !== null ? promoEnd : null,
    };
    setBusy(true);
    try {
      if (shoe) {
        await updateShoe(shoe.id, input);
        await refresh();
        toast.success("Produit enregistré");
      } else {
        const id = await createShoe(input);
        toast.success("Produit créé — ajoute maintenant ses couleurs");
        navigate({ to: "/admin/produits/$id", params: { id }, replace: true });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <Card title="1. Informations">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="name">Nom du modèle</Label>
            <Input
              id="name"
              value={f.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Air Max 90"
              required
              maxLength={100}
            />
          </div>
          <div>
            <Label htmlFor="brand">Marque</Label>
            <Input
              id="brand"
              list="brands"
              value={f.brand}
              onChange={(e) => set("brand", e.target.value)}
              placeholder="Nike"
              required
              maxLength={50}
            />
            <datalist id="brands">
              {brandsOf(all).map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>
          <div>
            <Label htmlFor="price">Prix (DT)</Label>
            <Input
              id="price"
              inputMode="decimal"
              value={f.price}
              onChange={(e) => set("price", e.target.value)}
              placeholder="289"
              required
            />
          </div>
          <div>
            <Label htmlFor="compare">Ancien prix barré (DT)</Label>
            <Input
              id="compare"
              inputMode="decimal"
              disabled={!extended}
              value={f.compare}
              onChange={(e) => set("compare", e.target.value)}
              placeholder="Laisser vide si pas de promo"
            />
          </div>
          {f.compare && (
            <div className="rounded-lg border border-accent/30 bg-accent/5 p-3 md:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  Promo : {f.price || "?"} DT au lieu de {f.compare} DT
                </p>
                {shoe && <PromoBadge state={shoe.promo_state} />}
              </div>
              {promoSchema ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="pstart" className="text-xs">
                      Début (vide = immédiatement)
                    </Label>
                    <Input
                      id="pstart"
                      type="datetime-local"
                      value={f.promoStart}
                      onChange={(e) => set("promoStart", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="pend" className="text-xs">
                      Fin (vide = sans limite)
                    </Label>
                    <Input
                      id="pend"
                      type="datetime-local"
                      value={f.promoEnd}
                      onChange={(e) => set("promoEnd", e.target.value)}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground sm:col-span-2">
                    En dehors de ces dates, le produit est vendu à {f.compare || "?"} DT
                    automatiquement, sans rien toucher.
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  Pour programmer une date de fin, exécute{" "}
                  <code>supabase/08_content_promos.sql</code>.
                </p>
              )}
            </div>
          )}
          <div>
            <Label htmlFor="cat">Catégorie</Label>
            <select
              id="cat"
              disabled={!extended}
              value={f.category}
              onChange={(e) => set("category", e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
            >
              <option value="">—</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="gender">Genre</Label>
            <select
              id="gender"
              disabled={!extended}
              value={f.gender}
              onChange={(e) => set("gender", e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
            >
              <option value="">—</option>
              <option value="homme">Homme</option>
              <option value="femme">Femme</option>
              <option value="unisexe">Unisexe</option>
              <option value="enfant">Enfant</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="desc">Description</Label>
            <Textarea
              id="desc"
              disabled={!extended}
              rows={3}
              value={f.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Matières, confort, conseils de taille…"
            />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={f.is_original} onCheckedChange={(v) => set("is_original", v)} />{" "}
            Produit original
          </label>
          <label className={cn("flex items-center gap-2 text-sm", !extended && "opacity-50")}>
            <Switch
              disabled={!extended}
              checked={f.is_new}
              onCheckedChange={(v) => set("is_new", v)}
            />{" "}
            Nouveau
          </label>
          <label className={cn("flex items-center gap-2 text-sm", !extended && "opacity-50")}>
            <Switch
              disabled={!extended}
              checked={f.is_featured}
              onCheckedChange={(v) => set("is_featured", v)}
            />{" "}
            En vedette (accueil)
          </label>
        </div>
        <div className="mt-6 flex justify-end">
          <Button type="submit" disabled={busy} className="min-w-36">
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : shoe ? (
              "Enregistrer"
            ) : (
              "Créer le produit"
            )}
          </Button>
        </div>
      </Card>
    </form>
  );
}

/* ------------------------------------------------ Couleurs */
function Colors({ shoe }: { shoe: Shoe }) {
  const [adding, setAdding] = useState(false);
  const { data: gallery = false } = useQuery({
    queryKey: ["admin", "gallery"],
    queryFn: hasGallery,
    staleTime: Infinity,
  });
  return (
    <Card
      title="2. Couleurs & photos"
      action={
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Ajouter une couleur
        </Button>
      }
    >
      {shoe.colors.length === 0 ? (
        <button
          onClick={() => setAdding(true)}
          className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border py-10 text-sm text-muted-foreground hover:border-foreground hover:text-foreground"
        >
          <ImagePlus className="h-8 w-8" /> Ajoute la première couleur avec sa photo
        </button>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shoe.colors.map((c) => (
            <ColorCard key={c.id} shoe={shoe} color={c} gallery={gallery} />
          ))}
        </div>
      )}
      <AddColorDialog shoe={shoe} open={adding} onOpenChange={setAdding} />
    </Card>
  );
}

function FilePick({
  onFiles,
  multiple,
  children,
  className,
}: {
  onFiles: (f: File[]) => void;
  multiple?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => ref.current?.click()}
      onKeyDown={(e) => e.key === "Enter" && ref.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const fs = [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"));
        if (fs.length) onFiles(multiple ? fs : fs.slice(0, 1));
      }}
      className={cn("cursor-pointer", over && "ring-2 ring-accent", className)}
    >
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple={multiple}
        hidden
        onChange={(e) => {
          const fs = [...(e.target.files ?? [])];
          if (fs.length) onFiles(fs);
          e.target.value = "";
        }}
      />
      {children}
    </div>
  );
}

function ColorCard({ shoe, color, gallery }: { shoe: Shoe; color: ShoeColor; gallery: boolean }) {
  const refresh = useRefresh(shoe.id);
  const [name, setName] = useState(color.color_name);
  const [code, setCode] = useState(color.color_code);
  const [busy, setBusy] = useState(false);
  const dirty = name !== color.color_name || code !== color.color_code;
  const extra = color.images.filter((u) => u !== color.image_url);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
      if (ok) toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-border p-3",
        busy && "pointer-events-none opacity-60",
      )}
    >
      <div className="flex gap-3">
        <FilePick
          onFiles={([f]) =>
            f &&
            run(
              async () =>
                updateColor(
                  color.id,
                  { image_url: await uploadImage(f, color.color_name) },
                  color.image_url,
                ),
              "Photo remplacée",
            )
          }
          className="group relative h-28 w-28 shrink-0 overflow-hidden rounded-md bg-surface"
        >
          {color.image_url && (
            <img src={color.image_url} alt="" className="h-full w-full object-cover" />
          )}
          <span className="absolute inset-0 grid place-items-center bg-black/50 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">
            <Upload className="h-5 w-5" />
          </span>
        </FilePick>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex gap-2">
            <input
              type="color"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="h-9 w-10 shrink-0 cursor-pointer rounded border border-input bg-transparent"
              aria-label="Code couleur"
            />
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              aria-label="Nom de la couleur"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {colorStock(color)} paires · {color.sizes.length} tailles
          </p>
          <div className="flex gap-2">
            {dirty && (
              <Button
                size="sm"
                onClick={() =>
                  run(
                    () => updateColor(color.id, { color_name: name.trim(), color_code: code }),
                    "Couleur mise à jour",
                  )
                }
              >
                Enregistrer
              </Button>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Supprimer « {color.color_name} » ?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Sa photo et tout son stock ({colorStock(color)} paires) seront supprimés.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-white hover:bg-destructive/90"
                    onClick={() => run(() => deleteColor(shoe.id, color.id), "Couleur supprimée")}
                  >
                    Supprimer
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </div>
      {gallery && (
        <div className="mt-3 flex flex-wrap gap-2">
          {extra.map((u) => (
            <div key={u} className="group relative h-14 w-14 overflow-hidden rounded bg-surface">
              <img src={u} alt="" className="h-full w-full object-cover" />
              <button
                onClick={() => run(() => deleteGalleryImage(u))}
                className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white opacity-0 group-hover:opacity-100"
                aria-label="Retirer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          <FilePick
            multiple
            onFiles={(fs) =>
              run(async () => {
                for (const [k, f] of fs.entries())
                  await addGalleryImage(
                    shoe.id,
                    color.id,
                    await uploadImage(f, color.color_name),
                    extra.length + k + 1,
                  );
              }, "Photos ajoutées")
            }
            className="grid h-14 w-14 place-items-center rounded border-2 border-dashed border-border text-muted-foreground hover:border-foreground"
          >
            <Plus className="h-4 w-4" />
          </FilePick>
        </div>
      )}
    </div>
  );
}

function AddColorDialog({
  shoe,
  open,
  onOpenChange,
}: {
  shoe: Shoe;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const refresh = useRefresh(shoe.id);
  const existingSizes = useMemo(
    () =>
      [...new Set(shoe.colors.flatMap((c) => c.sizes.map((s) => s.size)))].sort((a, b) => a - b),
    [shoe],
  );
  const [name, setName] = useState("");
  const [code, setCode] = useState("#111111");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const u = URL.createObjectURL(file);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  useEffect(() => {
    if (!open) {
      setName("");
      setFile(null);
      setCode("#111111");
    }
  }, [open]);

  const submit = async () => {
    if (!name.trim()) {
      toast.error("Nom de couleur obligatoire");
      return;
    }
    if (!file) {
      toast.error("Ajoute une photo");
      return;
    }
    setBusy(true);
    try {
      const image = await uploadImage(file, name);
      await addColor(shoe.id, {
        name: name.trim(),
        code,
        image,
        sizes: existingSizes.length ? existingSizes : DEFAULT_SIZES,
      });
      await refresh();
      toast.success("Couleur ajoutée — renseigne son stock ci-dessous");
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouvelle couleur</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <FilePick
            onFiles={([f]) => f && setFile(f)}
            className="grid aspect-video place-items-center overflow-hidden rounded-lg border-2 border-dashed border-border bg-secondary/50 text-sm text-muted-foreground hover:border-foreground"
          >
            {preview ? (
              <img src={preview} alt="" className="h-full w-full object-contain" />
            ) : (
              <span className="flex flex-col items-center gap-2">
                <ImagePlus className="h-8 w-8" />
                Glisse une photo ou clique
              </span>
            )}
          </FilePick>
          <div className="flex gap-2">
            <input
              type="color"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="h-9 w-12 cursor-pointer rounded border border-input"
              aria-label="Code couleur"
            />
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. Blanc / Noir"
              maxLength={50}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Tailles créées à 0 : {(existingSizes.length ? existingSizes : DEFAULT_SIZES).join(", ")}
            . Le stock se règle ensuite dans la matrice.
          </p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Ajouter"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------ Matrice de stock */
function StockMatrix({ shoe }: { shoe: Shoe }) {
  const refresh = useRefresh(shoe.id);
  const initialSizes = useMemo(
    () =>
      [...new Set(shoe.colors.flatMap((c) => c.sizes.map((s) => s.size)))].sort((a, b) => a - b),
    [shoe],
  );
  const initial = useMemo(() => {
    const m: Record<string, number> = {};
    shoe.colors.forEach((c) => c.sizes.forEach((s) => (m[`${c.id}:${s.size}`] = s.quantity)));
    return m;
  }, [shoe]);
  const [sizes, setSizes] = useState<number[]>(initialSizes.length ? initialSizes : DEFAULT_SIZES);
  const [qty, setQty] = useState<Record<string, number>>(initial);
  const [from, setFrom] = useState("36");
  const [to, setTo] = useState("46");
  const [all, setAll] = useState("");
  const [busy, setBusy] = useState(false);

  const get = (c: string, s: number) => qty[`${c}:${s}`] ?? 0;
  const removed = initialSizes.filter((s) => !sizes.includes(s));
  const dirty =
    removed.length > 0 ||
    sizes.some((s) => !initialSizes.includes(s)) ||
    shoe.colors.some((c) => sizes.some((s) => get(c.id, s) !== (initial[`${c.id}:${s}`] ?? -1)));

  const addRange = () => {
    const a = Number(from),
      b = Number(to);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a > b || a < 15 || b > 50) {
      toast.error("Plage invalide");
      return;
    }
    setSizes((p) =>
      [...new Set([...p, ...Array.from({ length: b - a + 1 }, (_, i) => a + i)])].sort(
        (x, y) => x - y,
      ),
    );
  };
  const setAllTo = () => {
    const v = Number(all);
    if (!Number.isInteger(v) || v < 0) return;
    setQty((p) => {
      const n = { ...p };
      shoe.colors.forEach((c) => sizes.forEach((s) => (n[`${c.id}:${s}`] = v)));
      return n;
    });
  };
  const save = async () => {
    setBusy(true);
    try {
      await saveStock(
        shoe.id,
        shoe.colors.flatMap((c) =>
          sizes.map((s) => ({ colorId: c.id, size: s, quantity: get(c.id, s) })),
        ),
        removed,
      );
      await refresh();
      toast.success("Stock enregistré");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title="3. Stock par couleur et taille"
      action={
        dirty ? (
          <span className="text-xs font-medium text-accent">Modifications non enregistrées</span>
        ) : null
      }
    >
      <div className="mb-4 flex flex-wrap items-end gap-2 text-sm">
        <div className="flex items-end gap-1">
          <div>
            <Label className="text-xs">De</Label>
            <Input
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-9 w-16"
              inputMode="numeric"
            />
          </div>
          <div>
            <Label className="text-xs">à</Label>
            <Input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-9 w-16"
              inputMode="numeric"
            />
          </div>
          <Button variant="outline" size="sm" className="h-9" onClick={addRange}>
            Ajouter les tailles
          </Button>
        </div>
        <div className="flex items-end gap-1">
          <div>
            <Label className="text-xs">Tout mettre à</Label>
            <Input
              value={all}
              onChange={(e) => setAll(e.target.value)}
              className="h-9 w-20"
              inputMode="numeric"
              placeholder="0"
            />
          </div>
          <Button variant="outline" size="sm" className="h-9" onClick={setAllTo}>
            Appliquer
          </Button>
        </div>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-background p-2 text-left text-xs font-medium text-muted-foreground">
                Couleur
              </th>
              {sizes.map((s) => (
                <th key={s} className="p-1 text-center">
                  <div className="group relative inline-flex items-center justify-center font-semibold">
                    {s}
                    <button
                      onClick={() => setSizes((p) => p.filter((x) => x !== s))}
                      className="absolute -right-3 -top-1 hidden rounded-full bg-destructive p-0.5 text-white group-hover:block"
                      aria-label={`Retirer la taille ${s}`}
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </th>
              ))}
              <th className="p-2 text-right text-xs font-medium text-muted-foreground">Total</th>
            </tr>
          </thead>
          <tbody>
            {shoe.colors.map((c) => (
              <tr key={c.id}>
                <td className="sticky left-0 z-10 bg-background p-2">
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-border"
                      style={{ backgroundColor: c.color_code }}
                    />
                    <span className="max-w-28 truncate font-medium">{c.color_name}</span>
                  </div>
                </td>
                {sizes.map((s) => {
                  const v = get(c.id, s);
                  return (
                    <td key={s} className="p-0.5">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={v}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) =>
                          setQty((p) => ({
                            ...p,
                            [`${c.id}:${s}`]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          }))
                        }
                        className={cn(
                          "h-10 w-12 rounded-md border text-center tabular-nums outline-none focus:border-foreground focus:ring-2 focus:ring-ring/30",
                          v === 0
                            ? "border-destructive/30 bg-destructive/5 text-destructive"
                            : "border-input bg-background",
                        )}
                        aria-label={`${c.color_name} taille ${s}`}
                      />
                    </td>
                  );
                })}
                <td className="p-2 text-right font-semibold tabular-nums">
                  {sizes.reduce((a, s) => a + get(c.id, s), 0)}
                </td>
              </tr>
            ))}
            <tr>
              <td className="sticky left-0 bg-background p-2 text-xs font-medium text-muted-foreground">
                Total
              </td>
              {sizes.map((s) => (
                <td
                  key={s}
                  className="p-1 text-center text-xs font-semibold tabular-nums text-muted-foreground"
                >
                  {shoe.colors.reduce((a, c) => a + get(c.id, s), 0)}
                </td>
              ))}
              <td className="p-2 text-right font-bold tabular-nums">
                {shoe.colors.reduce((a, c) => a + sizes.reduce((b, s) => b + get(c.id, s), 0), 0)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        {dirty && (
          <Button
            variant="ghost"
            onClick={() => {
              setSizes(initialSizes);
              setQty(initial);
            }}
          >
            Annuler
          </Button>
        )}
        <Button onClick={save} disabled={busy || !dirty} className="min-w-36">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enregistrer le stock"}
        </Button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------ Suppression */
function DangerZone({ shoe }: { shoe: Shoe }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 p-4">
      <div>
        <p className="font-semibold">Supprimer ce produit</p>
        <p className="text-sm text-muted-foreground">
          Photos, couleurs et stock seront supprimés définitivement.
        </p>
      </div>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="outline"
            className="border-destructive/40 text-destructive hover:text-destructive"
            disabled={busy}
          >
            <Trash2 className="h-4 w-4" /> Supprimer
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Supprimer « {shoe.brand} {shoe.name} » ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Action irréversible. Attention : les lignes de ce produit dans les anciennes commandes
              seront aussi supprimées (le total des commandes reste inchangé). Pour simplement le
              retirer de la vente, mets son stock à 0. Prix actuel : {formatDT(shoe.price)}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={async () => {
                setBusy(true);
                try {
                  await deleteShoe(shoe.id);
                  await qc.invalidateQueries({ queryKey: ["shoes"] });
                  toast.success("Produit supprimé");
                  navigate({ to: "/admin/produits" });
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Erreur");
                  setBusy(false);
                }
              }}
            >
              Supprimer définitivement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
