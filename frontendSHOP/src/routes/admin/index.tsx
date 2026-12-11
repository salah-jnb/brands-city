import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, Empty, StatusBadge } from "@/components/admin/StatusBadge";
import { fetchOrders, ordersQueryKey, STATUSES, type Order } from "@/lib/admin-api";
import { shoesQuery } from "@/lib/catalog";
import { formatDT } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/")({ component: Overview });

const DAY = 86_400_000;
const PERIODS = [
  { k: 1, l: "Aujourd'hui" },
  { k: 7, l: "7 jours" },
  { k: 30, l: "30 jours" },
] as const;

const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const valid = (o: Order) => o.status !== "Cancelled";

function Overview() {
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ordersQueryKey,
    queryFn: fetchOrders,
    refetchInterval: 30_000,
  });
  const { data: shoes = [] } = useQuery(shoesQuery());
  const [period, setPeriod] = useState<number>(7);

  const kpi = useMemo(() => {
    const now = Date.now();
    const from = period === 1 ? startOfDay(now) : now - period * DAY;
    const prevFrom = period === 1 ? from - DAY : from - period * DAY;
    const inRange = (o: Order, a: number, b: number) => {
      const t = new Date(o.date).getTime();
      return t >= a && t < b;
    };
    const cur = orders.filter((o) => valid(o) && inRange(o, from, now + 1));
    const prev = orders.filter((o) => valid(o) && inRange(o, prevFrom, from));
    const sum = (l: Order[]) => l.reduce((a, o) => a + o.total, 0);
    const pct = (a: number, b: number) => (b === 0 ? null : Math.round(((a - b) / b) * 100));
    return {
      revenue: sum(cur),
      revenueDelta: pct(sum(cur), sum(prev)),
      count: cur.length,
      countDelta: pct(cur.length, prev.length),
      avg: cur.length ? sum(cur) / cur.length : 0,
      pending: orders.filter((o) => o.status === "Pending").length,
    };
  }, [orders, period]);

  const daily = useMemo(() => {
    const today = startOfDay(Date.now());
    const days = Array.from({ length: 30 }, (_, i) => ({ t: today - (29 - i) * DAY, ca: 0, n: 0 }));
    for (const o of orders) {
      if (!valid(o)) continue;
      const d = days.find((x) => x.t === startOfDay(new Date(o.date).getTime()));
      if (d) {
        d.ca += o.total;
        d.n += 1;
      }
    }
    return days.map((d) => ({
      ...d,
      label: new Date(d.t).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }),
    }));
  }, [orders]);

  const top = useMemo(() => {
    const m = new Map<string, { name: string; image: string; qty: number; ca: number }>();
    for (const o of orders.filter(valid))
      for (const i of o.items) {
        const e = m.get(i.shoeId) ?? {
          name: `${i.brand} ${i.name}`.trim(),
          image: i.image,
          qty: 0,
          ca: 0,
        };
        e.qty += i.quantity;
        e.ca += i.price * i.quantity;
        m.set(i.shoeId, e);
      }
    return [...m.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 5);
  }, [orders]);

  const byStatus = STATUSES.map((s) => ({
    ...s,
    n: orders.filter((o) => o.status === s.v).length,
  }));
  const lowStock = useMemo(
    () =>
      shoes
        .flatMap((s) =>
          s.colors.flatMap((c) =>
            c.sizes.filter((z) => z.quantity <= 2).map((z) => ({ shoe: s, color: c, size: z })),
          ),
        )
        .sort((a, b) => a.size.quantity - b.size.quantity),
    [shoes],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Vue d'ensemble</h1>
          <p className="text-sm text-muted-foreground">
            {isLoading ? "Chargement…" : `${orders.length} commandes au total`}
          </p>
        </div>
        <div className="flex rounded-md border border-border bg-background p-0.5" role="tablist">
          {PERIODS.map((p) => (
            <button
              key={p.k}
              role="tab"
              aria-selected={period === p.k}
              onClick={() => setPeriod(p.k)}
              className={cn(
                "rounded px-3 py-1.5 text-sm font-medium",
                period === p.k
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {p.l}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Chiffre d'affaires" value={formatDT(kpi.revenue)} delta={kpi.revenueDelta} />
        <Kpi label="Commandes" value={String(kpi.count)} delta={kpi.countDelta} />
        <Kpi label="Panier moyen" value={formatDT(kpi.avg)} />
        <Link
          to="/admin/commandes"
          search={{ statut: "Pending" }}
          className={cn(
            "rounded-xl border p-4 transition hover:shadow-sm",
            kpi.pending ? "border-accent bg-accent/10" : "border-border bg-background",
          )}
        >
          <p className="text-xs font-medium text-muted-foreground">En attente</p>
          <p
            className={cn("mt-2 text-3xl font-bold tabular-nums", kpi.pending > 0 && "text-accent")}
          >
            {kpi.pending}
          </p>
          <p className="mt-1 flex items-center text-xs text-muted-foreground">
            À confirmer <ChevronRight className="h-3 w-3" />
          </p>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Chiffre d'affaires — 30 derniers jours" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={daily}
                margin={{ top: 8, right: 4, left: -12, bottom: 0 }}
                barCategoryGap={2}
              >
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  interval={4}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  tickFormatter={(v: number) =>
                    v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v)
                  }
                />
                <Tooltip
                  cursor={{ fill: "var(--secondary)" }}
                  content={({ active, payload }) => {
                    const d =
                      active && (payload?.[0]?.payload as (typeof daily)[number] | undefined);
                    if (!d) return null;
                    return (
                      <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-md">
                        <p className="font-semibold">
                          {new Date(d.t).toLocaleDateString("fr-FR", {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                          })}
                        </p>
                        <p className="mt-1 tabular-nums">
                          {formatDT(d.ca)} · {d.n} commande{d.n > 1 ? "s" : ""}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="ca" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Commandes par statut">
          <ul className="space-y-3">
            {byStatus.map((s) => (
              <li key={s.v}>
                <Link to="/admin/commandes" search={{ statut: s.v }} className="group block">
                  <div className="flex items-center justify-between text-sm">
                    <span className="group-hover:underline">{s.l}</span>
                    <span className="font-semibold tabular-nums">{s.n}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-foreground/70"
                      style={{ width: `${orders.length ? (s.n / orders.length) * 100 : 0}%` }}
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Dernières commandes"
          className="lg:col-span-2"
          action={
            <Link
              to="/admin/commandes"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Tout voir →
            </Link>
          }
        >
          {orders.length === 0 ? (
            <Empty>Aucune commande pour le moment.</Empty>
          ) : (
            <ul className="divide-y divide-border">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <Link
                    to="/admin/commandes"
                    search={{ id: o.id }}
                    className="flex items-center gap-3 py-3 hover:bg-secondary/50"
                  >
                    <span className="w-12 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground sm:w-14">
                      #{o.id}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{o.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {new Date(o.date).toLocaleString("fr-FR", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}{" "}
                        · {o.items.reduce((a, i) => a + i.quantity, 0)} article(s)
                      </p>
                    </div>
                    {/* Mobile : montant au-dessus du statut ; écran large : côte à côte */}
                    <div className="flex shrink-0 flex-col-reverse items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                      <StatusBadge status={o.status} />
                      <span className="text-right text-sm font-semibold tabular-nums sm:w-24">
                        {formatDT(o.total)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Top produits">
          {top.length === 0 ? (
            <Empty>Pas encore de ventes.</Empty>
          ) : (
            <ol className="space-y-3">
              {top.map(([id, p], k) => (
                <li key={id} className="flex items-center gap-3">
                  <span className="w-4 text-sm font-bold text-muted-foreground">{k + 1}</span>
                  {p.image ? (
                    <img
                      src={p.image}
                      alt=""
                      className="h-10 w-10 rounded-md bg-surface object-cover"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-md bg-surface" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.qty} vendu(s) · {formatDT(p.ca)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <Card
        title={`Stock faible (${lowStock.length})`}
        action={
          <Link
            to="/admin/stock"
            search={{ filtre: "faible" }}
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Gérer →
          </Link>
        }
      >
        {lowStock.length === 0 ? (
          <Empty>Tout est bien approvisionné.</Empty>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {lowStock.slice(0, 20).map(({ shoe, color, size }) => (
              <Link
                key={size.id}
                to="/admin/produits/$id"
                params={{ id: shoe.id }}
                className="flex shrink-0 items-center gap-2 rounded-lg border border-border bg-background p-2 pr-3 hover:border-foreground"
              >
                <img
                  src={color.image_url}
                  alt=""
                  className="h-10 w-10 rounded bg-surface object-cover"
                />
                <div className="text-xs">
                  <p className="max-w-32 truncate font-medium">{shoe.name}</p>
                  <p className="text-muted-foreground">
                    {color.color_name} · T{size.size}
                  </p>
                </div>
                <span
                  className={cn(
                    "ml-1 flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-bold",
                    size.quantity === 0
                      ? "bg-destructive/15 text-destructive"
                      : "bg-amber-500/15 text-amber-600",
                  )}
                >
                  {size.quantity === 0 && <AlertTriangle className="h-3 w-3" />}
                  {size.quantity === 0 ? "Rupture" : size.quantity}
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Kpi({ label, value, delta }: { label: string; value: string; delta?: number | null }) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums md:text-3xl">{value}</p>
      {delta !== undefined && (
        <p
          className={cn(
            "mt-1 flex items-center gap-0.5 text-xs font-medium",
            delta == null
              ? "text-muted-foreground"
              : delta >= 0
                ? "text-emerald-600"
                : "text-destructive",
          )}
        >
          {delta == null ? (
            "—"
          ) : (
            <>
              {delta >= 0 ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {Math.abs(delta)} % vs période précédente
            </>
          )}
        </p>
      )}
    </div>
  );
}
