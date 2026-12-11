import { timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import webpush from "web-push";

// Envoie une notification Web Push aux appareils admin.
// Appelée uniquement par la base Supabase (pg_net) quand une commande est passée.
// Variables d'environnement Vercel requises : VAPID_PRIVATE_KEY, WEBHOOK_SECRET
// (optionnelles : VAPID_PUBLIC_KEY, VAPID_SUBJECT).
const DEFAULT_PUBLIC_KEY =
  "BANaHPqGj_bkCLTTjTaEIi-dnD-6ry0SICqSiZuR1OiVGqL-iVgngZrK_VCItv3AkagIq-J__T1W76YhXNX7Az0";
const MAX_SUBSCRIPTIONS = 50;

type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

const isValidSubscription = (s: unknown): s is Subscription => {
  const v = s as Partial<Subscription> | null;
  return (
    typeof v?.endpoint === "string" &&
    v.endpoint.startsWith("https://") &&
    typeof v.keys?.p256dh === "string" &&
    typeof v.keys.auth === "string"
  );
};

export const Route = createFileRoute("/api/notify-order")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WEBHOOK_SECRET"];
        const privateKey = process.env["VAPID_PRIVATE_KEY"];
        if (!secret || !privateKey) {
          return Response.json({ error: "not_configured" }, { status: 500 });
        }
        if (!safeEqual(request.headers.get("x-webhook-secret") ?? "", secret)) {
          return Response.json({ error: "unauthorized" }, { status: 401 });
        }

        const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
        const raw = body["subscriptions"];
        const subscriptions = Array.isArray(raw)
          ? raw.filter(isValidSubscription).slice(0, MAX_SUBSCRIPTIONS)
          : [];
        if (subscriptions.length === 0) {
          return Response.json({ sent: 0, failed: 0, expired: [] });
        }

        // Le contenu est reconstruit ici à partir de valeurs numériques uniquement
        const orderId = Number(body["orderId"]) || 0;
        const items = Number(body["items"]) || 0;
        const total = Number(body["total"]) || 0;
        const payload = JSON.stringify({
          title: "Nouvelle commande !",
          body: `Commande #${orderId} · ${items} article${items > 1 ? "s" : ""} · ${total.toFixed(2)} DT`,
          url: "/admin/commandes",
          tag: `order-${orderId}`,
        });

        webpush.setVapidDetails(
          process.env["VAPID_SUBJECT"] || "https://brands-city.vercel.app",
          process.env["VAPID_PUBLIC_KEY"] || DEFAULT_PUBLIC_KEY,
          privateKey,
        );

        const results = await Promise.allSettled(
          subscriptions.map((sub) =>
            webpush.sendNotification(sub, payload, { TTL: 3600, urgency: "high" }),
          ),
        );

        const expired: string[] = [];
        let sent = 0;
        results.forEach((r, i) => {
          const code = r.status === "rejected" ? r.reason?.statusCode : null;
          if (r.status === "fulfilled") sent += 1;
          else if (code === 404 || code === 410) expired.push(subscriptions[i]!.endpoint);
        });

        return Response.json({ sent, failed: results.length - sent, expired });
      },
    },
  },
});
