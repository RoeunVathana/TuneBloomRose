# TuneBloomRose

**Listen. Discover. Bloom.**

A production-ready music-listening platform built with Next.js (App Router, TypeScript, Tailwind CSS), NestJS, PostgreSQL (Prisma), S3/Cloudflare R2 signed media URLs (with HMAC-signed local fallback), and FFmpeg audio metadata processing.

## Features
- **Catalog & Discovery**: Home feed, Songs, Artists, Albums, Genres, and Search.
- **Persistent Music Player**: Play, pause, seek, volume/mute, next, and previous across route transitions.
- **Accounts & Library**: Registration, JWT login, Favorites, User Playlists, and Play History.
- **Admin Studio (`/admin`)**: Upload audio + cover art, manage song metadata, publish/hide/delete tracks, and create artists/albums/genres.
- **Security**: Signed short-lived streaming URLs (S3/R2 presigned GET or HMAC-SHA256 local signed URLs with `Range` support), bcrypt password hashing, DTO validation, and role-based admin guards.

## Quick Start

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL:
   ```bash
   docker compose up -d
   ```
3. Install dependencies, generate Prisma client, run migrations, and seed demo data:
   ```bash
   pnpm install
   pnpm prisma:generate
   pnpm prisma:migrate
   pnpm prisma:seed
   ```
4. Start both API (`:4000`) and Web (`:3000`):
   ```bash
   pnpm dev
   ```

## Production CI/CD

GitHub Actions validates the deployment Compose file on pushes and pull requests to `main`. On a successful push to `main`, it builds the API and web images on RackNerd, starts the release, and checks the API health endpoint before marking the release current.

Add these repository Actions secrets to enable automatic deployment:

- `RACKNERD_HOST`
- `RACKNERD_USER`
- `RACKNERD_DEPLOY_KEY`
- `RACKNERD_KNOWN_HOSTS`

The server keeps its environment file at `/opt/tunebloomrose/.env`; it is not included in release archives. Docker Compose keeps PostgreSQL and uploads in named volumes. Redis is private to the Compose network and caches anonymous catalog reads for 30 seconds. Authenticated and stream requests bypass that cache.

### Seeded Demo Accounts
- **Admin**: `admin@tunebloomrose.com` / `AdminRose!2026`
- **Listener**: `listener@tunebloomrose.com` / `ListenerRose!2026`
