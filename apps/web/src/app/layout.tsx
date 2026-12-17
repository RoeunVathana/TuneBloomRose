import type { Metadata } from 'next';
import { Dancing_Script, Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import { AppShell } from '@/components/AppShell';
import { NowPlayingStage } from '@/components/NowPlayingStage';
import { PersistentPlayer } from '@/components/PersistentPlayer';
import { AuthProvider } from '@/context/AuthContext';
import { PlayerProvider } from '@/context/PlayerContext';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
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
  title: 'TuneBloomRose — Listen. Discover. Bloom.',
  description:
    'An atmospheric music-listening platform to stream curated songs, explore artists and albums, and build personal playlists.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${playfair.variable} ${dancingScript.variable}`}
    >
      <body>
        <AuthProvider>
          <PlayerProvider>
            <AppShell>{children}</AppShell>
            <PersistentPlayer />
            <NowPlayingStage />
          </PlayerProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
