import React from 'react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  className?: string;
  alt?: string;
}

export function BrandLogo({ className, alt = 'TuneBloomRose' }: BrandLogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo.png"
      alt={alt}
      draggable={false}
      className={cn(
        'select-none object-contain drop-shadow-[0_2px_10px_rgba(244,114,182,0.32)]',
        className,
      )}
    />
  );
}
