import { createFileRoute, redirect } from "@tanstack/react-router";

// Anciennes URL (/product/12) partagées sur les réseaux → nouvelle fiche produit.
export const Route = createFileRoute("/product/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/produit/$id", params: { id: params.id }, statusCode: 301 });
  },
});
