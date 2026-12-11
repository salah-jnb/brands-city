import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  LayoutTemplate,
  Loader2,
  TicketPercent,
  Users,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/admin/StatusBadge";
import { NotificationSettings } from "@/components/admin/NotificationSettings";
import { hasExtendedSchema, hasGallery, hasPromoSchema } from "@/lib/admin-api";
import { saveSite, shippingText, siteQuery, type ShopSettings } from "@/lib/site";

export const Route = createFileRoute("/admin/parametres")({ component: SettingsPage });

function SettingsPage() {
  const { data: site } = useQuery(siteQuery());
  const probe = (key: string, fn: () => Promise<boolean>) => ({
    queryKey: ["admin", key],
    queryFn: fn,
    staleTime: Infinity,
  });
  const { data: extended } = useQuery(probe("extended", hasExtendedSchema));
  const { data: gallery } = useQuery(probe("gallery", hasGallery));
  const { data: promos } = useQuery(probe("promo-schema", hasPromoSchema));

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Paramètres</h1>

      {/* Raccourcis (utile sur mobile, où ces pages ne sont pas dans la barre du bas) */}
      <div className="grid gap-2 sm:grid-cols-3 md:hidden">
        {[
          { to: "/admin/contenu", l: "Contenu du site", Icon: LayoutTemplate },
          { to: "/admin/promos", l: "Promos & codes", Icon: TicketPercent },
          { to: "/admin/clients", l: "Clients", Icon: Users },
        ].map(({ to, l, Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center gap-3 rounded-xl border border-border bg-background p-4 font-medium"
          >
            <Icon className="h-5 w-5 text-accent" /> {l}{" "}
            <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" />
          </Link>
        ))}
      </div>

      <NotificationSettings />

      {site && (
        <ShopForm
          initial={site.settings}
          available={site.available}
          key={JSON.stringify(site.settings)}
        />
      )}

      <Card title="Base de données">
        <ul className="space-y-2 text-sm">
          <Check ok={extended} label="Ancien prix, catégorie, genre, vedette (migration 07)" />
          <Check ok={gallery} label="Galerie de photos par couleur (migration 07)" />
          <Check ok={promos} label="Codes promo, promos programmées, livraison (migration 08)" />
          <Check ok={site?.available} label="Contenu et réglages modifiables (migration 08)" />
        </ul>
        {[extended, gallery, promos, site?.available].includes(false) && (
          <p className="mt-4 rounded-md bg-secondary p-3 text-sm text-muted-foreground">
            Exécute dans l'ordre{" "}
            <code className="font-semibold text-foreground">supabase/07_storefront.sql</code> puis{" "}
            <code className="font-semibold text-foreground">supabase/08_content_promos.sql</code>{" "}
            dans Supabase → SQL Editor. Aucune donnée existante n'est supprimée.
          </p>
        )}
      </Card>
    </div>
  );
}

function ShopForm({ initial, available }: { initial: ShopSettings; available: boolean }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    ...initial,
    freeShippingThreshold: String(initial.freeShippingThreshold || ""),
    shippingFee: String(initial.shippingFee || ""),
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));
  const num = (v: string) => (v.trim() ? Number(v.replace(",", ".")) : 0);
  const preview: ShopSettings = {
    ...f,
    freeShippingThreshold: num(f.freeShippingThreshold),
    shippingFee: num(f.shippingFee),
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      ![preview.freeShippingThreshold, preview.shippingFee].every(
        (n) => Number.isFinite(n) && n >= 0,
      )
    ) {
      toast.error("Montants de livraison invalides");
      return;
    }
    if (f.phone.replace(/\D/g, "").length < 8 || f.whatsapp.replace(/\D/g, "").length < 8) {
      toast.error("Téléphone ou WhatsApp invalide");
      return;
    }
    for (const k of ["facebook", "instagram", "tiktok", "maps"] as const) {
      if (f[k] && !/^https:\/\//.test(f[k])) {
        toast.error(`Le lien ${k} doit commencer par https://`);
        return;
      }
    }
    setBusy(true);
    try {
      await saveSite("settings", { ...preview, whatsapp: f.whatsapp.replace(/\D/g, "") });
      await qc.invalidateQueries({ queryKey: ["site"] });
      toast.success("Réglages enregistrés");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <Card title="Boutique">
        <div className="space-y-6">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Livraison
            </legend>
            <div>
              <Label htmlFor="s-fee">Frais de livraison (DT)</Label>
              <Input
                id="s-fee"
                inputMode="decimal"
                value={f.shippingFee}
                onChange={set("shippingFee")}
                placeholder="0 = toujours offerte"
              />
            </div>
            <div>
              <Label htmlFor="s-free">Offerte à partir de (DT)</Label>
              <Input
                id="s-free"
                inputMode="decimal"
                value={f.freeShippingThreshold}
                onChange={set("freeShippingThreshold")}
                placeholder="Vide = jamais offerte"
              />
            </div>
            <p className="rounded-md bg-secondary p-2.5 text-sm sm:col-span-2">
              Aperçu pour les clients : <b>{shippingText(preview)}</b>
            </p>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Contact
            </legend>
            <div>
              <Label htmlFor="s-phone">Téléphone affiché</Label>
              <Input
                id="s-phone"
                value={f.phone}
                onChange={set("phone")}
                placeholder="24 123 875"
              />
            </div>
            <div>
              <Label htmlFor="s-wa">WhatsApp (avec 216)</Label>
              <Input
                id="s-wa"
                inputMode="numeric"
                value={f.whatsapp}
                onChange={set("whatsapp")}
                placeholder="21624123875"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="s-maps">Lien Google Maps du magasin</Label>
              <Input
                id="s-maps"
                value={f.maps}
                onChange={set("maps")}
                placeholder="https://maps.app.goo.gl/…"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Google Maps → ton magasin → Partager → Copier le lien.
              </p>
            </div>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-3">
            <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Réseaux sociaux
            </legend>
            <div>
              <Label htmlFor="s-ig">Instagram</Label>
              <Input id="s-ig" value={f.instagram} onChange={set("instagram")} />
            </div>
            <div>
              <Label htmlFor="s-tt">TikTok</Label>
              <Input id="s-tt" value={f.tiktok} onChange={set("tiktok")} />
            </div>
            <div>
              <Label htmlFor="s-fb">Facebook</Label>
              <Input id="s-fb" value={f.facebook} onChange={set("facebook")} />
            </div>
          </fieldset>
        </div>
        <div className="mt-6 flex justify-end">
          <Button type="submit" disabled={busy || !available} className="min-w-36">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enregistrer"}
          </Button>
        </div>
      </Card>
    </form>
  );
}

function Check({ ok, label }: { ok: boolean | undefined; label: string }) {
  return (
    <li className="flex items-center gap-2">
      {ok ? (
        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
      ) : (
        <CircleAlert className="h-4 w-4 text-amber-500" />
      )}
      <span className={ok ? "" : "text-muted-foreground"}>{label}</span>
      <span className="ml-auto text-xs font-medium">
        {ok === undefined ? "…" : ok ? "Actif" : "À activer"}
      </span>
    </li>
  );
}
