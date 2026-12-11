import { Link } from "@tanstack/react-router";
import { Heart, Menu, Moon, Search, ShoppingBag, Sun, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { slugBrand, useBrands, useCategories } from "@/lib/catalog";
import { IMG } from "@/lib/images";
import { useSite } from "@/lib/site";
import { favStore, uiStore } from "@/lib/store";
import { useCartLines } from "./CartDrawer";
import { Logo } from "./Logo";
import { SearchOverlay } from "./SearchOverlay";
import { SocialIcons } from "./SocialIcons";

function AnnouncementBar() {
  const MSGS = useSite().announcement.filter((m) => m.trim());
  if (!MSGS.length) return null;
  // Répète les messages pour que la bande défile sans trou, même avec un seul message
  const row = Array.from({ length: Math.max(2, Math.ceil(8 / MSGS.length)) }, () => MSGS).flat();
  return (
    <div className="overflow-hidden bg-ink py-2 text-ink-foreground">
      <div className="flex w-max animate-marquee gap-12 whitespace-nowrap text-xs font-semibold uppercase tracking-widest">
        {[...row, ...row].map((m, i) => (
          <span key={i} className="flex items-center gap-12">
            {m}
            <span className="text-accent">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function MegaMenu() {
  const CATEGORIES = useCategories();
  const BRANDS = useBrands().slice(0, 10);
  return (
    <div className="absolute inset-x-0 top-full hidden border-b border-border bg-background shadow-sm group-hover/nav:block group-focus-within/nav:block animate-fade-up">
      <div className="mx-auto grid max-w-7xl grid-cols-4 gap-8 px-8 py-10">
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Catégories
          </p>
          <ul className="space-y-2">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link
                  to="/boutique/{-$categorie}"
                  params={{ categorie: c.slug }}
                  className="font-medium hover:text-accent"
                >
                  {c.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Marques
          </p>
          <ul className="space-y-2">
            {BRANDS.map((b) => (
              <li key={b}>
                <Link
                  to="/marque/$brand"
                  params={{ brand: slugBrand(b) }}
                  className="font-medium hover:text-accent"
                >
                  {b}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Tailles populaires
          </p>
          <div className="grid grid-cols-4 gap-2">
            {[39, 40, 41, 42, 43, 44, 38, 45].map((s) => (
              <Link
                key={s}
                to="/boutique/{-$categorie}"
                params={{}}
                search={{ tailles: [s] }}
                className="rounded-sm border border-border py-2 text-center text-sm hover:border-foreground"
              >
                {s}
              </Link>
            ))}
          </div>
        </div>
        <Link
          to="/boutique/{-$categorie}"
          params={{}}
          search={{ sort: "new" }}
          className="group/img relative overflow-hidden rounded-md"
        >
          <img
            src={IMG.store1}
            alt=""
            loading="lazy"
            className="h-full max-h-56 w-full object-cover transition duration-500 group-hover/img:scale-105"
          />
          <span className="absolute bottom-3 left-3 font-display text-2xl text-ink-foreground">
            Nouveautés →
          </span>
        </Link>
      </div>
    </div>
  );
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(false);
  const { count } = useCartLines();
  const favs = favStore.use();
  const closeSearch = useCallback(() => setSearch(false), []);
  const CATEGORIES = useCategories();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    setDark(document.documentElement.classList.contains("dark"));
    return () => window.removeEventListener("scroll", on);
  }, []);
  const toggleDark = () => {
    const d = !dark;
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
    localStorage.setItem("bc_theme", d ? "dark" : "light");
  };

  const nav = [
    {
      label: "Nouveautés",
      to: "/boutique/{-$categorie}" as const,
      search: { sort: "new" as const },
      mega: true,
    },
    { label: "Homme", to: "/boutique/{-$categorie}" as const, search: { genre: "homme" } },
    { label: "Femme", to: "/boutique/{-$categorie}" as const, search: { genre: "femme" } },
    { label: "Marques", to: "/boutique/{-$categorie}" as const, search: {}, mega: true },
    {
      label: "Promos",
      to: "/boutique/{-$categorie}" as const,
      search: { promo: true },
      accent: true,
    },
  ];

  return (
    <>
      <AnnouncementBar />
      <header
        className={cn(
          "group/nav sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur transition-all",
          scrolled ? "py-2" : "py-4",
        )}
      >
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-4 md:grid-cols-[auto_1fr_auto] md:gap-8 md:px-8">
          <button
            className="justify-self-start p-2 md:hidden"
            aria-label="Ouvrir le menu"
            onClick={() => setMenu(true)}
          >
            <Menu className="h-6 w-6" />
          </button>
          <Logo className={cn("transition-all", scrolled ? "text-xl" : "text-2xl md:text-3xl")} />
          <nav className="hidden justify-center gap-8 md:flex" aria-label="Navigation principale">
            {nav.map((n) => (
              <Link
                key={n.label}
                to={n.to}
                params={{}}
                search={n.search}
                className={cn(
                  "relative py-2 text-sm font-bold uppercase tracking-wider after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-current after:transition hover:after:scale-x-100",
                  n.accent && "text-accent",
                )}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center justify-self-end gap-1">
            <button className="p-2" aria-label="Rechercher" onClick={() => setSearch(true)}>
              <Search className="h-5 w-5" />
            </button>
            <button
              className="hidden p-2 md:block"
              aria-label={dark ? "Mode clair" : "Mode sombre"}
              onClick={toggleDark}
            >
              {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <Link
              to="/favoris"
              className="relative hidden p-2 sm:block"
              aria-label={`Favoris (${favs.length})`}
            >
              <Heart className="h-5 w-5" />
              {favs.length > 0 && (
                <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-accent" />
              )}
            </Link>
            <button
              className="relative p-2"
              aria-label={`Panier (${count})`}
              onClick={() => uiStore.set({ cartOpen: true })}
            >
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span
                  key={count}
                  className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground"
                >
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>
        <MegaMenu />
      </header>
      <SearchOverlay open={search} onClose={closeSearch} />
      {menu && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-background p-5 animate-fade-up md:hidden"
        >
          <div className="flex items-center justify-between">
            <Logo />
            <button aria-label="Fermer le menu" className="p-2" onClick={() => setMenu(false)}>
              <X className="h-6 w-6" />
            </button>
          </div>
          <nav className="mt-8 flex flex-col">
            {nav.map((n) => (
              <Link
                key={n.label}
                to={n.to}
                params={{}}
                search={n.search}
                onClick={() => setMenu(false)}
                className={cn(
                  "border-b border-border py-4 font-display text-4xl",
                  n.accent && "text-accent",
                )}
              >
                {n.label}
              </Link>
            ))}
            {CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                to="/boutique/{-$categorie}"
                params={{ categorie: c.slug }}
                onClick={() => setMenu(false)}
                className="border-b border-border py-3 text-lg font-medium"
              >
                {c.label}
              </Link>
            ))}
            <Link
              to="/favoris"
              onClick={() => setMenu(false)}
              className="border-b border-border py-3 text-lg font-medium"
            >
              Mes favoris ({favs.length})
            </Link>
            <button
              onClick={toggleDark}
              className="border-b border-border py-3 text-left text-lg font-medium"
            >
              {dark ? "Mode clair" : "Mode sombre"}
            </button>
          </nav>
          <SocialIcons className="mt-auto pt-8" />
        </div>
      )}
    </>
  );
}
