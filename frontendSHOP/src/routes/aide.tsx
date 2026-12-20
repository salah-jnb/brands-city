import { createFileRoute } from "@tanstack/react-router";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SocialIcons } from "@/components/shop/SocialIcons";
import { formatDT } from "@/lib/format";
import { shippingText, telHref, useShop, waHref } from "@/lib/site";
import { breadcrumbLd, seo, SITE_NAME } from "@/lib/seo";

export const Route = createFileRoute("/aide")({
  head: () =>
    seo({
      title: `Aide, livraison & échanges — ${SITE_NAME}`,
      description:
        "Livraison partout en Tunisie en 24–72h, paiement à la livraison, échange sous 7 jours, guide des tailles. Toutes les réponses à tes questions.",
      path: "/aide",
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQ.map(([q, a]) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        },
        breadcrumbLd([
          { name: "Accueil", path: "/" },
          { name: "Aide", path: "/aide" },
        ]),
      ],
    }),
  component: Help,
});

const FAQ: [string, string][] = [
  [
    "Vos produits sont-ils originaux ?",
    "Oui. Les modèles marqués « Original » sont authentiques et livrés dans leur boîte d'origine.",
  ],
  [
    "Comment passer commande ?",
    "Ajoute ta paire au panier, remplis le formulaire (nom, téléphone, adresse) et valide. Aucun compte n'est nécessaire. Tu peux aussi commander directement sur WhatsApp.",
  ],
  ["Comment je paie ?", "En espèces, au livreur, à la réception de ta commande."],
  [
    "Je ne connais pas ma taille",
    "Consulte le guide des tailles sur la fiche produit, ou écris-nous sur WhatsApp avec la taille que tu portes d'habitude.",
  ],
  [
    "Puis-je annuler ma commande ?",
    "Oui, tant qu'elle n'est pas expédiée : appelle-nous ou écris-nous sur WhatsApp avec ton numéro de commande.",
  ],
];

function Help() {
  const SHOP = useShop();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 md:py-16">
      <h1 className="font-display text-5xl md:text-7xl">Aide</h1>
      <p className="mt-3 text-muted-foreground">
        Tout ce qu'il faut savoir avant et après ta commande.
      </p>

      <section id="livraison" className="mt-14 scroll-mt-28">
        <h2 className="font-display text-3xl">Livraison</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Nous livrons dans les 24 gouvernorats, en 24 à 72h après confirmation téléphonique.{" "}
          {shippingText(SHOP)} Tu paies en espèces au livreur.
        </p>
      </section>

      <section id="echanges" className="mt-12 scroll-mt-28">
        <h2 className="font-display text-3xl">Échanges</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          La taille ne convient pas ? Tu as 7 jours après réception pour demander un échange. La
          paire doit être non portée, propre et dans sa boîte d'origine. Contacte-nous pour
          organiser l'échange.
        </p>
      </section>

      <section id="faq" className="mt-12 scroll-mt-28">
        <h2 className="font-display text-3xl">Questions fréquentes</h2>
        <Accordion type="single" collapsible className="mt-4">
          {FAQ.map(([q, a]) => (
            <AccordionItem key={q} value={q}>
              <AccordionTrigger className="text-left font-semibold">{q}</AccordionTrigger>
              <AccordionContent className="leading-relaxed text-muted-foreground">
                {a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      <section id="contact" className="mt-12 scroll-mt-28 rounded-lg bg-secondary p-6 md:p-8">
        <h2 className="font-display text-3xl">Contact</h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <a
            href={telHref(SHOP.phone)}
            className="flex items-center gap-3 rounded-md bg-background p-4 font-semibold hover:text-accent"
          >
            <Phone className="h-5 w-5" /> {SHOP.phone}
          </a>
          <a
            href={waHref(SHOP, "Bonjour Brands City,")}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-md bg-background p-4 font-semibold hover:text-accent"
          >
            <MessageCircle className="h-5 w-5" /> WhatsApp
          </a>
          <a
            href={SHOP.maps}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-3 rounded-md bg-background p-4 font-semibold hover:text-accent"
          >
            <MapPin className="h-5 w-5" /> Le magasin
          </a>
        </div>
        <SocialIcons className="mt-6" />
      </section>
    </div>
  );
}
