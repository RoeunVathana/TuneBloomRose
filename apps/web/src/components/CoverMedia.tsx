'use client';

import React from 'react';

interface CoverMediaProps {
  src: string;
  alt: string;
  mediaType?: 'image' | 'video';
  className?: string;
  ariaHidden?: boolean;
}

export function isVideoCover(src: string, mediaType?: 'image' | 'video'): boolean {
  if (mediaType === 'video') return true;
  if (mediaType === 'image') return false;
  return /\.(mp4|webm|mov)(?:$|\?|&)/i.test(src) || /key=[^&]*\.(mp4|webm|mov)/i.test(src);
}

export function CoverMedia({
  src,
  alt,
  mediaType,
  className = 'h-full w-full object-cover',
  ariaHidden,
}: CoverMediaProps) {
  if (isVideoCover(src, mediaType)) {
    return (
      <video
        src={src}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        aria-label={ariaHidden ? undefined : alt}
        aria-hidden={ariaHidden}
        className={className}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={ariaHidden ? '' : alt}
      aria-hidden={ariaHidden}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
}
