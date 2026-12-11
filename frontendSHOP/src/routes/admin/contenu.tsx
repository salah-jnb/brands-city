import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/admin/StatusBadge";
import { uploadImage } from "@/lib/admin-api";
import { saveSite, siteQuery, type Campaign, type HeroSlide, type SiteContent } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/contenu")({ component: ContentPage });

// Destinations proposées pour les boutons (un lien libre reste possible)
const LINKS = [
  { v: "/boutique", l: "Toute la boutique" },
  { v: "/boutique?sort=new", l: "Nouveautés" },
  { v: "/boutique?promo=true", l: "Promos" },
  { v: "/boutique?genre=homme", l: "Homme" },
  { v: "/boutique?genre=femme", l: "Femme" },
  { v: "/aide", l: "Aide" },
];

function useSave() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const save = async <K extends keyof SiteContent>(key: K, value: SiteContent[K], ok: string) => {
    setBusy(key);
    try {
      await saveSite(key, value);
      await qc.invalidateQueries({ queryKey: ["site"] });
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(null);
    }
  };
  return { save, busy };
}

function ContentPage() {
  const { data: site, isLoading } = useQuery(siteQuery());
  if (isLoading || !site)
    return (
      <div className="grid h-48 place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Contenu du site</h1>
          <p className="text-sm text-muted-foreground">
            Ce que voient tes clients sur la page d'accueil.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href="/" target="_blank" rel="noreferrer">
            <ExternalLink className="h-4 w-4" /> Voir l'accueil
          </a>
        </Button>
      </div>
      {!site.available && (
        <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
          Exécute <code>supabase/08_content_promos.sql</code> dans Supabase pour pouvoir
          enregistrer. En attendant, le site utilise le contenu par défaut affiché ci-dessous.
        </p>
      )}
      <Announcement initial={site.announcement} disabled={!site.available} />
      <Hero initial={site.hero} disabled={!site.available} />
      <CampaignEditor initial={site.campaign} disabled={!site.available} />
    </div>
  );
}

/* ---------------- Barre d'annonce ---------------- */
function Announcement({ initial, disabled }: { initial: string[]; disabled: boolean }) {
  const [msgs, setMsgs] = useState(initial);
  const { save, busy } = useSave();
  const dirty = JSON.stringify(msgs) !== JSON.stringify(initial);
  return (
    <Card title="Barre d'annonce (tout en haut)">
      <div className="space-y-2">
        {msgs.map((m, k) => (
          <div key={k} className="flex gap-2">
            <Input
              value={m}
              maxLength={80}
              onChange={(e) => setMsgs((p) => p.map((x, j) => (j === k ? e.target.value : x)))}
            />
            <Button
              size="icon"
              variant="ghost"
              aria-label="Retirer"
              onClick={() => setMsgs((p) => p.filter((_, j) => j !== k))}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ))}
        {msgs.length === 0 && (
          <p className="text-sm text-muted-foreground">Aucun message : la barre est masquée.</p>
        )}
      </div>
      <div className="mt-4 flex justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setMsgs((p) => [...p, ""])}
          disabled={msgs.length >= 8}
        >
          <Plus className="h-4 w-4" /> Ajouter un message
        </Button>
        <Button
          size="sm"
          disabled={disabled || !dirty || busy === "announcement"}
          onClick={() =>
            save(
              "announcement",
              msgs.map((m) => m.trim()).filter(Boolean),
              "Barre d'annonce enregistrée",
            )
          }
        >
          {busy === "announcement" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enregistrer"}
        </Button>
      </div>
    </Card>
  );
}

/* ---------------- Image ---------------- */
function ImageField({
  value,
  onChange,
  label,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      onChange(await uploadImage(f, label));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Envoi impossible");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => ref.current?.click()}
      onKeyDown={(e) => e.key === "Enter" && ref.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void pick(e.dataTransfer.files[0]);
      }}
      className={cn(
        "group relative grid cursor-pointer place-items-center overflow-hidden rounded-lg border-2 border-dashed border-border bg-secondary/50 text-sm text-muted-foreground hover:border-foreground",
        className,
      )}
    >
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {value ? (
        <img src={value} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span className="flex flex-col items-center gap-1">
          <ImagePlus className="h-6 w-6" />
          Ajouter une image
        </span>
      )}
      {value && (
        <span className="absolute inset-0 grid place-items-center bg-black/50 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">
          Changer l'image
        </span>
      )}
      {busy && (
        <span className="absolute inset-0 grid place-items-center bg-background/70">
          <Loader2 className="h-5 w-5 animate-spin" />
        </span>
      )}
    </div>
  );
}

function LinkField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const preset = LINKS.some((l) => l.v === value);
  return (
    <div className="flex gap-2">
      <select
        aria-label="Destination"
        value={preset ? value : "custom"}
        onChange={(e) => e.target.value !== "custom" && onChange(e.target.value)}
        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
      >
        {LINKS.map((l) => (
          <option key={l.v} value={l.v}>
            {l.l}
          </option>
        ))}
        <option value="custom">Autre lien…</option>
      </select>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="/boutique ou https://…"
        className="flex-1"
      />
    </div>
  );
}

/* ---------------- Hero ---------------- */
const EMPTY_SLIDE: HeroSlide = {
  image: "",
  kicker: "",
  title: "",
  ctaLabel: "Acheter maintenant",
  ctaLink: "/boutique",
};

function Hero({ initial, disabled }: { initial: HeroSlide[]; disabled: boolean }) {
  const [slides, setSlides] = useState(initial);
  const { save, busy } = useSave();
  const dirty = JSON.stringify(slides) !== JSON.stringify(initial);
  const upd = (k: number, p: Partial<HeroSlide>) =>
    setSlides((s) => s.map((x, j) => (j === k ? { ...x, ...p } : x)));
  const move = (k: number, d: -1 | 1) =>
    setSlides((s) => {
      const n = [...s];
      const j = k + d;
      if (j < 0 || j >= n.length) return s;
      [n[k], n[j]] = [n[j]!, n[k]!];
      return n;
    });
  const submit = () => {
    if (slides.some((s) => !s.image || !s.title.trim())) {
      toast.error("Chaque diapositive doit avoir une image et un titre");
      return;
    }
    void save("hero", slides, "Hero enregistré");
  };

  return (
    <Card title="Grande image d'accueil (hero)">
      {slides.length === 0 && (
        <p className="mb-4 rounded-md bg-secondary p-3 text-sm text-muted-foreground">
          Aucune diapositive personnalisée : le site affiche automatiquement la photo du magasin et
          tes promos en cours.
        </p>
      )}
      <div className="space-y-4">
        {slides.map((s, k) => (
          <div
            key={k}
            className="grid gap-3 rounded-lg border border-border p-3 md:grid-cols-[220px_1fr]"
          >
            <ImageField
              value={s.image}
              onChange={(v) => upd(k, { image: v })}
              label={`hero-${k + 1}`}
              className="aspect-[4/3] md:aspect-auto md:min-h-48"
            />
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Diapositive {k + 1}
                </span>
                <div className="flex">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Monter"
                    disabled={k === 0}
                    onClick={() => move(k, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Descendre"
                    disabled={k === slides.length - 1}
                    onClick={() => move(k, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Supprimer"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setSlides((p) => p.filter((_, j) => j !== k))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <div>
                <Label htmlFor={`h-k-${k}`} className="text-xs">
                  Petit texte (pastille orange)
                </Label>
                <Input
                  id={`h-k-${k}`}
                  value={s.kicker}
                  maxLength={40}
                  onChange={(e) => upd(k, { kicker: e.target.value })}
                  placeholder="Nouvelle collection"
                />
              </div>
              <div>
                <Label htmlFor={`h-t-${k}`} className="text-xs">
                  Grand titre (Entrée = retour à la ligne)
                </Label>
                <Textarea
                  id={`h-t-${k}`}
                  rows={2}
                  value={s.title}
                  maxLength={60}
                  onChange={(e) => upd(k, { title: e.target.value })}
                  placeholder={"Marche\navec style"}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
                <div>
                  <Label htmlFor={`h-b-${k}`} className="text-xs">
                    Texte du bouton
                  </Label>
                  <Input
                    id={`h-b-${k}`}
                    value={s.ctaLabel}
                    maxLength={30}
                    onChange={(e) => upd(k, { ctaLabel: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor={`h-l-${k}`} className="text-xs">
                    Le bouton mène à
                  </Label>
                  <LinkField
                    id={`h-l-${k}`}
                    value={s.ctaLink}
                    onChange={(v) => upd(k, { ctaLink: v })}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSlides((p) => [...p, { ...EMPTY_SLIDE }])}
          disabled={slides.length >= 5}
        >
          <Plus className="h-4 w-4" /> Ajouter une diapositive
        </Button>
        <Button size="sm" disabled={disabled || !dirty || busy === "hero"} onClick={submit}>
          {busy === "hero" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enregistrer"}
        </Button>
      </div>
    </Card>
  );
}

/* ---------------- Bannière campagne ---------------- */
function CampaignEditor({ initial, disabled }: { initial: Campaign; disabled: boolean }) {
  const [c, setC] = useState(initial);
  const { save, busy } = useSave();
  const dirty = JSON.stringify(c) !== JSON.stringify(initial);
  const set = (p: Partial<Campaign>) => setC((x) => ({ ...x, ...p }));
  return (
    <Card
      title="Bannière noire (milieu de l'accueil)"
      action={
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={c.enabled} onCheckedChange={(v) => set({ enabled: v })} /> Affichée
        </label>
      }
    >
      <div className={cn("grid gap-4 md:grid-cols-[220px_1fr]", !c.enabled && "opacity-50")}>
        <div className="space-y-2">
          <ImageField
            value={c.image}
            onChange={(v) => set({ image: v })}
            label="campagne"
            className="aspect-square"
          />
          {c.image ? (
            <button
              className="text-xs text-muted-foreground underline"
              onClick={() => set({ image: "" })}
            >
              Retirer l'image
            </button>
          ) : (
            <p className="text-xs text-muted-foreground">
              Sans image : un produit en vedette est affiché.
            </p>
          )}
        </div>
        <div className="space-y-3">
          <div>
            <Label htmlFor="c-k" className="text-xs">
              Petit texte orange
            </Label>
            <Input
              id="c-k"
              value={c.kicker}
              maxLength={40}
              onChange={(e) => set({ kicker: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="c-t" className="text-xs">
              Grand titre (Entrée = retour à la ligne)
            </Label>
            <Textarea
              id="c-t"
              rows={2}
              value={c.title}
              maxLength={60}
              onChange={(e) => set({ title: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="c-x" className="text-xs">
              Texte
            </Label>
            <Textarea
              id="c-x"
              rows={3}
              value={c.text}
              maxLength={300}
              onChange={(e) => set({ text: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <div>
              <Label htmlFor="c-b" className="text-xs">
                Texte du bouton
              </Label>
              <Input
                id="c-b"
                value={c.ctaLabel}
                maxLength={30}
                onChange={(e) => set({ ctaLabel: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="c-l" className="text-xs">
                Le bouton mène à
              </Label>
              <LinkField id="c-l" value={c.ctaLink} onChange={(v) => set({ ctaLink: v })} />
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button
          size="sm"
          disabled={disabled || !dirty || busy === "campaign"}
          onClick={() => save("campaign", c, "Bannière enregistrée")}
        >
          {busy === "campaign" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enregistrer"}
        </Button>
      </div>
    </Card>
  );
}
