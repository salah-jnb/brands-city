import { Link } from "@tanstack/react-router";
import { Phone } from "lucide-react";
import { telHref, useShop } from "@/lib/site";
import { useCategories } from "@/lib/catalog";
import { SocialIcons } from "./SocialIcons";

export function Footer() {
  const SHOP = useShop();
  const CATEGORIES = useCategories();
  return (
    <footer className="bg-ink text-ink-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <p className="font-display text-4xl">
            BRANDS<span className="text-accent">.</span>CITY
          </p>
          <p className="mt-3 max-w-sm text-sm opacity-70">
            Les sneakers que tu veux, 100 % originales, livrées partout en Tunisie. Tu paies à la
            livraison.
          </p>
          <a
            href={telHref(SHOP.phone)}
            className="mt-6 inline-flex items-center gap-2 text-lg font-bold hover:text-accent"
          >
            <Phone className="h-5 w-5" /> {SHOP.phone}
          </a>
          <SocialIcons className="mt-6" />
        </div>
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-widest opacity-60">Boutique</p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link
                to="/boutique/{-$categorie}"
                params={{}}
                search={{ sort: "new" }}
                className="hover:text-accent"
              >
                Nouveautés
              </Link>
            </li>
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link
                  to="/boutique/{-$categorie}"
                  params={{ categorie: c.slug }}
                  className="hover:text-accent"
                >
                  {c.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                to="/boutique/{-$categorie}"
                params={{}}
                search={{ promo: true }}
                className="hover:text-accent"
              >
                Promos
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-4 text-xs font-bold uppercase tracking-widest opacity-60">Aide</p>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/aide" hash="livraison" className="hover:text-accent">
                Livraison
              </Link>
            </li>
            <li>
              <Link to="/aide" hash="echanges" className="hover:text-accent">
                Échanges
              </Link>
            </li>
            <li>
              <Link to="/aide" hash="faq" className="hover:text-accent">
                FAQ
              </Link>
            </li>
            <li>
              <Link to="/aide" hash="contact" className="hover:text-accent">
                Contact
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-foreground/10 px-4 py-6 text-center text-xs opacity-60">
        © {new Date().getFullYear()} Brands City. Tous droits réservés.
      </div>
    </footer>
  );
}
