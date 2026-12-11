import { Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { timeLeft } from "@/lib/format";
import { cn } from "@/lib/utils";

// Affiché seulement côté navigateur (l'heure du serveur ≠ l'heure du client)
export function PromoCountdown({
  endsAt,
  className,
  long = false,
}: {
  endsAt: string | null;
  className?: string;
  long?: boolean;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const left = now ? timeLeft(endsAt, now) : null;
  if (!left) return null;
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold text-accent", className)}>
      <Timer className="h-3.5 w-3.5" />
      {long ? `Promo terminée dans ${left}` : `Fin dans ${left}`}
    </span>
  );
}
