import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Lock, Tag, Wallet, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCartLines } from "@/components/shop/CartDrawer";
import { checkPromoCode, createGuestOrder, shoesQuery } from "@/lib/catalog";
import { GOUVERNORATS, formatDT, isTunisianPhone } from "@/lib/format";
import { shippingFor, useShop } from "@/lib/site";
import { cartStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/commande")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shoesQuery()),
  head: () => ({
    meta: [{ title: "Commander — Brands City" }, { name: "robots", content: "noindex" }],
  }),
  component: Checkout,
});

type Form = { name: string; phone: string; gov: string; address: string; note: string };
type Errors = Partial<Record<keyof Form, string>>;

const LAST_ORDER_KEY = "bc_last_order";

function validate(f: Form): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = "Indique ton nom complet";
  if (!isTunisianPhone(f.phone)) e.phone = "Numéro tunisien à 8 chiffres (ex. 24 123 875)";
  if (!f.gov) e.gov = "Choisis ton gouvernorat";
  if (f.address.trim().length < 5) e.address = "Adresse trop courte (rue, ville…)";
  return e;
}

function Checkout() {
  const { lines, subtotal, count } = useCartLines();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState<Form>({ name: "", phone: "", gov: "", address: "", note: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Form) => (v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };
  const SHOP = useShop();

  // Code promo : vérifié côté serveur, puis revérifié à chaque changement du panier
  const [codeInput, setCodeInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; discount: number } | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const applyCode = async (code: string) => {
    if (!code.trim()) return;
    setChecking(true);
    setCodeError(null);
    try {
      setPromo(await checkPromoCode(code.trim(), subtotal));
    } catch (e) {
      setPromo(null);
      setCodeError(e instanceof Error ? e.message : "Code promo invalide");
    } finally {
      setChecking(false);
    }
  };
  useEffect(() => {
    if (promo) void applyCode(promo.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const discount = promo?.discount ?? 0;
  const shipping = shippingFor(subtotal - discount, SHOP);
  const total = Math.max(0, subtotal - discount) + shipping;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-md py-28 text-center">
        <h1 className="font-display text-4xl">Ton panier est vide</h1>
        <Link
          to="/boutique/{-$categorie}"
          params={{}}
          className="mt-6 inline-block rounded-md bg-primary px-6 py-3 font-bold text-primary-foreground"
        >
          Voir la boutique
        </Link>
      </div>
    );
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate(f);
    setErrors(e);
    setServerError(null);
    if (Object.keys(e).length) {
      document.getElementById(`f-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const id = await createGuestOrder({
        p_name: f.name.trim(),
        p_phone: f.phone.replace(/\s/g, ""),
        p_address: `${f.address.trim()}, ${f.gov}`,
        p_note: f.note.trim(),
        p_items: lines.map((l) => ({
          shoeId: l.shoeId,
          colorId: l.colorId,
          size: l.size,
          quantity: l.quantity,
        })),
        p_promo_code: promo?.code,
      });
      sessionStorage.setItem(
        LAST_ORDER_KEY,
        JSON.stringify({
          id,
          name: f.name.trim(),
          subtotal,
          discount,
          shipping,
          promoCode: promo?.code ?? null,
          total,
          items: lines.map((l) => ({
            name: `${l.shoe.brand} ${l.shoe.name}`,
            color: l.color.color_name,
            size: l.size,
            quantity: l.quantity,
            price: l.shoe.price,
            image: l.color.image_url,
          })),
        }),
      );
      cartStore.set([]);
      await qc.invalidateQueries({ queryKey: ["shoes"] });
      navigate({ to: "/merci/$id", params: { id } });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Une erreur est survenue. Réessaie.");
      qc.invalidateQueries({ queryKey: ["shoes"] });
    } finally {
      setBusy(false);
    }
  };

  const field = "h-12 text-base";
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-14">
      <h1 className="font-display text-5xl md:text-6xl">Commande</h1>
      <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
        <Lock className="h-4 w-4" /> Sans création de compte · Paiement à la livraison
      </p>

      <form onSubmit={submit} noValidate className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div className="order-2 space-y-6 lg:order-1">
          <section className="space-y-5">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              1. Tes coordonnées
            </h2>
            <div>
              <Label htmlFor="f-name">Nom complet</Label>
              <Input
                id="f-name"
                autoComplete="name"
                className={cn(field, errors.name && "border-destructive")}
                value={f.name}
                onChange={(e) => set("name")(e.target.value)}
                aria-invalid={!!errors.name}
              />
              {errors.name && <p className="mt-1 text-sm text-destructive">{errors.name}</p>}
            </div>
            <div>
              <Label htmlFor="f-phone">Téléphone</Label>
              <div className="flex">
                <span className="flex items-center rounded-l-md border border-r-0 border-input bg-secondary px-3 text-sm text-muted-foreground">
                  +216
                </span>
                <Input
                  id="f-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="24 123 875"
                  className={cn(field, "rounded-l-none", errors.phone && "border-destructive")}
                  value={f.phone}
                  onChange={(e) => set("phone")(e.target.value.replace(/[^\d ]/g, "").slice(0, 10))}
                  aria-invalid={!!errors.phone}
                />
              </div>
              {errors.phone && <p className="mt-1 text-sm text-destructive">{errors.phone}</p>}
            </div>
          </section>

          <section className="space-y-5">
            <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              2. Livraison
            </h2>
            <div>
              <Label htmlFor="f-gov">Gouvernorat</Label>
              <Select value={f.gov} onValueChange={set("gov")}>
                <SelectTrigger
                  id="f-gov"
                  className={cn(field, errors.gov && "border-destructive")}
                  aria-invalid={!!errors.gov}
                >
                  <SelectValue placeholder="Choisir…" />
                </SelectTrigger>
                <SelectContent>
                  {GOUVERNORATS.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.gov && <p className="mt-1 text-sm text-destructive">{errors.gov}</p>}
            </div>
            <div>
              <Label htmlFor="f-address">Adresse complète</Label>
              <Input
                id="f-address"
                autoComplete="street-address"
                placeholder="Rue, numéro, ville, code postal"
                className={cn(field, errors.address && "border-destructive")}
                value={f.address}
                onChange={(e) => set("address")(e.target.value.slice(0, 250))}
                aria-invalid={!!errors.address}
              />
              {errors.address && <p className="mt-1 text-sm text-destructive">{errors.address}</p>}
            </div>
            <div>
              <Label htmlFor="f-note">Note (facultatif)</Label>
              <Textarea
                id="f-note"
                rows={3}
                placeholder="Repère, horaire de livraison…"
                value={f.note}
                onChange={(e) => set("note")(e.target.value.slice(0, 500))}
              />
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">
              3. Paiement
            </h2>
            <label className="flex items-center gap-3 rounded-md border-2 border-foreground p-4">
              <input type="radio" checked readOnly className="h-4 w-4 accent-[var(--accent)]" />
              <Wallet className="h-5 w-5 text-accent" />
              <span>
                <b>Paiement à la livraison</b>
                <br />
                <span className="text-sm text-muted-foreground">
                  En espèces, à la réception de ta commande
                </span>
              </span>
            </label>
          </section>

          {serverError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
            >
              <p className="font-bold">La commande n'a pas pu être validée</p>
              <p className="mt-1">{serverError}</p>
              <Link to="/panier" className="mt-2 inline-block font-semibold underline">
                Modifier mon panier
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-accent py-5 text-base font-bold uppercase tracking-wider text-accent-foreground transition hover:brightness-110 disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" /> Envoi…
              </>
            ) : (
              <>Confirmer la commande · {formatDT(total)}</>
            )}
          </button>
          <p className="text-center text-xs text-muted-foreground">
            Nous t'appelons pour confirmer avant l'expédition. Une question ? {SHOP.phone}
          </p>
        </div>

        <aside className="order-1 h-fit rounded-lg bg-secondary p-5 lg:order-2 lg:sticky lg:top-24">
          <h2 className="mb-4 font-display text-2xl">Ta commande ({count})</h2>
          <ul className="space-y-3">
            {lines.map((l) => (
              <li key={`${l.shoeId}-${l.colorId}-${l.size}`} className="flex gap-3">
                <div className="relative">
                  <img
                    src={l.color.image_url}
                    alt=""
                    className="h-16 w-16 rounded-md bg-surface object-cover"
                  />
                  <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-foreground px-1 text-[10px] font-bold text-background">
                    {l.quantity}
                  </span>
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium">
                    {l.shoe.brand} {l.shoe.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {l.color.color_name} · Taille {l.size}
                  </p>
                </div>
                <span className="text-sm font-semibold">{formatDT(l.shoe.price * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 border-t border-border pt-4">
            {promo ? (
              <div className="flex items-center justify-between rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <Tag className="h-4 w-4 text-success" /> {promo.code}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPromo(null);
                    setCodeInput("");
                  }}
                  aria-label="Retirer le code"
                  className="rounded p-1 hover:bg-background"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.toUpperCase());
                    setCodeError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void applyCode(codeInput);
                    }
                  }}
                  placeholder="Code promo"
                  aria-label="Code promo"
                  className="h-10 bg-background uppercase"
                  maxLength={30}
                />
                <button
                  type="button"
                  onClick={() => applyCode(codeInput)}
                  disabled={checking || !codeInput.trim()}
                  className="rounded-md bg-foreground px-4 text-sm font-bold text-background disabled:opacity-40"
                >
                  {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : "Appliquer"}
                </button>
              </div>
            )}
            {codeError && <p className="mt-1.5 text-sm text-destructive">{codeError}</p>}
          </div>
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Sous-total</span>
              <span>{formatDT(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-success">
                <span>Réduction ({promo?.code})</span>
                <span>-{formatDT(discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Livraison</span>
              <span>
                {shipping === 0 ? <b className="text-success">Offerte</b> : formatDT(shipping)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-3 text-lg font-extrabold">
              <span>Total</span>
              <span>{formatDT(total)}</span>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
