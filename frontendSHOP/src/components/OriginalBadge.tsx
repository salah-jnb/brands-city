import React from 'react';
import { BadgeCheck } from 'lucide-react';

interface OriginalBadgeProps {
  size?: 'sm' | 'md';
  className?: string;
}

// Badge « Original » façon luxe : dégradé or, fine bordure et reflet
const OriginalBadge: React.FC<OriginalBadgeProps> = ({ size = 'md', className = '' }) => {
  const sizing = size === 'sm' ? 'text-[10px] px-2 py-0.5 gap-1' : 'text-xs px-3 py-1.5 gap-1.5';
  const icon = size === 'sm' ? 'h-3 w-3' : 'h-4 w-4';
  return (
    <span
      className={`inline-flex items-center rounded-full font-bold uppercase tracking-[0.18em] text-amber-950 border border-amber-200/70 shadow-[0_2px_10px_rgba(245,158,11,0.35)] bg-gradient-to-br from-amber-100 via-amber-300 to-amber-500 ${sizing} ${className}`}
    >
      <BadgeCheck className={icon} strokeWidth={2.5} />
      Original
    </span>
  );
};

export default OriginalBadge;
