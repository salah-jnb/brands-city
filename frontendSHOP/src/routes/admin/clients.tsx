import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Phone, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Empty, StatusBadge } from "@/components/admin/StatusBadge";
import { fetchOrders, ordersQueryKey, type Order } from "@/lib/admin-api";
import { formatDT } from "@/lib/format";

export const Route = createFileRoute("/admin/clients")({ component: ClientsPage });

type Client = {
  key: string;
  name: string;
  phone: string;
  address: string;
  orders: Order[];
  spent: number;
  last: string;
};

function ClientsPage() {
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ordersQueryKey,
    queryFn: fetchOrders,
  });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Client | null>(null);

  const clients = useMemo(() => {
    const m = new Map<string, Client>();
    for (const o of orders) {
      const key = o.phone ? o.phone.replace(/\D/g, "").slice(-8) : (o.userId ?? `#${o.id}`);
      const c = m.get(key) ?? {
        key,
        name: o.name,
        phone: o.phone,
        address: o.address,
        orders: [],
        spent: 0,
        last: o.date,
      };
      c.orders.push(o);
      if (o.status !== "Cancelled") c.spent += o.total;
      if (o.date > c.last) {
        c.last = o.date;
        c.name = o.name;
        c.address = o.address;
      }
      m.set(key, c);
    }
    const t = q.trim().toLowerCase();
    return [...m.values()]
      .filter((c) => !t || c.name.toLowerCase().includes(t) || c.phone.includes(t))
      .sort((a, b) => b.spent - a.spent);
  }, [orders, q]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
        <p className="text-sm text-muted-foreground">
          {clients.length} clients, regroupés par numéro de téléphone.
        </p>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nom ou téléphone…"
          className="h-10 bg-background pl-9"
        />
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-background">
        {isLoading ? (
          <Empty>Chargement…</Empty>
        ) : clients.length === 0 ? (
          <Empty>Aucun client.</Empty>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="hidden sm:table-cell">Commandes</th>
                <th className="text-right">Dépensé</th>
                <th className="hidden px-4 text-right md:table-cell">Dernière</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {clients.map((c) => (
                <tr
                  key={c.key}
                  className="cursor-pointer hover:bg-secondary/40"
                  onClick={() => setOpen(c)}
                >
                  <td className="px-4 py-3">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.phone || "—"}</p>
                  </td>
                  <td className="hidden tabular-nums sm:table-cell">{c.orders.length}</td>
                  <td className="text-right font-semibold tabular-nums">{formatDT(c.spent)}</td>
                  <td className="hidden px-4 text-right text-muted-foreground md:table-cell">
                    {new Date(c.last).toLocaleDateString("fr-FR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {open && (
            <div className="space-y-5">
              <SheetHeader className="p-0 text-left">
                <SheetTitle className="text-xl">{open.name}</SheetTitle>
                <p className="text-sm text-muted-foreground">{open.address}</p>
              </SheetHeader>
              {open.phone && (
                <div className="flex gap-2">
                  <a
                    href={`tel:${open.phone.replace(/\s/g, "")}`}
                    className="flex flex-1 items-center justify-center gap-2 rounded-md bg-foreground py-2.5 text-sm font-medium text-background"
                  >
                    <Phone className="h-4 w-4" /> {open.phone}
                  </a>
                  <a
                    href={`https://wa.me/216${open.phone.replace(/\D/g, "").slice(-8)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-1 items-center justify-center gap-2 rounded-md border border-border py-2.5 text-sm font-medium"
                  >
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg bg-secondary p-3">
                  <p className="text-2xl font-bold">{open.orders.length}</p>
                  <p className="text-xs text-muted-foreground">commandes</p>
                </div>
                <div className="rounded-lg bg-secondary p-3">
                  <p className="text-2xl font-bold">{formatDT(open.spent)}</p>
                  <p className="text-xs text-muted-foreground">dépensés</p>
                </div>
              </div>
              <ul className="divide-y divide-border">
                {open.orders.map((o) => (
                  <li key={o.id}>
                    <Link
                      to="/admin/commandes"
                      search={{ id: o.id }}
                      className="flex items-center justify-between gap-2 py-3 text-sm hover:underline"
                    >
                      <span>
                        #{o.id} · {new Date(o.date).toLocaleDateString("fr-FR")}
                      </span>
                      <StatusBadge status={o.status} />
                      <span className="font-semibold tabular-nums">{formatDT(o.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
