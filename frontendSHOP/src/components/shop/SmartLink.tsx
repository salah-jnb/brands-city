import { useRouter } from "@tanstack/react-router";

// Lien saisi dans l'admin : chemin interne ("/boutique?promo=true") → navigation sans
// rechargement ; URL externe → nouvel onglet.
export function SmartLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const external = /^https?:\/\//.test(href);
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={className}>
        {children}
      </a>
    );
  }
  const to = href.startsWith("/") ? href : `/${href}`;
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        router.navigate({ href: to });
      }}
    >
      {children}
    </a>
  );
}

export const Lines = ({ text }: { text: string }) => (
  <>
    {text.split("\n").map((l, k, a) => (
      <span key={k}>
        {l}
        {k < a.length - 1 && <br />}
      </span>
    ))}
  </>
);
