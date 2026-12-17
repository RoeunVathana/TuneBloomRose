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
  '/profile',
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
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname, currentRank]);

  if (prefersReducedMotion) {
    return (
      <main className="w-full flex-1 px-4 py-4 sm:px-6 md:py-5 lg:px-8">
        {children}
      </main>
    );
  }

  return (
    <>
      {/* Pure GPU-composited Top Rose Sweep Beam */}
      <motion.div
        key={`beam-${pathname}`}
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 1, transformOrigin: direction >= 0 ? '0% 50%' : '100% 50%' }}
        animate={{ scaleX: [0, 0.78, 1], opacity: [1, 1, 0] }}
        transition={{ duration: 0.42, times: [0, 0.65, 1], ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2.5px] bg-gradient-to-r from-rose-500 via-pink-300 to-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.75)]"
      />

      {/* Pure GPU-composited Directional Glide (zero full-screen blur rasterization -> locked 120fps) */}
      <motion.main
        key={pathname}
        initial={{
          opacity: 0,
          x: direction * 20,
          y: 10,
          scale: 0.992,
        }}
        animate={{
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
        }}
        transition={{
          duration: 0.28,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="w-full flex-1 px-4 py-4 sm:px-6 md:py-5 lg:px-8"
      >
        {children}
      </motion.main>
    </>
  );
}
