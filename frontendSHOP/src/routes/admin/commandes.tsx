import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { MapPin, MessageCircle, Phone, Printer, Search, StickyNote } from "lucide-react";
import { useMemo, useState } from "react";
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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Empty, StatusBadge } from "@/components/admin/StatusBadge";
import {
  fetchOrders,
  ordersQueryKey,
  STATUSES,
  updateOrderStatus,
  type Order,
  type OrderStatus,
} from "@/lib/admin-api";
import { formatDT } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/commandes")({
  validateSearch: z.object({
    statut: z
      .enum(["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"])
      .optional()
      .catch(undefined),
    q: z.string().optional().catch(undefined),
    id: z.string().optional().catch(undefined),
  }),
  component: OrdersPage,
});

const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  Pending: { to: "Confirmed", label: "Confirmer" },
  Confirmed: { to: "Shipped", label: "Marquer expédiée" },
  Shipped: { to: "Delivered", label: "Marquer livrée" },
};

const fmtDate = (d: string) =>
  new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
const intlPhone = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length === 8 ? `216${d}` : d;
};

function OrdersPage() {
  const { statut, q, id } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ordersQueryKey,
    queryFn: fetchOrders,
    refetchInterval: 30_000,
  });
  const [text, setText] = useState(q ?? "");
  const [range, setRange] = useState<"all" | "today" | "7" | "30">("all");
  const [confirmCancel, setConfirmCancel] = useState<Order | null>(null);

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      updateOrderStatus(id, status),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ordersQueryKey });
      const prev = qc.getQueryData<Order[]>(ordersQueryKey);
      qc.setQueryData<Order[]>(ordersQueryKey, (l) =>
        l?.map((o) => (o.id === id ? { ...o, status } : o)),
      );
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(ordersQueryKey, ctx.prev);
      toast.error(e instanceof Error ? e.message : "Erreur");
    },
    onSuccess: (_d, v) => {
      toast.success(`Commande #${v.id} : ${STATUSES.find((s) => s.v === v.status)?.l}`);
      qc.invalidateQueries({ queryKey: ["shoes"] });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ordersQueryKey }),
  });
  const setStatus = (o: Order, status: OrderStatus) =>
    status === "Cancelled" ? setConfirmCancel(o) : mutation.mutate({ id: o.id, status });

  const counts = useMemo(
    () =>
      Object.fromEntries(STATUSES.map((s) => [s.v, orders.filter((o) => o.status === s.v).length])),
    [orders],
  );
  const list = useMemo(() => {
    const t = (q ?? "").toLowerCase().replace(/^#/, "");
    const from =
      range === "all"
        ? 0
        : range === "today"
          ? new Date().setHours(0, 0, 0, 0)
          : Date.now() - Number(range) * 86_400_000;
    return orders.filter((o) => {
      if (statut && o.status !== statut) return false;
      if (from && new Date(o.date).getTime() < from) return false;
      if (
        t &&
        !(
          o.id === t ||
          o.name.toLowerCase().includes(t) ||
          o.phone.replace(/\s/g, "").includes(t.replace(/\s/g, "")) ||
          o.items.some((i) => i.name.toLowerCase().includes(t))
        )
      )
        return false;
      return true;
    });
  }, [orders, statut, q, range]);
  const open = orders.find((o) => o.id === id) ?? null;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight">Commandes</h1>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none md:mx-0 md:px-0">
        <Tab
          active={!statut}
          onClick={() => navigate({ search: (p) => ({ ...p, statut: undefined }) })}
          label="Toutes"
          n={orders.length}
        />
        {STATUSES.map((s) => (
          <Tab
            key={s.v}
            active={statut === s.v}
            onClick={() => navigate({ search: (p) => ({ ...p, statut: s.v }) })}
            label={s.l}
            n={counts[s.v] ?? 0}
            highlight={s.v === "Pending"}
          />
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ search: (p) => ({ ...p, q: text.trim() || undefined }) });
          }}
        >
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (!e.target.value) navigate({ search: (p) => ({ ...p, q: undefined }) });
            }}
            placeholder="N°, nom, téléphone, produit…"
            className="h-10 bg-background pl-9"
          />
        </form>
        <select
          value={range}
          onChange={(e) => setRange(e.target.value as typeof range)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          aria-label="Période"
        >
          <option value="all">Toutes les dates</option>
          <option value="today">Aujourd'hui</option>
          <option value="7">7 derniers jours</option>
          <option value="30">30 derniers jours</option>
        </select>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-background" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-xl border border-border bg-background">
          <Empty>Aucune commande ne correspond.</Empty>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          <table className="hidden w-full text-sm md:table">
            <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">N°</th>
                <th>Client</th>
                <th>Date</th>
                <th>Articles</th>
                <th>Statut</th>
                <th className="text-right">Total</th>
                <th className="px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {list.map((o) => (
                <tr
                  key={o.id}
                  className="cursor-pointer hover:bg-secondary/40"
                  onClick={() => navigate({ search: (p) => ({ ...p, id: o.id }) })}
                >
                  <td className="px-4 py-3 font-semibold tabular-nums">#{o.id}</td>
                  <td>
                    <p className="font-medium">{o.name}</p>
                    <p className="text-xs text-muted-foreground">{o.phone}</p>
                  </td>
                  <td className="text-muted-foreground">{fmtDate(o.date)}</td>
                  <td className="text-muted-foreground">
                    {o.items.reduce((a, i) => a + i.quantity, 0)}
                  </td>
                  <td>
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="text-right font-semibold tabular-nums">{formatDT(o.total)}</td>
                  <td className="px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    {NEXT[o.status] && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={mutation.isPending}
                        onClick={() => setStatus(o, NEXT[o.status]!.to)}
                      >
                        {NEXT[o.status]!.label}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-border md:hidden">
            {list.map((o) => (
              <li key={o.id}>
                <button
                  onClick={() => navigate({ search: (p) => ({ ...p, id: o.id }) })}
                  className="w-full p-4 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      #{o.id} · {o.name}
                    </span>
                    <StatusBadge status={o.status} />
                  </div>
                  <div className="mt-1 flex justify-between text-sm text-muted-foreground">
                    <span>
                      {fmtDate(o.date)} · {o.items.reduce((a, i) => a + i.quantity, 0)} art.
                    </span>
                    <span className="font-semibold text-foreground">{formatDT(o.total)}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Sheet
        open={!!open}
        onOpenChange={(v) => !v && navigate({ search: (p) => ({ ...p, id: undefined }) })}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {open && (
            <OrderDetail
              order={open}
              busy={mutation.isPending}
              onStatus={(s) => setStatus(open, s)}
            />
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={!!confirmCancel} onOpenChange={(v) => !v && setConfirmCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Annuler la commande #{confirmCancel?.id} ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les articles seront remis en stock (si la migration 07 est appliquée). La commande ne
              comptera plus dans le chiffre d'affaires.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Retour</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (confirmCancel) mutation.mutate({ id: confirmCancel.id, status: "Cancelled" });
                setConfirmCancel(null);
              }}
            >
              Annuler la commande
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Tab({
  active,
  onClick,
  label,
  n,
  highlight,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  n: number;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition",
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-background hover:border-foreground",
      )}
    >
      {label}
      <span
        className={cn(
          "rounded-full px-1.5 text-xs tabular-nums",
          active
            ? "bg-background/20"
            : highlight && n > 0
              ? "bg-accent text-accent-foreground"
              : "bg-secondary",
        )}
      >
        {n}
      </span>
    </button>
  );
}

const FLOW: OrderStatus[] = ["Pending", "Confirmed", "Shipped", "Delivered"];

function OrderDetail({
  order: o,
  busy,
  onStatus,
}: {
  order: Order;
  busy: boolean;
  onStatus: (s: OrderStatus) => void;
}) {
  const step = FLOW.indexOf(o.status);
  const wa = `https://wa.me/${intlPhone(o.phone)}?text=${encodeURIComponent(`Bonjour ${o.name}, c'est Brands City concernant votre commande n° ${o.id} (${formatDT(o.total)}).`)}`;
  return (
    <div className="space-y-6">
      <SheetHeader className="p-0 text-left">
        <SheetTitle className="flex items-center gap-3 text-xl">
          Commande #{o.id} <StatusBadge status={o.status} />
        </SheetTitle>
        <p className="text-sm text-muted-foreground">
          {new Date(o.date).toLocaleString("fr-FR", { dateStyle: "full", timeStyle: "short" })}
        </p>
      </SheetHeader>

      {o.status !== "Cancelled" && (
        <ol className="flex items-center gap-1">
          {FLOW.map((s, k) => (
            <li key={s} className="flex flex-1 flex-col gap-1">
              <span
                className={cn("h-1.5 rounded-full", k <= step ? "bg-accent" : "bg-secondary")}
              />
              <span
                className={cn("text-[11px]", k <= step ? "font-semibold" : "text-muted-foreground")}
              >
                {STATUSES.find((x) => x.v === s)?.l}
              </span>
            </li>
          ))}
        </ol>
      )}

      <section className="space-y-2 rounded-lg bg-secondary/60 p-4 text-sm">
        <p className="text-base font-semibold">{o.name}</p>
        {o.phone && (
          <p className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-muted-foreground" />
            {o.phone}
          </p>
        )}
        {o.address && (
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            {o.address}
          </p>
        )}
        {o.note && (
          <p className="flex items-start gap-2">
            <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <i>{o.note}</i>
          </p>
        )}
        {o.phone && (
          <div className="flex gap-2 pt-2">
            <Button asChild size="sm" className="flex-1">
              <a href={`tel:${o.phone.replace(/\s/g, "")}`}>
                <Phone className="h-4 w-4" /> Appeler
              </a>
            </Button>
            <Button asChild size="sm" variant="outline" className="flex-1">
              <a href={wa} target="_blank" rel="noreferrer">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </Button>
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold">Articles</h3>
        <ul className="divide-y divide-border">
          {o.items.map((i, k) => (
            <li key={k} className="flex items-center gap-3 py-3">
              {i.image ? (
                <img
                  src={i.image}
                  alt=""
                  className="h-14 w-14 rounded-md bg-surface object-cover"
                />
              ) : (
                <div className="h-14 w-14 rounded-md bg-surface" />
              )}
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-medium">
                  {i.brand} {i.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {i.colorName && `${i.colorName} · `}Taille{" "}
                  <b className="text-foreground">{i.size}</b> · x{i.quantity}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums">
                {formatDT(i.price * i.quantity)}
              </span>
            </li>
          ))}
        </ul>
        {(o.discount > 0 || o.shipping > 0) && (
          <div className="mt-2 space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between">
              <span>Sous-total</span>
              <span className="tabular-nums">{formatDT(o.subtotal ?? o.total)}</span>
            </div>
            {o.discount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Code {o.promoCode}</span>
                <span className="tabular-nums">-{formatDT(o.discount)}</span>
              </div>
            )}
            {o.shipping > 0 && (
              <div className="flex justify-between">
                <span>Livraison</span>
                <span className="tabular-nums">{formatDT(o.shipping)}</span>
              </div>
            )}
          </div>
        )}
        <div className="mt-2 flex justify-between border-t border-border pt-3 text-lg font-bold">
          <span>Total</span>
          <span className="tabular-nums">{formatDT(o.total)}</span>
        </div>
      </section>

      <section className="space-y-2">
        {NEXT[o.status] && (
          <Button
            className="h-12 w-full bg-accent text-accent-foreground hover:bg-accent/90"
            disabled={busy}
            onClick={() => onStatus(NEXT[o.status]!.to)}
          >
            {NEXT[o.status]!.label}
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => printSlip(o)}>
            <Printer className="h-4 w-4" /> Bon de livraison
          </Button>
          {o.status !== "Cancelled" && o.status !== "Delivered" ? (
            <Button
              variant="outline"
              className="text-destructive hover:text-destructive"
              disabled={busy}
              onClick={() => onStatus("Cancelled")}
            >
              Annuler
            </Button>
          ) : (
            <select
              value={o.status}
              onChange={(e) => onStatus(e.target.value as OrderStatus)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              aria-label="Changer le statut"
            >
              {STATUSES.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.l}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>
    </div>
  );
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function printSlip(o: Order) {
  const w = window.open("", "_blank", "width=600,height=800");
  if (!w) {
    toast.error("Autorise les fenêtres pop-up pour imprimer.");
    return;
  }
  const rows = o.items
    .map(
      (i) =>
        `<tr><td>${esc(`${i.brand} ${i.name}`)}<br><small>${esc(i.colorName)}</small></td><td>${i.size}</td><td>${i.quantity}</td><td style="text-align:right">${formatDT(i.price * i.quantity)}</td></tr>`,
    )
    .join("");
  w.document
    .write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bon #${o.id}</title><style>
    @page{size:A5;margin:12mm}body{font-family:system-ui,sans-serif;color:#111;font-size:12px}
    h1{font-size:22px;margin:0;letter-spacing:.02em}.row{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}
    .box{border:1px solid #111;padding:10px;margin-top:14px}table{width:100%;border-collapse:collapse;margin-top:14px}
    th,td{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left;vertical-align:top}th{font-size:10px;text-transform:uppercase}
    .total{font-size:18px;font-weight:800;text-align:right;margin-top:12px}small{color:#666}
  </style></head><body>
    <div class="row"><div><h1>BRANDS CITY</h1><small>Sneakers originales · 24 123 875</small></div>
    <div style="text-align:right"><b>Bon de livraison #${o.id}</b><br><small>${esc(fmtDate(o.date))}</small></div></div>
    <div class="box"><b>${esc(o.name)}</b><br>${esc(o.phone)}<br>${esc(o.address)}${o.note ? `<br><i>${esc(o.note)}</i>` : ""}</div>
    <table><thead><tr><th>Article</th><th>Taille</th><th>Qté</th><th style="text-align:right">Prix</th></tr></thead><tbody>${rows}</tbody></table>
    ${o.discount > 0 || o.shipping > 0 ? `<p style="text-align:right;margin:8px 0 0">Sous-total : ${formatDT(o.subtotal ?? o.total)}${o.discount > 0 ? `<br>Réduction ${esc(o.promoCode ?? "")} : -${formatDT(o.discount)}` : ""}${o.shipping > 0 ? `<br>Livraison : ${formatDT(o.shipping)}` : ""}</p>` : ""}
    <p class="total">À encaisser : ${formatDT(o.total)}</p>
    <p><small>Paiement à la livraison. Échange sous 7 jours, paire non portée dans sa boîte d'origine.</small></p>
    <script>window.onload=()=>{window.print()}</script></body></html>`);
  w.document.close();
}
