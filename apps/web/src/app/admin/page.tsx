'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Eye, EyeOff, Link2, Plus, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import type { AdminStats, AlbumSummary, ArtistSummary, Genre, Song } from '@/lib/types';
import { formatDuration } from '@/lib/utils';

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = usePreferences();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [artists, setArtists] = useState<ArtistSummary[]>([]);
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Upload song state
  const [sourceMode, setSourceMode] = useState<'UPLOAD' | 'LINK'>('UPLOAD');
  const [title, setTitle] = useState('');
  const [artistId, setArtistId] = useState('');
  const [albumId, setAlbumId] = useState('');
  const [genreId, setGenreId] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [durationSeconds, setDurationSeconds] = useState('');
  const [licenseInfo, setLicenseInfo] = useState('Public Domain / Creative Commons');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const MAX_COVER_BYTES = 100 * 1024 * 1024;

  const handleCoverChange = (file: File | null) => {
    if (coverPreviewUrl) {
      URL.revokeObjectURL(coverPreviewUrl);
      setCoverPreviewUrl(null);
    }
    if (!file) {
      setCoverFile(null);
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setError('Cover file must be under 100 MB.');
      setCoverFile(null);
      return;
    }
    setError(null);
    setCoverFile(file);
    setCoverPreviewUrl(URL.createObjectURL(file));
  };

  const detectedPlatform = /youtu\.be|youtube\.com/i.test(externalUrl)
    ? 'YouTube'
    : /tiktok\.com/i.test(externalUrl)
      ? 'TikTok'
      : null;

  // Quick metadata creation state
  const [newArtistName, setNewArtistName] = useState('');
  const [newGenreName, setNewGenreName] = useState('');
  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [newAlbumArtistId, setNewAlbumArtistId] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, songsRes, artistsRes, albumsRes, genresRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminSongs(),
        api.getArtists(),
        api.getAlbums(),
        api.getGenres(),
      ]);
      setStats(statsRes);
      setSongs(songsRes);
      setArtists(artistsRes);
      setAlbums(albumsRes);
      setGenres(genresRes);
      if (artistsRes.length > 0 && !artistId) {
        setArtistId(artistsRes[0].id);
        setNewAlbumArtistId(artistsRes[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (user?.role === 'ADMIN') {
      void loadAll();
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const handleUploadSong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artistId) return;
    if (sourceMode === 'UPLOAD' && !audioFile) return;
    if (sourceMode === 'LINK' && !externalUrl.trim()) return;
    setUploading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('artistId', artistId);
      if (albumId) fd.append('albumId', albumId);
      if (genreId) fd.append('genreId', genreId);
      if (durationSeconds.trim()) fd.append('durationSeconds', durationSeconds.trim());
      fd.append('licenseInfo', licenseInfo.trim());

      if (sourceMode === 'LINK') {
        fd.append('externalUrl', externalUrl.trim());
      } else if (audioFile) {
        fd.append('audio', audioFile);
      }
      if (coverFile) fd.append('cover', coverFile);

      await api.uploadSong(fd);
      setTitle('');
      setExternalUrl('');
      setDurationSeconds('');
      setAudioFile(null);
      handleCoverChange(null);
      setSuccessMsg(
        sourceMode === 'LINK'
          ? 'YouTube / TikTok track added to catalog.'
          : 'Song uploaded and processed successfully.',
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Song upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleTogglePublished = async (song: Song) => {
    try {
      const updated = await api.updateSong(song.id, { isPublished: !song.isPublished });
      setSongs((prev) => prev.map((s) => (s.id === song.id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update song.');
    }
  };

  const handleDeleteSong = async (id: string) => {
    try {
      await api.deleteSong(id);
      setSongs((prev) => prev.filter((s) => s.id !== id));
      setSuccessMsg('Song deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete song.');
    }
  };

  const handleCreateArtist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newArtistName.trim()) return;
    try {
      const created = await api.createArtist({ name: newArtistName.trim() });
      setArtists((prev) => [...prev, created]);
      setArtistId(created.id);
      setNewArtistName('');
      setSuccessMsg(`Created artist "${created.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create artist.');
    }
  };

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlbumTitle.trim() || !newAlbumArtistId) return;
    try {
      const created = await api.createAlbum({
        title: newAlbumTitle.trim(),
        artistId: newAlbumArtistId,
      });
      setAlbums((prev) => [created, ...prev]);
      setAlbumId(created.id);
      setNewAlbumTitle('');
      setSuccessMsg(`Created album "${created.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create album.');
    }
  };

  const handleCreateGenre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGenreName.trim()) return;
    try {
      const created = await api.createGenre({ name: newGenreName.trim() });
      setGenres((prev) => [...prev, created]);
      setGenreId(created.id);
      setNewGenreName('');
      setSuccessMsg(`Created genre "${created.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create genre.');
    }
  };

  if (!authLoading && (!user || user.role !== 'ADMIN')) {
    return (
      <EmptyState
        title="Admin access required"
        description="Please sign in with an administrator account to manage songs and metadata."
        action={
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 px-5 py-2 text-sm font-semibold text-white"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>Sign in</span>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-white">{t('adminTitle')}</h1>
        <p className="mt-1 text-sm text-rose-100/60">{t('adminSubtitle')}</p>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void loadAll()} /> : null}
      {successMsg ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
          {successMsg}
        </div>
      ) : null}

      {loading ? (
        <LoadingGrid count={3} />
      ) : (
        <>
          {/* Stats */}
          {stats ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Songs', value: stats.totalSongs },
                { label: 'Artists', value: stats.totalArtists },
                { label: 'Albums', value: stats.totalAlbums },
                { label: 'Users', value: stats.totalUsers },
                { label: 'Total Plays', value: stats.totalPlays },
                { label: 'Storage', value: stats.storageDriver.toUpperCase() },
              ].map((stat) => (
                <div key={stat.label} className="glass-panel rounded-2xl p-5">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-rose-100/50">
                    {stat.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-white">{stat.value}</p>
                </div>
              ))}
            </div>
          ) : null}

          {/* Upload Song / Add YouTube or TikTok Link Form */}
          <section className="glass-panel rounded-3xl p-6 sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                {sourceMode === 'LINK' ? (
                  <Link2 className="h-4 w-4 text-rose-400" />
                ) : (
                  <Upload className="h-4 w-4 text-rose-400" />
                )}
                <span>{sourceMode === 'LINK' ? 'Add YouTube / TikTok Song' : 'Upload New Song'}</span>
              </h2>

              <div className="inline-flex rounded-full border border-white/10 bg-[#110c14] p-1">
                <button
                  type="button"
                  onClick={() => setSourceMode('UPLOAD')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    sourceMode === 'UPLOAD'
                      ? 'bg-[#f5b4c4] text-[#170c14]'
                      : 'text-rose-100/65 hover:text-white'
                  }`}
                >
                  Upload MP3 / MP4
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('LINK')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    sourceMode === 'LINK'
                      ? 'bg-[#f5b4c4] text-[#170c14]'
                      : 'text-rose-100/65 hover:text-white'
                  }`}
                >
                  YouTube / TikTok Link
                </button>
              </div>
            </div>

            <form onSubmit={handleUploadSong} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-rose-100/75">Song Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Moonlight Petals"
                  className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-rose-100/75">Artist</label>
                <select
                  required
                  value={artistId}
                  onChange={(e) => setArtistId(e.target.value)}
                  className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
                >
                  <option value="">Select artist...</option>
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-rose-100/75">Album (optional)</label>
                <select
                  value={albumId}
                  onChange={(e) => setAlbumId(e.target.value)}
                  className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
                >
                  <option value="">Single / No album</option>
                  {albums.map((al) => (
                    <option key={al.id} value={al.id}>
                      {al.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-rose-100/75">Genre (optional)</label>
                <select
                  value={genreId}
                  onChange={(e) => setGenreId(e.target.value)}
                  className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
                >
                  <option value="">No genre</option>
                  {genres.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              {sourceMode === 'LINK' ? (
                <>
                  <div className="sm:col-span-2">
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs text-rose-100/75">
                        YouTube or TikTok URL
                      </label>
                      {detectedPlatform ? (
                        <span className="rounded-full bg-rose-400/20 px-2.5 py-0.5 text-[10px] font-semibold text-rose-200">
                          {detectedPlatform} link detected
                        </span>
                      ) : null}
                    </div>
                    <input
                      type="url"
                      required
                      value={externalUrl}
                      onChange={(e) => setExternalUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... or https://www.tiktok.com/@user/video/..."
                      className="w-full rounded-xl border border-rose-500/25 bg-[#110c14] px-3.5 py-2.5 text-sm text-white placeholder:text-rose-100/35 focus:border-rose-400 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-rose-100/45">
                      YouTube links automatically pull cover thumbnails unless you upload a custom cover below.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-rose-100/75">
                      Duration in seconds (optional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={durationSeconds}
                      onChange={(e) => setDurationSeconds(e.target.value)}
                      placeholder="180"
                      className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="mb-1 block text-xs text-rose-100/75">
                    Audio / Video Track (MP3, MP4, WAV, FLAC, OGG, WebM, MOV — up to 100 MB)
                  </label>
                  <input
                    type="file"
                    required
                    accept="audio/*,video/mp4,video/webm,video/quicktime,.mp3,.mp4,.wav,.flac,.ogg,.m4a,.webm,.mov"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      if (file && file.size > MAX_COVER_BYTES) {
                        setError('Track file must be under 100 MB.');
                        setAudioFile(null);
                        return;
                      }
                      setError(null);
                      setAudioFile(file);
                    }}
                    className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-xs text-rose-100 file:mr-3 file:rounded-lg file:border-0 file:bg-rose-500/20 file:px-3 file:py-1 file:text-xs file:text-rose-200"
                  />
                  {audioFile ? (
                    <p className="mt-1.5 text-[11px] text-rose-200/70">
                      {audioFile.name} ({(audioFile.size / (1024 * 1024)).toFixed(2)} MB) •{' '}
                      {audioFile.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(audioFile.name)
                        ? 'MP4 / Video Track'
                        : 'Audio Track'}
                    </p>
                  ) : null}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs text-rose-100/75">
                  Cover Media (optional — Image, GIF, or Video under 100 MB)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                  onChange={(e) => handleCoverChange(e.target.files?.[0] || null)}
                  className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-xs text-rose-100 file:mr-3 file:rounded-lg file:border-0 file:bg-rose-500/20 file:px-3 file:py-1 file:text-xs file:text-rose-200"
                />
                {coverPreviewUrl && coverFile ? (
                  <div className="mt-2.5 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#100b14] p-2.5">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-black">
                      {coverFile.type.startsWith('video/') ? (
                        <video
                          src={coverPreviewUrl}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coverPreviewUrl}
                          alt="Cover preview"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="truncate font-medium text-white">{coverFile.name}</p>
                      <p className="text-[11px] text-rose-200/60">
                        {(coverFile.size / (1024 * 1024)).toFixed(2)} MB •{' '}
                        {coverFile.type.startsWith('video/')
                          ? 'Looping Video Cover'
                          : coverFile.type === 'image/gif'
                            ? 'Animated GIF Cover'
                            : 'Image Cover'}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-rose-100/75">License / Attribution</label>
                <input
                  type="text"
                  value={licenseInfo}
                  onChange={(e) => setLicenseInfo(e.target.value)}
                  className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-2 rounded-full bg-[#f5b4c4] px-6 py-2.5 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/20 transition hover:bg-[#fcc7d4] disabled:opacity-50"
                >
                  {sourceMode === 'LINK' ? (
                    <Link2 className="h-4 w-4" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>
                    {uploading
                      ? 'Saving...'
                      : sourceMode === 'LINK'
                        ? 'Add Link to Catalog'
                        : 'Upload Song'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Quick Metadata Creators */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <form onSubmit={handleCreateArtist} className="glass-panel space-y-4 rounded-3xl p-6">
              <h3 className="text-sm font-semibold text-white">Quick Add Artist</h3>
              <input
                type="text"
                required
                value={newArtistName}
                onChange={(e) => setNewArtistName(e.target.value)}
                placeholder="Artist name"
                className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-400/20 px-4 py-2 text-xs font-medium text-rose-100 transition hover:bg-rose-400/30"
              >
                <Plus className="h-3.5 w-3.5" /> Add Artist
              </button>
            </form>

            <form onSubmit={handleCreateAlbum} className="glass-panel space-y-4 rounded-3xl p-6">
              <h3 className="text-sm font-semibold text-white">Quick Add Album</h3>
              <input
                type="text"
                required
                value={newAlbumTitle}
                onChange={(e) => setNewAlbumTitle(e.target.value)}
                placeholder="Album title"
                className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none"
              />
              <select
                required
                value={newAlbumArtistId}
                onChange={(e) => setNewAlbumArtistId(e.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none"
              >
                {artists.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-400/20 px-4 py-2 text-xs font-medium text-rose-100 transition hover:bg-rose-400/30"
              >
                <Plus className="h-3.5 w-3.5" /> Add Album
              </button>
            </form>

            <form onSubmit={handleCreateGenre} className="glass-panel space-y-4 rounded-3xl p-6">
              <h3 className="text-sm font-semibold text-white">Quick Add Genre</h3>
              <input
                type="text"
                required
                value={newGenreName}
                onChange={(e) => setNewGenreName(e.target.value)}
                placeholder="Genre name"
                className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-400/20 px-4 py-2 text-xs font-medium text-rose-100 transition hover:bg-rose-400/30"
              >
                <Plus className="h-3.5 w-3.5" /> Add Genre
              </button>
            </form>
          </div>

          {/* Manage Songs Table */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">Manage Songs ({songs.length})</h2>
            <div className="glass-panel overflow-x-auto rounded-3xl">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-rose-100/50">
                  <tr>
                    <th className="px-5 py-4">Title</th>
                    <th className="px-5 py-4">Artist</th>
                    <th className="px-5 py-4">Source</th>
                    <th className="px-5 py-4">Duration</th>
                    <th className="px-5 py-4">Plays</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {songs.map((song) => (
                    <tr key={song.id} className="transition hover:bg-white/[0.03]">
                      <td className="px-5 py-4 font-medium text-white">{song.title}</td>
                      <td className="px-5 py-4 text-rose-100/70">{song.artist.name}</td>
                      <td className="px-5 py-4">
                        {song.sourceType === 'YOUTUBE' ? (
                          <a
                            href={song.externalUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-medium text-red-300 hover:bg-red-500/25"
                          >
                            <span>YouTube</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : song.sourceType === 'TIKTOK' ? (
                          <a
                            href={song.externalUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-fuchsia-500/15 px-2.5 py-0.5 text-[11px] font-medium text-fuchsia-300 hover:bg-fuchsia-500/25"
                          >
                            <span>TikTok</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : song.mediaType === 'video' ? (
                          <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-200">
                            MP4 Video
                          </span>
                        ) : (
                          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-rose-100/70">
                            Audio
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-rose-100/60">
                        {formatDuration(song.durationSeconds)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-rose-100/60">{song.playCount}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            song.isPublished
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {song.isPublished ? 'Published' : 'Hidden'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleTogglePublished(song)}
                            title={song.isPublished ? 'Hide song' : 'Publish song'}
                            className="rounded-lg p-1.5 text-rose-100/60 hover:bg-white/5 hover:text-white"
                          >
                            {song.isPublished ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteSong(song.id)}
                            title="Delete song"
                            className="rounded-lg p-1.5 text-rose-100/60 hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
