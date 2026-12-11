import { useShop } from "@/lib/site";

const Fb = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
    <path d="M14 8V6c0-.9.6-1 1-1h2V2h-3c-3 0-4 2-4 4v2H8v3h2v11h4V11h3l.5-3H14z" />
  </svg>
);
const Ig = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-5 w-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden
  >
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
  </svg>
);
const Tt = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
    <path d="M16 3c.4 2.3 1.9 3.8 4 4v3c-1.5 0-2.9-.5-4-1.3V15a6 6 0 1 1-6-6v3a3 3 0 1 0 3 3V3h3z" />
  </svg>
);

export function SocialIcons({ className = "" }: { className?: string }) {
  const SHOP = useShop();
  const items = [
    { href: SHOP.facebook, label: "Facebook", Icon: Fb },
    { href: SHOP.instagram, label: "Instagram", Icon: Ig },
    { href: SHOP.tiktok, label: "TikTok", Icon: Tt },
  ];
  return (
    <div className={`flex gap-3 ${className}`}>
      {items.map(({ href, label, Icon }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={label}
          className="grid h-10 w-10 place-items-center rounded-full border border-current/20 transition hover:bg-accent hover:text-accent-foreground hover:border-accent"
        >
          <Icon />
        </a>
      ))}
    </div>
  );
}
