import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn("font-display text-2xl leading-none tracking-tight", className)}
      aria-label="Brands City — accueil"
    >
      BRANDS<span className="text-accent">.</span>CITY
    </Link>
  );
}
