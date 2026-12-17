'use client';

import React, { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const ROUTE_ORDER = [
  '/',
  '/search',
  '/songs',
  '/favorites',
  '/playlists',
  '/albums',
  '/artists',
  '/genres',
  '/history',
  '/admin',
  '/login',
  '/register',
];

function getRouteRank(pathname: string): number {
  const exact = ROUTE_ORDER.indexOf(pathname);
  if (exact !== -1) return exact;
  const prefix = ROUTE_ORDER.findIndex(
    (route) => route !== '/' && pathname.startsWith(`${route}/`),
  );
  // Nested detail pages (e.g. /artists/slug) get +0.5 so drilling in always glides forward
  return prefix !== -1 ? prefix + 0.5 : ROUTE_ORDER.length;
}

interface PageTransitionProps {
  pathname: string;
  children: React.ReactNode;
}

export function PageTransition({ pathname, children }: PageTransitionProps) {
  const prefersReducedMotion = useReducedMotion();
  const prevRankRef = useRef<number>(getRouteRank(pathname));
  const currentRank = getRouteRank(pathname);
  const direction = currentRank >= prevRankRef.current ? 1 : -1;

  useEffect(() => {
    prevRankRef.current = currentRank;
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  }, [pathname, currentRank, prefersReducedMotion]);

  if (prefersReducedMotion) {
    return (
      <main className="w-full flex-1 px-4 py-4 sm:px-6 md:py-5 lg:px-8">
        {children}
      </main>
    );
  }

  return (
    <>
      {/* Luminous Rose-Gold Top Sweep Beam on Route Change */}
      <motion.div
        key={`beam-${pathname}`}
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 1, transformOrigin: direction >= 0 ? '0% 50%' : '100% 50%' }}
        animate={{ scaleX: [0, 0.72, 1], opacity: [1, 1, 0] }}
        transition={{ duration: 0.65, times: [0, 0.65, 1], ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2.5px] bg-gradient-to-r from-rose-500 via-pink-300 to-rose-400 shadow-[0_0_16px_rgba(244,63,94,0.85)]"
      />

      {/* Soft Ambient Rose Bloom Flash on Page Switch */}
      <motion.div
        key={`bloom-${pathname}`}
        aria-hidden="true"
        initial={{ opacity: 0.45, scale: 0.86, y: -24 }}
        animate={{ opacity: 0, scale: 1.28, y: 24 }}
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed left-1/2 top-14 z-20 h-44 w-[78vw] max-w-2xl -translate-x-1/2 rounded-full bg-gradient-to-r from-rose-500/25 via-pink-400/20 to-fuchsia-500/25 blur-3xl"
      />

      {/* Directional 3D Depth + Editorial Blur-to-Sharp Page Glide */}
      <motion.main
        key={pathname}
        initial={{
          opacity: 0,
          x: direction * 28,
          y: 16,
          scale: 0.984,
          filter: 'blur(7px)',
        }}
        animate={{
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          filter: 'blur(0px)',
          transitionEnd: { filter: 'none' },
        }}
        transition={{
          duration: 0.48,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="w-full flex-1 px-4 py-4 will-change-transform sm:px-6 md:py-5 lg:px-8"
      >
        {children}
      </motion.main>
    </>
  );
}
