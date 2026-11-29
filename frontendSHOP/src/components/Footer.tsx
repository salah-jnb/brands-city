import React from 'react';
import { Phone, Facebook, Instagram } from 'lucide-react';

const PHONE = '24123875';

const TikTok: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M19.6 6.7a4.8 4.8 0 0 1-3.8-4.2h-3.3v13.3a2.7 2.7 0 1 1-2.7-2.7c.3 0 .5 0 .8.1V9.8a6 6 0 1 0 5.2 5.9V9.4a8 8 0 0 0 4.6 1.5V7.6a4.8 4.8 0 0 1-.8-.9z" />
  </svg>
);

const socials = [
  { label: 'Facebook', href: 'https://www.facebook.com/share/1EQMiuoUuG/', Icon: Facebook },
  { label: 'Instagram', href: 'https://www.instagram.com/brands.city.sneakers', Icon: Instagram },
  { label: 'TikTok', href: 'https://www.tiktok.com/@brands.city1', Icon: TikTok },
];

const Footer: React.FC = () => {
  return (
    <footer className="bg-card border-t border-border mt-auto">
      <div className="container mx-auto px-4 py-10 flex flex-col items-center text-center gap-5">
        <h3 className="font-display text-2xl text-foreground">Brands City</h3>
        <p className="text-muted-foreground text-sm max-w-md">
          Votre destination premium pour les sneakers les plus tendances. Authenticité garantie sur toutes nos paires.
        </p>

        <a
          href={`tel:${PHONE}`}
          className="inline-flex items-center gap-2 text-foreground hover:text-primary transition-colors font-medium"
        >
          <Phone className="h-4 w-4 text-primary" />
          24 123 875
        </a>

        <div className="flex items-center gap-3">
          {socials.map(({ label, href, Icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              title={label}
              className="h-11 w-11 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary transition-colors"
            >
              <Icon className="h-5 w-5" />
            </a>
          ))}
        </div>

        <div className="w-full pt-6 border-t border-border">
          <p className="text-muted-foreground text-sm">
            © {new Date().getFullYear()} Brands City. Tous droits réservés.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
