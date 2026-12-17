import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

const prisma = new PrismaClient();

/**
 * Generate a minimal valid mono PCM WAV buffer with a pleasant gentle chord tone
 * so local development playback works out of the box using only synthesized public-domain audio.
 */
function createSynthesizedWav(durationSec: number, baseFreqHz: number): Buffer {
  const sampleRate = 22050;
  const numSamples = sampleRate * durationSec;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope = Math.min(1, t * 4) * Math.min(1, (durationSec - t) * 2);
    const wave =
      0.5 * Math.sin(2 * Math.PI * baseFreqHz * t) +
      0.3 * Math.sin(2 * Math.PI * baseFreqHz * 1.25 * t) +
      0.2 * Math.sin(2 * Math.PI * baseFreqHz * 1.5 * t);
    const sample = Math.max(-1, Math.min(1, wave * envelope * 0.35));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  return buffer;
}

async function main() {
  const adminPassword = await bcrypt.hash('AdminRose!2026', 10);
  const userPassword = await bcrypt.hash('ListenerRose!2026', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@tunebloomrose.com' },
    update: {},
    create: {
      email: 'admin@tunebloomrose.com',
      username: 'roseadmin',
      displayName: 'TuneBloomRose Admin',
      passwordHash: adminPassword,
      role: Role.ADMIN,
    },
  });

  const listener = await prisma.user.upsert({
    where: { email: 'listener@tunebloomrose.com' },
    update: {},
    create: {
      email: 'listener@tunebloomrose.com',
      username: 'petal_listener',
      displayName: 'Aria Petal',
      passwordHash: userPassword,
      role: Role.USER,
    },
  });

  const genresData = [
    { name: 'Ambient Bloom', nameKm: 'តន្ត្រីសម្រាកអារម្មណ៍', slug: 'ambient-bloom', accentHex: '#f43f5e' },
    { name: 'Classical Piano', nameKm: 'ព្យាណូបុរាណ', slug: 'classical-piano', accentHex: '#ec4899' },
    { name: 'Lo-Fi Chill', nameKm: 'ឡូហ្វាយ សម្រាកកាយ', slug: 'lo-fi-chill', accentHex: '#fb7185' },
    { name: 'Acoustic Folk', nameKm: 'តន្ត្រីអាគូស្ទីក', slug: 'acoustic-folk', accentHex: '#db2777' },
    { name: 'Synthwave Rose', nameKm: 'ស៊ីនវ៉េវ រ៉ូស', slug: 'synthwave-rose', accentHex: '#be185d' },
  ];

  const genres = await Promise.all(
    genresData.map((g) =>
      prisma.genre.upsert({
        where: { slug: g.slug },
        update: { name: g.name, nameKm: g.nameKm, accentHex: g.accentHex },
        create: g,
      }),
    ),
  );

  const genreMap = Object.fromEntries(genres.map((g) => [g.slug, g]));

  const artist1 = await prisma.artist.upsert({
    where: { slug: 'clara-velvet' },
    update: { imageKey: 'covers/morning-dew-prelude.jpg' },
    create: {
      name: 'Clara Velvet',
      slug: 'clara-velvet',
      bio: 'Composer of delicate nocturnal piano pieces and ambient botanical soundscapes.',
      imageKey: 'covers/morning-dew-prelude.jpg',
    },
  });

  const artist2 = await prisma.artist.upsert({
    where: { slug: 'nocturne-garden' },
    update: { imageKey: 'covers/crimson-twilight.jpg' },
    create: {
      name: 'Nocturne Garden',
      slug: 'nocturne-garden',
      bio: 'Instrumental collective blending warm analog synths with gentle acoustic textures.',
      imageKey: 'covers/crimson-twilight.jpg',
    },
  });

  const artist3 = await prisma.artist.upsert({
    where: { slug: 'solstice-strings' },
    update: { imageKey: 'covers/blossom-waltz.jpg' },
    create: {
      name: 'Solstice Strings',
      slug: 'solstice-strings',
      bio: 'Public-domain chamber ensemble performing timeless classical and acoustic works.',
      imageKey: 'covers/blossom-waltz.jpg',
    },
  });

  const album1 = await prisma.album.upsert({
    where: { slug: 'petals-at-dusk' },
    update: { coverKey: 'covers/rosewater-reverie.jpg' },
    create: {
      title: 'Petals at Dusk',
      slug: 'petals-at-dusk',
      releaseYear: 2025,
      coverKey: 'covers/rosewater-reverie.jpg',
      artistId: artist1.id,
    },
  });

  const album2 = await prisma.album.upsert({
    where: { slug: 'velvet-horizon' },
    update: { coverKey: 'covers/crimson-twilight.jpg' },
    create: {
      title: 'Velvet Horizon',
      slug: 'velvet-horizon',
      releaseYear: 2026,
      coverKey: 'covers/crimson-twilight.jpg',
      artistId: artist2.id,
    },
  });

  const uploadsDir = path.resolve(process.env.LOCAL_STORAGE_DIR || './uploads');
  await fs.mkdir(path.join(uploadsDir, 'audio'), { recursive: true });
  await fs.mkdir(path.join(uploadsDir, 'covers'), { recursive: true });

  const seedCoversDir = path.resolve(__dirname, '../seed-assets/covers');
  try {
    const coverFiles = await fs.readdir(seedCoversDir);
    for (const file of coverFiles) {
      await fs.copyFile(path.join(seedCoversDir, file), path.join(uploadsDir, 'covers', file));
    }
  } catch {
    // seed-assets/covers optional
  }

  const tracks = [
    {
      title: 'Morning Dew Prelude',
      slug: 'morning-dew-prelude',
      durationSeconds: 18,
      freq: 261.63,
      trackNumber: 1,
      artistId: artist1.id,
      albumId: album1.id,
      genreId: genreMap['classical-piano'].id,
      playCount: 142,
    },
    {
      title: 'Rosewater Reverie',
      slug: 'rosewater-reverie',
      durationSeconds: 20,
      freq: 293.66,
      trackNumber: 2,
      artistId: artist1.id,
      albumId: album1.id,
      genreId: genreMap['ambient-bloom'].id,
      playCount: 215,
    },
    {
      title: 'Crimson Twilight',
      slug: 'crimson-twilight',
      durationSeconds: 16,
      freq: 329.63,
      trackNumber: 1,
      artistId: artist2.id,
      albumId: album2.id,
      genreId: genreMap['synthwave-rose'].id,
      playCount: 189,
    },
    {
      title: 'Tea & Raindrops',
      slug: 'tea-and-raindrops',
      durationSeconds: 22,
      freq: 349.23,
      trackNumber: 2,
      artistId: artist2.id,
      albumId: album2.id,
      genreId: genreMap['lo-fi-chill'].id,
      playCount: 310,
    },
    {
      title: 'Blossom Waltz',
      slug: 'blossom-waltz',
      durationSeconds: 18,
      freq: 392.0,
      trackNumber: 1,
      artistId: artist3.id,
      albumId: null,
      genreId: genreMap['acoustic-folk'].id,
      playCount: 98,
    },
  ];

  const createdSongs = [];
  for (const track of tracks) {
    const audioKey = `audio/${track.slug}.wav`;
    const coverKey = `covers/${track.slug}.jpg`;
    const wavPath = path.join(uploadsDir, audioKey);
    await fs.writeFile(wavPath, createSynthesizedWav(track.durationSeconds, track.freq));

    const song = await prisma.song.upsert({
      where: { slug: track.slug },
      update: { audioKey, coverKey, durationSeconds: track.durationSeconds },
      create: {
        title: track.title,
        slug: track.slug,
        durationSeconds: track.durationSeconds,
        audioKey,
        coverKey,
        trackNumber: track.trackNumber,
        playCount: track.playCount,
        isPublished: true,
        licenseInfo: 'Public Domain (Synthesized Demo Audio)',
        artistId: track.artistId,
        albumId: track.albumId,
        genreId: track.genreId,
      },
    });
    createdSongs.push(song);
  }

  // Seed a sample playlist for the demo listener
  const existingPlaylist = await prisma.playlist.findFirst({
    where: { userId: listener.id, name: 'Evening Rose Mix' },
  });

  if (!existingPlaylist && createdSongs.length >= 2) {
    await prisma.playlist.create({
      data: {
        name: 'Evening Rose Mix',
        description: 'Soft instrumental tracks to unwind and bloom.',
        isPublic: true,
        userId: listener.id,
        songs: {
          create: createdSongs.slice(0, 3).map((s, idx) => ({
            songId: s.id,
            position: idx,
          })),
        },
      },
    });
  }

  console.log(`Seeded admin (${admin.email}), listener (${listener.email}), and ${createdSongs.length} songs.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
