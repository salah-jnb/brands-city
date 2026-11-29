import React from 'react';
import { Input } from '@/components/ui/input';

export const DEFAULT_SIZES = [39, 40, 41, 42, 43, 44, 45];

export const emptySizes = () => DEFAULT_SIZES.map((size) => ({ size, quantity: 0 }));

interface SizeStockGridProps {
  sizes: { size: number; quantity: number }[];
  onChange: (size: number, quantity: number) => void;
  idPrefix?: string;
}

// Saisie du stock par pointure (une grille par couleur)
const SizeStockGrid: React.FC<SizeStockGridProps> = ({ sizes, onChange, idPrefix = 'stock' }) => {
  // Les tailles par défaut + celles déjà enregistrées
  const list = [...new Set([...DEFAULT_SIZES, ...sizes.map((s) => s.size)])]
    .sort((a, b) => a - b)
    .map((size) => ({ size, quantity: sizes.find((s) => s.size === size)?.quantity ?? 0 }));

  return (
    <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
      {list.map(({ size, quantity }) => (
        <div key={size} className="text-center">
          <p className="text-sm font-medium text-muted-foreground mb-1">{size}</p>
          <Input
            id={`${idPrefix}-${size}`}
            type="number"
            inputMode="numeric"
            min="0"
            aria-label={`Stock taille ${size}`}
            value={quantity}
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange(size, Math.max(0, parseInt(e.target.value) || 0))}
            className="text-center px-1 h-12 md:h-10"
          />
        </div>
      ))}
    </div>
  );
};

export default SizeStockGrid;
