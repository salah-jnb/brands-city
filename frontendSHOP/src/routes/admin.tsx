import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Boxes,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  Package,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  Users,
  LayoutTemplate,
  TicketPercent,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchOrders, ordersQueryKey, signIn, signOut, useAdminAuth } from "@/lib/admin-api";
import { InstallBanner } from "@/components/admin/InstallBanner";
import { registerAdminServiceWorker } from "@/lib/pwa";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin — Brands City" },
      { name: "robots", content: "noindex, nofollow" },
      // Application installée (PWA) : plein écran sur Android et iPhone
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "BC Admin" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    // Manifeste uniquement dans /admin : le site client n'est pas proposé à l'installation
    links: [{ rel: "manifest", href: "/manifest-admin.webmanifest" }],
  }),
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Vue d'ensemble", short: "Accueil", Icon: LayoutDashboard, exact: true },
  { to: "/admin/commandes", label: "Commandes", short: "Commandes", Icon: ShoppingCart },
  { to: "/admin/produits", label: "Produits", short: "Produits", Icon: Package },
  { to: "/admin/stock", label: "Stock", short: "Stock", Icon: Boxes },
  { to: "/admin/promos", label: "Promos", short: "Promos", Icon: TicketPercent },
  { to: "/admin/contenu", label: "Contenu du site", short: "Contenu", Icon: LayoutTemplate },
  { to: "/admin/clients", label: "Clients", short: "Clients", Icon: Users },
  { to: "/admin/parametres", label: "Paramètres", short: "Réglages", Icon: Settings },
] as const;

function AdminLayout() {
  const auth = useAdminAuth();
  useEffect(() => {
    registerAdminServiceWorker();
  }, []);

  if (auth.state === "loading") {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (auth.state !== "admin")
    return <Login forbidden={auth.state === "forbidden" ? auth.email : null} />;
  return <Shell email={auth.email} />;
}

/* ---------------- Connexion ---------------- */
function Login({ forbidden }: { forbidden: string | null }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid min-h-screen place-items-center bg-secondary px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm rounded-xl border border-border bg-background p-8 shadow-sm"
      >
        <p className="font-display text-3xl">
          BRANDS<span className="text-accent">.</span>CITY
        </p>
        <p className="mt-1 text-sm text-muted-foreground">Espace administrateur</p>
        {forbidden && (
          <div className="mt-6 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            Le compte {forbidden} n'a pas les droits admin.{" "}
            <button type="button" className="underline" onClick={() => signOut()}>
              Changer de compte
            </button>
          </div>
        )}
        <div className="mt-6 space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11"
            />
          </div>
          <div>
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="h-11 w-full" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Se connecter"}
          </Button>
        </div>
        <Link
          to="/"
          className="mt-6 block text-center text-xs text-muted-foreground hover:text-foreground"
        >
          ← Retour à la boutique
        </Link>
      </form>
    </div>
  );
}

/* ---------------- Coque ---------------- */
function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    o.start();
    o.stop(ctx.currentTime + 0.4);
  } catch {
    /* audio bloqué */
  }
}

function Shell({ email }: { email: string }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [dark, setDark] = useState(false);
  const [q, setQ] = useState("");
  const { data: orders } = useQuery({
    queryKey: ordersQueryKey,
    queryFn: fetchOrders,
    refetchInterval: 30_000,
  });
  const pending = orders?.filter((o) => o.status === "Pending").length ?? 0;

  // Alerte à chaque nouvelle commande reçue pendant que l'admin est ouvert
  const lastId = useRef<number | null>(null);
  useEffect(() => {
    if (!orders) return;
    const max = Math.max(0, ...orders.map((o) => Number(o.id)));
    if (lastId.current !== null && max > lastId.current) {
      const o = orders.find((x) => Number(x.id) === max);
      beep();
      toast.success(`Nouvelle commande n° ${max}`, {
        description: o ? `${o.name} — ${Math.round(o.total)} DT` : undefined,
        action: {
          label: "Voir",
          onClick: () => navigate({ to: "/admin/commandes", search: { id: String(max) } }),
        },
      });
    }
    lastId.current = max;
  }, [orders, navigate]);

  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggleDark = () => {
    const d = !dark;
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
    localStorage.setItem("bc_theme", d ? "dark" : "light");
  };
  const active = (to: string, exact?: boolean) =>
    exact ? path === to || path === `${to}/` : path.startsWith(to);

  return (
    <div className="min-h-screen bg-secondary/40 md:grid md:grid-cols-[240px_1fr]">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-border bg-background p-4 md:flex">
        <Link to="/admin" className="px-2 font-display text-2xl">
          BRANDS<span className="text-accent">.</span>CITY
        </Link>
        <p className="px-2 text-xs text-muted-foreground">Administration</p>
        <nav className="mt-8 space-y-1">
          {NAV.map(({ to, label, Icon, ...n }) => (
            <Link
              key={to}
              to={to}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition",
                active(to, "exact" in n)
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" /> {label}
              {to === "/admin/commandes" && pending > 0 && (
                <span className="ml-auto rounded-full bg-accent px-2 text-xs font-bold text-accent-foreground">
                  {pending}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-border pt-4">
          <a
            href="/"
            target="_blank"
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <ExternalLink className="h-4 w-4" /> Voir la boutique
          </a>
          <button
            onClick={() => signOut()}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <LogOut className="h-4 w-4" /> Déconnexion
          </button>
          <p className="truncate px-3 pt-2 text-xs text-muted-foreground">{email}</p>
        </div>
      </aside>

      <div className="min-w-0 pb-20 md:pb-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur md:px-8">
          <Link to="/admin" className="font-display text-xl md:hidden">
            B<span className="text-accent">.</span>C
          </Link>
          <form
            className="relative flex-1 md:max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) navigate({ to: "/admin/commandes", search: { q: q.trim() } });
            }}
          >
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Commande n°, client, téléphone…"
              className="h-10 pl-9"
              aria-label="Recherche"
            />
          </form>
          <button
            onClick={toggleDark}
            className="rounded-md p-2 hover:bg-secondary"
            aria-label="Changer de thème"
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button
            onClick={() => signOut()}
            className="rounded-md p-2 hover:bg-secondary md:hidden"
            aria-label="Déconnexion"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </header>
        <main className="mx-auto max-w-7xl p-4 md:p-8">
          {active("/admin", true) && <InstallBanner />}
          <Outlet />
        </main>
      </div>

      {/* Navigation mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background pb-safe md:hidden">
        {NAV.filter(
          (n) => !["/admin/clients", "/admin/promos", "/admin/contenu"].includes(n.to),
        ).map(({ to, short, Icon, ...n }) => (
          <Link
            key={to}
            to={to}
            className={cn(
              "relative flex flex-col items-center gap-0.5 pt-2 text-[10px] font-medium",
              active(to, "exact" in n) ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <Icon className="h-5 w-5" />
            {short}
            {to === "/admin/commandes" && pending > 0 && (
              <span className="absolute right-[22%] top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground">
                {pending}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}
