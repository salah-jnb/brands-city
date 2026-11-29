import React from 'react';
import { Phone } from 'lucide-react';

const PHONE = '24123875';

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
