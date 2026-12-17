import { BadRequestException } from '@nestjs/common';
import { SongSourceType } from '@prisma/client';
import { parseExternalMediaUrl } from './media-links.util';

describe('parseExternalMediaUrl', () => {
  it('parses standard YouTube watch URLs and builds embed + thumbnail URLs', () => {
    const res = parseExternalMediaUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s');
    expect(res.sourceType).toBe(SongSourceType.YOUTUBE);
    expect(res.externalId).toBe('dQw4w9WgXcQ');
    expect(res.embedUrl).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0');
    expect(res.thumbnailUrl).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });

  it('parses youtu.be short links and YouTube Shorts', () => {
    const shortRes = parseExternalMediaUrl('https://youtu.be/abcdefghijk');
    expect(shortRes.sourceType).toBe(SongSourceType.YOUTUBE);
    expect(shortRes.externalId).toBe('abcdefghijk');

    const shortsRes = parseExternalMediaUrl('https://www.youtube.com/shorts/1234567890a');
    expect(shortsRes.sourceType).toBe(SongSourceType.YOUTUBE);
    expect(shortsRes.externalId).toBe('1234567890a');
  });

  it('parses TikTok video URLs and extracts numeric video ID', () => {
    const res = parseExternalMediaUrl('https://www.tiktok.com/@tunebloom/video/7312345678901234567');
    expect(res.sourceType).toBe(SongSourceType.TIKTOK);
    expect(res.externalId).toBe('7312345678901234567');
    expect(res.embedUrl).toBe('https://www.tiktok.com/embed/v2/7312345678901234567');
  });

  it('rejects non-YouTube/non-TikTok URLs and invalid protocols', () => {
    expect(() => parseExternalMediaUrl('https://evil.example.com/watch?v=dQw4w9WgXcQ')).toThrow(
      BadRequestException,
    );
    expect(() => parseExternalMediaUrl('javascript:alert(1)')).toThrow(BadRequestException);
  });
});
