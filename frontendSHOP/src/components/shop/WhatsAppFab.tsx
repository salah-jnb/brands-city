import { MessageCircle } from "lucide-react";
import { useShop, waHref } from "@/lib/site";

export function WhatsAppFab() {
  const shop = useShop();
  return (
    <a
      href={waHref(shop, "Bonjour Brands City, j'ai une question :")}
      target="_blank"
      rel="noreferrer"
      aria-label="Nous écrire sur WhatsApp"
      className="fixed bottom-20 right-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-success text-ink-foreground shadow-lg transition hover:scale-105 md:bottom-6"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}
