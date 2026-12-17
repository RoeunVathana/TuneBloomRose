import { BadRequestException } from '@nestjs/common';
import { SongSourceType } from '@prisma/client';

export interface ParsedExternalMedia {
  sourceType: SongSourceType;
  externalId: string | null;
  canonicalUrl: string;
  embedUrl: string | null;
  thumbnailUrl: string | null;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const TIKTOK_ID_REGEX = /^\d{8,25}$/;

export function buildEmbedUrl(
  sourceType: SongSourceType,
  externalId: string | null,
): string | null {
  if (sourceType === SongSourceType.YOUTUBE && externalId && YOUTUBE_ID_REGEX.test(externalId)) {
    return `https://www.youtube.com/embed/${externalId}?autoplay=1&rel=0`;
  }
  if (sourceType === SongSourceType.TIKTOK && externalId && TIKTOK_ID_REGEX.test(externalId)) {
    return `https://www.tiktok.com/embed/v2/${externalId}`;
  }
  return null;
}

export function parseExternalMediaUrl(rawUrl: string): ParsedExternalMedia {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException('Please enter a valid YouTube or TikTok URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestException('Only http(s) YouTube or TikTok URLs are supported.');
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

  // YouTube parsing: youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/..., youtube.com/embed/..., music.youtube.com/watch?v=...
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be'
  ) {
    let videoId: string | null = null;
    const segments = parsed.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be') {
      videoId = segments[0] || null;
    } else if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v');
    } else if (
      (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live') &&
      segments[1]
    ) {
      videoId = segments[1];
    }

    if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
      throw new BadRequestException(
        'Could not extract a valid 11-character YouTube video ID from the URL.',
      );
    }

    return {
      sourceType: SongSourceType.YOUTUBE,
      externalId: videoId,
      canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: buildEmbedUrl(SongSourceType.YOUTUBE, videoId),
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }

  // TikTok parsing: tiktok.com/@user/video/<id>, m.tiktok.com/v/<id>.html, vm.tiktok.com/<code>, vt.tiktok.com/<code>
  if (
    host === 'tiktok.com' ||
    host === 'm.tiktok.com' ||
    host === 'vm.tiktok.com' ||
    host === 'vt.tiktok.com'
  ) {
    let videoId: string | null = null;
    const videoMatch = /\/(?:video|photo)\/(\d{8,25})/.exec(parsed.pathname);
    const mobileMatch = /\/v\/(\d{8,25})/.exec(parsed.pathname);
    if (videoMatch) {
      videoId = videoMatch[1];
    } else if (mobileMatch) {
      videoId = mobileMatch[1];
    }

    const canonicalUrl = `https://${parsed.hostname}${parsed.pathname}`;

    return {
      sourceType: SongSourceType.TIKTOK,
      externalId: videoId,
      canonicalUrl,
      embedUrl: buildEmbedUrl(SongSourceType.TIKTOK, videoId),
      thumbnailUrl: null,
    };
  }

  throw new BadRequestException(
    'Unsupported link. Only YouTube (youtube.com, youtu.be) and TikTok (tiktok.com) URLs are allowed.',
  );
}
