'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Disc3,
  Globe,
  Heart,
  History,
  Home,
  ListMusic,
  LogOut,
  Menu,
  Mic2,
  Moon,
  Music,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { PageTransition } from '@/components/PageTransition';
import { useAuth } from '@/context/AuthContext';
import { usePlayer } from '@/context/PlayerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import type { TranslationKey } from '@/lib/i18n';
import type { PlaylistSummary } from '@/lib/types';
import { cn } from '@/lib/utils';

const primaryNav: { href: string; labelKey: TranslationKey; icon: typeof Home }[] = [
  { href: '/', labelKey: 'navHome', icon: Home },
  { href: '/search', labelKey: 'navSearch', icon: Search },
  { href: '/songs', labelKey: 'navSongs', icon: Music },
  { href: '/favorites', labelKey: 'navLiked', icon: Heart },
  { href: '/playlists', labelKey: 'navPlaylists', icon: ListMusic },
  { href: '/albums', labelKey: 'navAlbums', icon: Disc3 },
  { href: '/artists', labelKey: 'navArtists', icon: Mic2 },
  { href: '/genres', labelKey: 'navGenres', icon: Sparkles },
  { href: '/history', labelKey: 'navHistory', icon: History },
];

const tabletRailNav: { href: string; labelKey: TranslationKey; icon: typeof Home }[] = [
  { href: '/', labelKey: 'navHome', icon: Home },
  { href: '/songs', labelKey: 'navSongs', icon: Music },
  { href: '/artists', labelKey: 'navArtists', icon: Mic2 },
  { href: '/albums', labelKey: 'navAlbums', icon: Disc3 },
  { href: '/favorites', labelKey: 'navFavorites', icon: Heart },
  { href: '/playlists', labelKey: 'navPlaylists', icon: ListMusic },
  { href: '/history', labelKey: 'navHistory', icon: History },
];

const mobileTopTabs: { href: string; labelKey: TranslationKey }[] = [
  { href: '/', labelKey: 'tabSuggested' },
  { href: '/songs', labelKey: 'navSongs' },
  { href: '/artists', labelKey: 'navArtists' },
  { href: '/albums', labelKey: 'navAlbums' },
  { href: '/genres', labelKey: 'navGenres' },
];

const mobileTabs: { href: string; labelKey: TranslationKey; icon: typeof Home }[] = [
  { href: '/', labelKey: 'navHome', icon: Home },
  { href: '/favorites', labelKey: 'navFavorites', icon: Heart },
  { href: '/playlists', labelKey: 'navPlaylists', icon: ListMusic },
  { href: '/history', labelKey: 'navHistory', icon: History },
];

const springPill = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { currentSong, isPlaying, toggleStage } = usePlayer();
  const { locale, theme, toggleLocale, toggleTheme, t } = usePreferences();
  const [searchInput, setSearchInput] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);

  useEffect(() => {
    if (!user) {
      setPlaylists([]);
      return;
    }

    const handlePlaylistCreated = (event: Event) => {
      const playlist = (event as CustomEvent<PlaylistSummary>).detail;
      if (!playlist?.id) return;
      setPlaylists((current) => [playlist, ...current.filter((item) => item.id !== playlist.id)]);
    };

    window.addEventListener('tbr:playlist-created', handlePlaylistCreated);
    api.getPlaylists().then(setPlaylists).catch(() => setPlaylists([]));
    return () => window.removeEventListener('tbr:playlist-created', handlePlaylistCreated);
  }, [user, pathname]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
    setMobileOpen(false);
    setMobileSearchOpen(false);
  };

  const isRouteActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full min-h-0 flex-col">
      {/* Brand Emblem (pinned top) */}
      <Link
        href="/"
        onClick={() => setMobileOpen(false)}
        className="group mb-4 flex shrink-0 flex-col items-center gap-1.5 px-2 pt-1 text-center"
      >
        <motion.div
          whileHover={{ scale: 1.07 }}
          transition={springPill}
          className="flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-br from-rose-300/20 via-rose-500/12 to-transparent p-1.5 shadow-[0_0_26px_rgba(244,114,182,0.24)] ring-1 ring-rose-300/35"
        >
          <BrandLogo className="h-full w-full" />
        </motion.div>
        <span className="text-[13px] font-bold tracking-[0.24em] text-rose-100/95 transition group-hover:text-white">
          BLOOMROSE
        </span>
        <span className="text-xs tracking-wide text-rose-200/55">
          {t('tagline')}
        </span>
      </Link>

      {/* Scrollable Middle: Main Nav + Playlists (never clips bottom account card!) */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto pr-0.5">
        {/* Main Nav */}
        <nav className="space-y-0.5">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'relative flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors duration-200',
                  active ? 'text-rose-50' : 'text-rose-100/65 hover:text-rose-50',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId={isMobile ? 'mobile-drawer-pill' : 'desktop-nav-pill'}
                    transition={springPill}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-rose-300/20 via-rose-400/10 to-transparent ring-1 ring-rose-300/25"
                  />
                ) : null}
                <Icon
                  className={cn(
                    'relative z-10 h-[19px] w-[19px] shrink-0 transition-colors duration-200',
                    active ? 'text-rose-300' : 'text-rose-100/55',
                  )}
                />
                <span className="relative z-10">{t(item.labelKey)}</span>
              </Link>
            );
          })}

          {user ? (
            <Link
              href="/profile"
              onClick={() => setMobileOpen(false)}
              className={cn(
                'relative mt-1 flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors',
                pathname.startsWith('/profile')
                  ? 'text-rose-50'
                  : 'text-rose-100/70 hover:text-white',
              )}
            >
              {pathname.startsWith('/profile') ? (
                <motion.span
                  layoutId={isMobile ? 'mobile-drawer-pill' : 'desktop-nav-pill'}
                  transition={springPill}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-rose-300/20 via-rose-400/10 to-transparent ring-1 ring-rose-300/25"
                />
              ) : null}
              <UserIcon
                className={cn(
                  'relative z-10 h-[19px] w-[19px] shrink-0 transition-colors duration-200',
                  pathname.startsWith('/profile') ? 'text-rose-300' : 'text-rose-100/55',
                )}
              />
              <span className="relative z-10">{t('navProfile')}</span>
            </Link>
          ) : null}

          {user?.role === 'ADMIN' ? (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className={cn(
                'relative mt-1 flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-[15px] font-medium transition-colors',
                pathname.startsWith('/admin')
                  ? 'text-rose-50'
                  : 'text-rose-200/75 hover:text-white',
              )}
            >
              {pathname.startsWith('/admin') ? (
                <motion.span
                  layoutId={isMobile ? 'mobile-drawer-pill' : 'desktop-nav-pill'}
                  transition={springPill}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-rose-400/25 to-pink-500/10 ring-1 ring-rose-400/30"
                />
              ) : null}
              <ShieldCheck className="relative z-10 h-[19px] w-[19px] shrink-0 text-rose-400" />
              <span className="relative z-10">{t('navAdmin')}</span>
            </Link>
          ) : null}
        </nav>

        {/* YOUR PLAYLISTS + */}
        <div className="mt-4 border-t border-white/[0.06] pt-4">
          <div className="mb-2.5 flex items-center justify-between px-3">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-rose-100/50">
              {t('yourPlaylists')}
            </span>
            <Link
              href="/playlists"
              onClick={() => setMobileOpen(false)}
              aria-label="Create playlist"
              className="rounded-md p-1 text-rose-200/60 transition hover:bg-white/5 hover:text-rose-200"
            >
              <Plus className="h-4 w-4" />
            </Link>
          </div>

          {user && playlists.length > 0 ? (
            <div className="space-y-1.5 px-1">
              {playlists.slice(0, 6).map((pl) => (
                <Link
                  key={pl.id}
                  href={`/playlists/${pl.id}`}
                  onClick={() => setMobileOpen(false)}
                  className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-white/[0.05]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-rose-400/30 via-pink-500/20 to-[#1a131d] text-rose-200 ring-1 ring-white/10 transition group-hover:scale-105">
                    <ListMusic className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-rose-50/90 transition group-hover:text-rose-200">
                      {pl.name}
                    </p>
                    <p className="text-xs text-rose-100/50">
                      {pl.songCount} {t('tracks')}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-3">
              <p className="text-[13px] leading-relaxed text-rose-100/45">
                {user ? t('createFirstPlaylist') : t('signInToPlaylists')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Pinned Footer: Mobile Quick Preferences (Language + Theme) & Account Chip */}
      <div className="pb-safe mt-3 shrink-0 space-y-2.5 border-t border-white/[0.06] pt-3">
        {isMobile ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={toggleLocale}
              className="glass-pill flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold text-rose-100 transition hover:border-rose-300/40"
            >
              <Globe className="h-4 w-4 text-rose-400" />
              <span>{locale === 'en' ? 'ខ្មែរ' : 'English'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="glass-pill flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold text-rose-100 transition hover:border-rose-300/40"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-300" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-rose-600" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        ) : null}

        {user ? (
          <div className="flex items-center justify-between gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/[0.07] transition hover:bg-white/[0.07]">
            <Link
              href="/profile"
              onClick={() => setMobileOpen(false)}
              className="flex min-w-0 flex-1 items-center gap-2.5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-rose-300 to-pink-500 text-sm font-bold text-[#140d13] shadow-sm">
                {user.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  user.displayName.slice(0, 1).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-rose-50">{user.displayName}</p>
                <p className="truncate text-xs text-rose-200/55">@{user.username}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={logout}
              title={t('signOut')}
              aria-label={t('signOut')}
              className="rounded-lg p-1.5 text-rose-200/60 transition hover:bg-rose-500/15 hover:text-rose-200"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f6b8c7] to-[#f49ab2] px-3.5 py-2.5 text-sm font-semibold text-[#160d14] shadow-md shadow-rose-500/15 transition hover:brightness-105"
          >
            <UserIcon className="h-4 w-4" />
            <span>{t('signInJoin')}</span>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="tbr-shell relative flex min-h-screen bg-[#070508] text-white">
      {/* Living Ambient Aurora Background (GPU-isolated for locked 120fps scrolling) */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        style={{ contain: 'strict' }}
        aria-hidden="true"
      >
        <div
          className={cn(
            'animate-aurora-a absolute -top-44 left-1/4 h-[440px] w-[440px] rounded-full blur-[96px] transition-opacity duration-1000',
            isPlaying ? 'bg-rose-500/[0.15] opacity-100' : 'bg-rose-600/[0.09] opacity-80',
          )}
        />
        <div
          className={cn(
            'animate-aurora-b absolute bottom-0 right-1/5 h-[400px] w-[400px] rounded-full blur-[96px] transition-opacity duration-1000',
            isPlaying ? 'bg-pink-400/[0.13] opacity-100' : 'bg-pink-500/[0.06] opacity-75',
          )}
        />
      </div>

      {/* Desktop Fixed Full Sidebar (xl: 1280px+) — never moves on scroll */}
      <aside className="tbr-sidebar fixed bottom-0 left-0 top-0 z-30 hidden w-64 flex-col border-r border-white/[0.06] bg-[#0b080e]/94 px-4 py-5 backdrop-blur-2xl xl:flex">
        {renderSidebarContent(false)}
      </aside>

      {/* iPad / Tablet Fixed Floating Glass Pill Icon Rail (md–xl: 768px–1279px) — never moves on scroll */}
      <aside
        aria-label="Tablet navigation rail"
        className="fixed bottom-0 left-0 top-0 z-30 hidden w-[86px] flex-col items-center justify-between py-6 pb-28 md:flex xl:hidden"
      >
        <Link
          href="/"
          aria-label="BloomRose Home"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-300/20 via-rose-500/12 to-transparent p-1.5 shadow-[0_0_24px_rgba(244,114,182,0.28)] ring-1 ring-rose-300/35 transition hover:scale-105"
        >
          <BrandLogo className="h-full w-full" />
        </Link>

        {/* Floating vertical glass pill dock */}
        <nav className="glass-panel flex flex-col items-center gap-1.5 rounded-full px-2 py-3">
          {tabletRailNav.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            const label = t(item.labelKey);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={label}
                aria-label={label}
                className={cn(
                  'relative flex h-11 w-11 items-center justify-center rounded-full transition-colors',
                  active ? 'text-[#170c14]' : 'text-rose-100/55 hover:bg-white/[0.06] hover:text-white',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="tablet-rail-pill"
                    transition={springPill}
                    className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#f49db4] to-[#fbd0dc] shadow-[0_0_18px_rgba(244,114,182,0.5)]"
                  />
                ) : null}
                <Icon className="relative z-10 h-4.5 w-4.5" />
              </Link>
            );
          })}

          {user ? (
            <Link
              href="/profile"
              title={t('navProfile')}
              aria-label={t('navProfile')}
              className={cn(
                'relative flex h-11 w-11 items-center justify-center rounded-full transition-colors',
                pathname.startsWith('/profile')
                  ? 'text-[#170c14]'
                  : 'text-rose-100/65 hover:bg-white/[0.06] hover:text-white',
              )}
            >
              {pathname.startsWith('/profile') ? (
                <motion.span
                  layoutId="tablet-rail-pill"
                  transition={springPill}
                  className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#f49db4] to-[#fbd0dc]"
                />
              ) : null}
              <UserIcon className="relative z-10 h-4.5 w-4.5" />
            </Link>
          ) : null}

          {user?.role === 'ADMIN' ? (
            <Link
              href="/admin"
              title="Admin Studio"
              aria-label="Admin Studio"
              className={cn(
                'relative flex h-11 w-11 items-center justify-center rounded-full transition-colors',
                pathname.startsWith('/admin')
                  ? 'text-[#170c14]'
                  : 'text-rose-300/75 hover:bg-white/[0.06] hover:text-rose-200',
              )}
            >
              {pathname.startsWith('/admin') ? (
                <motion.span
                  layoutId="tablet-rail-pill"
                  transition={springPill}
                  className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#f49db4] to-[#fbd0dc]"
                />
              ) : null}
              <ShieldCheck className="relative z-10 h-4.5 w-4.5" />
            </Link>
          ) : null}
        </nav>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          title="Open full menu & playlists"
          aria-label="Open full menu"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.05] text-rose-100/75 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>
      </aside>

      {/* Slide-out Drawer (Mobile + iPad full playlists drawer) */}
      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 flex xl:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="tbr-sidebar relative z-10 flex h-[100dvh] w-72 flex-col border-r border-white/10 bg-[#0f0b12]/96 px-4 py-4 backdrop-blur-2xl"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="absolute right-3 top-4 rounded-full p-1.5 text-rose-200/70 hover:bg-white/5"
              >
                <X className="h-5 w-5" />
              </button>
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Main Content (offset cleanly for fixed sidebar/rail and fixed navbar + mobile top tabs) */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col pt-[104px] pb-36 md:pl-[86px] md:pt-[64px] md:pb-28 xl:pl-64 xl:pb-24">
        {/* Fixed Glass Top Navbar — aligned cleanly flush with sidebar */}
        <header className="tbr-header fixed left-0 right-0 top-0 z-30 border-b border-white/[0.06] bg-[#09070b]/92 backdrop-blur-2xl md:left-[86px] xl:left-64">
          <div className="flex w-full items-center justify-between gap-2.5 px-4 py-3 sm:px-6 lg:px-8">
            {/* Left: Mobile Brand Header OR Tablet/Desktop Back/Forward */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05] text-rose-200 ring-1 ring-white/10 transition active:scale-95 md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Mobile Brand Emblem */}
              <Link href="/" className="flex items-center gap-2 md:hidden">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-rose-300/20 to-pink-500/12 p-1 ring-1 ring-rose-300/35">
                  <BrandLogo className="h-full w-full" />
                </span>
                <div className="leading-tight">
                  <span className="block text-[11px] font-bold tracking-[0.18em] text-white">
                    BLOOMROSE
                  </span>
                  <span className="block text-[9px] text-rose-200/55">{t('taglineShort')}</span>
                </div>
              </Link>

              {/* Tablet/Desktop Back/Forward */}
              <div className="hidden items-center gap-1.5 md:flex">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => router.back()}
                  aria-label="Go back"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.04] text-rose-100/70 ring-1 ring-white/[0.08] transition hover:bg-white/10 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => router.forward()}
                  aria-label="Go forward"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.04] text-rose-100/70 ring-1 ring-white/[0.08] transition hover:bg-white/10 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </motion.button>
              </div>
            </div>

            {/* Right: Search + Language (KH/EN) + Theme (Dark/Light) + Stage + Auth */}
            <div className="flex flex-1 items-center justify-end gap-2 sm:gap-2.5">
              {/* Mobile search button */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((v) => !v)}
                aria-label="Toggle search bar"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.05] text-rose-100/80 ring-1 ring-white/10 transition active:scale-95 md:hidden"
              >
                <Search className="h-4 w-4" />
              </button>

              {/* Tablet & Desktop Search Pill */}
              <form onSubmit={handleSearchSubmit} className="relative hidden w-full max-w-xs md:block lg:max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rose-200/45" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  className="w-full rounded-full border border-white/[0.09] bg-white/[0.04] py-2 pl-9 pr-4 text-[13px] text-white placeholder:text-rose-100/40 backdrop-blur-md transition-all duration-200 focus:border-rose-300/45 focus:bg-white/[0.07] focus:shadow-[0_0_24px_rgba(244,114,182,0.12)] focus:outline-none"
                />
              </form>

              {/* Language Switcher (Tablet & Desktop top bar; moved into Menu Drawer on Phone) */}
              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={toggleLocale}
                title={t('switchLang')}
                aria-label={t('switchLang')}
                className="glass-pill hidden h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold text-rose-100 transition hover:border-rose-300/40 md:inline-flex"
              >
                <Globe className="h-3.5 w-3.5 text-rose-400" />
                <span>{locale === 'en' ? 'ខ្មែរ' : 'EN'}</span>
              </motion.button>

              {/* Theme Switcher (Tablet & Desktop top bar; moved into Menu Drawer on Phone) */}
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={toggleTheme}
                title={theme === 'dark' ? t('lightMode') : t('darkMode')}
                aria-label={theme === 'dark' ? t('lightMode') : t('darkMode')}
                className="glass-pill hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-rose-200 transition hover:border-rose-300/40 md:flex"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-300" />
                ) : (
                  <Moon className="h-4 w-4 text-rose-600" />
                )}
              </motion.button>

              {currentSong ? (
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={toggleStage}
                  title={t('stage3d')}
                  aria-label={t('stage3d')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-rose-300/30 bg-rose-400/14 px-2.5 text-xs font-medium text-rose-100 shadow-[0_0_20px_rgba(244,114,182,0.18)] transition hover:bg-rose-400/22 sm:px-3"
                >
                  <Sparkles className="h-3.5 w-3.5 text-rose-300" />
                  <span className="hidden sm:inline">{t('stage3d')}</span>
                </motion.button>
              ) : null}

              {/* Mobile & Tablet Auth / User Profile Link */}
              {user ? (
                <Link
                  href="/profile"
                  aria-label={t('navProfile')}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] ring-1 ring-white/12 transition hover:bg-white/10 sm:w-auto sm:gap-2 sm:pl-1 sm:pr-3 xl:hidden"
                >
                  <span className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-rose-300 to-pink-500 text-xs font-bold text-[#150c13]">
                    {user.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatarUrl}
                        alt={user.displayName}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      user.displayName.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className="hidden text-xs font-medium text-rose-50 sm:inline">
                    {user.displayName.split(' ')[0]}
                  </span>
                </Link>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Link
                    href="/login"
                    className="hidden rounded-full px-3 py-1.5 text-xs font-medium text-rose-100/75 transition hover:text-white sm:inline-block"
                  >
                    {t('signIn')}
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-3.5 py-1.5 text-xs font-semibold text-[#180d14] shadow-md shadow-rose-500/20 transition hover:brightness-105"
                  >
                    {t('join')}
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Expandable Mobile Search Bar */}
          <AnimatePresence>
            {mobileSearchOpen ? (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleSearchSubmit}
                className="relative overflow-hidden px-4 pb-3 md:hidden"
              >
                <Search className="pointer-events-none absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-300/60" />
                <input
                  type="search"
                  autoFocus
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  className="w-full rounded-full border border-rose-300/25 bg-[#150f19] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-rose-100/40 focus:border-rose-300/55 focus:outline-none"
                />
              </motion.form>
            ) : null}
          </AnimatePresence>

          {/* Mume-style Mobile Horizontal Underline Tabs */}
          <div className="no-scrollbar flex items-center gap-6 overflow-x-auto px-5 md:hidden">
            {mobileTopTabs.map((tab) => {
              const active = isRouteActive(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={cn(
                    'relative shrink-0 pb-2.5 pt-1 text-[13px] font-semibold transition-colors',
                    active ? 'text-[#e11d48] dark:text-[#f6a6bc]' : 'text-rose-100/45 hover:text-rose-100/80',
                  )}
                >
                  <span>{t(tab.labelKey)}</span>
                  {active ? (
                    <motion.span
                      layoutId="mobile-top-tab-underline"
                      transition={springPill}
                      className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#f43f5e] to-[#fb7185] shadow-[0_0_10px_rgba(244,114,182,0.65)]"
                    />
                  ) : null}
                </Link>
              );
            })}
          </div>
        </header>

        <PageTransition pathname={pathname}>{children}</PageTransition>
      </div>

      {/* Mume-style Sleek 5-Tab Mobile Bottom Bar with Menu (<768px) */}
      <nav
        aria-label="Mobile navigation"
        className="tbr-mobile-nav pb-safe fixed bottom-0 left-0 right-0 z-40 border-t border-white/[0.08] bg-[#0c0910]/96 px-1.5 pt-2 backdrop-blur-2xl md:hidden"
      >
        <div className="flex items-center justify-around">
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative flex min-w-[56px] flex-col items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-medium transition-transform active:scale-90',
                  active ? 'text-rose-500' : 'text-rose-100/50',
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="mobile-bottom-indicator"
                    transition={springPill}
                    className="absolute -top-2 h-[2.5px] w-7 rounded-full bg-gradient-to-r from-[#f43f5e] to-[#fb7185] shadow-[0_0_10px_rgba(244,114,182,0.75)]"
                  />
                ) : null}
                <Icon className={cn('h-5 w-5', active && 'drop-shadow-[0_0_8px_rgba(244,114,182,0.55)]')} />
                <span className="leading-none">{t(item.labelKey)}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={t('menu')}
            className={cn(
              'relative flex min-w-[56px] flex-col items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-medium transition-transform active:scale-90',
              mobileOpen ? 'text-rose-500' : 'text-rose-100/55 hover:text-white',
            )}
          >
            <Menu className="h-5 w-5" />
            <span className="leading-none">{t('menu')}</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
