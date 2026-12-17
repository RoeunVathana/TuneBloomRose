import type { Metadata } from 'next';
import localFont from 'next/font/local';
import {
  Dancing_Script,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import { NowPlayingStage } from '@/components/NowPlayingStage';
import { PersistentPlayer } from '@/components/PersistentPlayer';
import { AuthProvider } from '@/context/AuthContext';
import { PlayerProvider } from '@/context/PlayerContext';
import { PreferencesProvider } from '@/context/PreferencesContext';
import { TranslationProvider } from '@/context/TranslationContext';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const notoKhmer = localFont({
  src: [
    { path: './fonts/NotoSansKhmer-400.ttf', weight: '400' },
    { path: './fonts/NotoSansKhmer-500.ttf', weight: '500' },
    { path: './fonts/NotoSansKhmer-600.ttf', weight: '600' },
    { path: './fonts/NotoSansKhmer-700.ttf', weight: '700' },
  ],
  variable: '--font-khmer',
  display: 'swap',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
});

const dancingScript = Dancing_Script({
  subsets: ['latin'],
  variable: '--font-script',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://bloomroes.online'),
  title: {
    default: 'BloomRose — Listen, Discover, Bloom',
    template: '%s | BloomRose',
  },
  description:
    'Discover curated songs, explore artists, albums and genres, and build personal playlists on BloomRose, a music listening platform in English and Khmer.',
  applicationName: 'BloomRose',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'BloomRose',
  },
  creator: 'BloomRose',
  publisher: 'BloomRose',
  category: 'music',
  alternates: { canonical: '/' },
  icons: {
    icon: '/logo.png',
    apple: '/logo.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    alternateLocale: ['km_KH'],
    url: 'https://bloomroes.online/',
    siteName: 'BloomRose',
    title: 'BloomRose — Listen, Discover, Bloom',
    description:
      'Discover curated songs, explore artists, albums and genres, and build personal playlists on BloomRose, a music listening platform in English and Khmer.',
    images: [{ url: '/logo.png', alt: 'BloomRose' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BloomRose — Listen, Discover, Bloom',
    description:
      'Discover curated songs, explore artists, albums and genres, and build personal playlists on BloomRose, a music listening platform in English and Khmer.',
    images: ['/logo.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://bloomroes.online/#organization',
      name: 'BloomRose',
      url: 'https://bloomroes.online/',
      logo: {
        '@type': 'ImageObject',
        url: 'https://bloomroes.online/logo.png',
      },
    },
    {
      '@type': 'WebSite',
      '@id': 'https://bloomroes.online/#website',
      name: 'BloomRose',
      url: 'https://bloomroes.online/',
      description:
        'Discover curated songs, artists, albums and genres, and build personal playlists.',
      inLanguage: ['en', 'km'],
      publisher: { '@id': 'https://bloomroes.online/#organization' },
    },
    {
      '@type': 'WebApplication',
      name: 'BloomRose',
      url: 'https://bloomroes.online/',
      applicationCategory: 'MusicApplication',
      operatingSystem: 'Web',
      inLanguage: ['en', 'km'],
      description:
        'A web music listening platform for discovering songs, artists, albums and genres, and creating playlists.',
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${plusJakarta.variable} ${notoKhmer.variable} ${playfair.variable} ${dancingScript.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
          }}
        />
      </head>
      <body>
        <PreferencesProvider>
          <TranslationProvider>
            <AuthProvider>
              <PlayerProvider>
                <AppShell>{children}</AppShell>
                <PersistentPlayer />
                <NowPlayingStage />
              </PlayerProvider>
            </AuthProvider>
          </TranslationProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
