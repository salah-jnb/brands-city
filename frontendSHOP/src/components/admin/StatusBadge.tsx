import { statusOf, type OrderStatus } from "@/lib/admin-api";
import { cn } from "@/lib/utils";
import type { Shoe } from "@/lib/types";

export function StatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const s = statusOf(status);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        s.tone,
        className,
      )}
    >
      {s.l}
    </span>
  );
}

export function Card({
  title,
  children,
  className,
  action,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    // min-w-0 : dans une grille, la carte ne doit jamais s'élargir au-delà de l'écran (mobile)
    <section
      className={cn("min-w-0 rounded-xl border border-border bg-background p-4 md:p-5", className)}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>
);

export function PromoBadge({ state }: { state: Shoe["promo_state"] }) {
  if (state === "none") return null;
  const m = {
    active: ["Promo en cours", "bg-emerald-500/15 text-emerald-600"],
    scheduled: ["Promo programmée", "bg-sky-500/15 text-sky-600"],
    ended: ["Promo terminée", "bg-zinc-500/15 text-zinc-500"],
  }[state];
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", m[1])}>{m[0]}</span>;
}
