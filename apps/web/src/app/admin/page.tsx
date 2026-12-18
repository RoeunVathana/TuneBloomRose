'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Crop,
  ExternalLink,
  Eye,
  EyeOff,
  Languages,
  Link2,
  Pencil,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ImageCropModal, isCroppableImage } from '@/components/ImageCropModal';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import { getGenreLabel } from '@/lib/i18n';
import type { AdminStats, AlbumSummary, ArtistSummary, Genre, Song } from '@/lib/types';
import { formatDuration } from '@/lib/utils';
import AdminEntityManager from './AdminEntityManager';

type AdminSection = 'songs' | 'artists' | 'albums' | 'genres' | 'users' | 'playlists';

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { locale, t } = usePreferences();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [artists, setArtists] = useState<ArtistSummary[]>([]);
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [activeSection, setActiveSection] = useState<AdminSection>('songs');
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
  const [pendingCoverCrop, setPendingCoverCrop] = useState<File | null>(null);
  const [rawCoverSource, setRawCoverSource] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [editingSongId, setEditingSongId] = useState<string | null>(null);
  const [editSongTitle, setEditSongTitle] = useState('');
  const [editSongArtistId, setEditSongArtistId] = useState('');
  const [editSongAlbumId, setEditSongAlbumId] = useState('');
  const [editSongGenreId, setEditSongGenreId] = useState('');
  const [editSongTrackNumber, setEditSongTrackNumber] = useState('');
  const [editSongDuration, setEditSongDuration] = useState('');
  const [editSongLicense, setEditSongLicense] = useState('');
  const [editSongExternalUrl, setEditSongExternalUrl] = useState('');
  const [editSongAudioFile, setEditSongAudioFile] = useState<File | null>(null);
  const [editSongCoverFile, setEditSongCoverFile] = useState<File | null>(null);
  const [savingSong, setSavingSong] = useState(false);

  const MAX_COVER_BYTES = 100 * 1024 * 1024;

  const applyCoverFile = (file: File | null) => {
    if (coverPreviewUrl) {
      URL.revokeObjectURL(coverPreviewUrl);
      setCoverPreviewUrl(null);
    }
    if (!file) {
      setCoverFile(null);
      setRawCoverSource(null);
      return;
    }
    setError(null);
    setCoverFile(file);
    setCoverPreviewUrl(URL.createObjectURL(file));
  };

  const handleCoverChange = (file: File | null) => {
    if (!file) {
      applyCoverFile(null);
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setError('Cover file must be under 100 MB.');
      applyCoverFile(null);
      return;
    }
    setError(null);
    if (isCroppableImage(file)) {
      setRawCoverSource(file);
      setPendingCoverCrop(file);
    } else {
      setRawCoverSource(null);
      applyCoverFile(file);
    }
  };

  const detectedPlatform = /youtu\.be|youtube\.com/i.test(externalUrl)
    ? 'YouTube'
    : /tiktok\.com/i.test(externalUrl)
      ? 'TikTok'
      : null;

  // Quick metadata & Song Type management state
  const [newArtistName, setNewArtistName] = useState('');
  const [newGenreName, setNewGenreName] = useState('');
  const [newGenreNameKm, setNewGenreNameKm] = useState('');
  const [newGenreColor, setNewGenreColor] = useState('#f43f5e');
  const [editingGenreId, setEditingGenreId] = useState<string | null>(null);
  const [editGenreName, setEditGenreName] = useState('');
  const [editGenreNameKm, setEditGenreNameKm] = useState('');
  const [editGenreColor, setEditGenreColor] = useState('#f43f5e');
  const [savingGenre, setSavingGenre] = useState(false);
  const [translatingGenre, setTranslatingGenre] = useState(false);

  const handleAutoTranslateGenre = async (sourceText: string, mode: 'new' | 'edit') => {
    const clean = sourceText.trim();
    if (!clean) return;
    setTranslatingGenre(true);
    setError(null);
    try {
      const res = await api.translateBatch([clean], 'km');
      const translated = res.translations?.[clean];
      if (translated) {
        if (mode === 'new') setNewGenreNameKm(translated);
        else setEditGenreNameKm(translated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-translate failed.');
    } finally {
      setTranslatingGenre(false);
    }
  };
  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [newAlbumArtistId, setNewAlbumArtistId] = useState('');

  const loadAll = async (showLoading = true) => {
    if (showLoading) setLoading(true);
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
      if (showLoading) setLoading(false);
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
          ? 'Link saved. It plays in the official YouTube/TikTok player; upload licensed audio for native and lock-screen playback.'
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

  const startEditSong = (song: Song) => {
    setEditingSongId(song.id);
    setEditSongTitle(song.title);
    setEditSongArtistId(song.artist.id);
    setEditSongAlbumId(song.album?.id || '');
    setEditSongGenreId(song.genre?.id || '');
    setEditSongTrackNumber(song.trackNumber ? String(song.trackNumber) : '');
    setEditSongDuration(song.durationSeconds ? String(song.durationSeconds) : '');
    setEditSongLicense(song.licenseInfo);
    setEditSongExternalUrl(song.externalUrl || '');
    setEditSongAudioFile(null);
    setEditSongCoverFile(null);
  };

  const handleSaveSong = async (event: React.FormEvent, song: Song) => {
    event.preventDefault();
    if ((song.sourceType === 'YOUTUBE' || song.sourceType === 'TIKTOK') && !editSongExternalUrl.trim() && !editSongAudioFile) {
      setError('Keep the current external link or upload a playable file before saving.');
      return;
    }
    setSavingSong(true);
    setError(null);
    const formData = new FormData();
    formData.append('title', editSongTitle.trim());
    formData.append('artistId', editSongArtistId);
    formData.append('albumId', editSongAlbumId);
    formData.append('genreId', editSongGenreId);
    formData.append('licenseInfo', editSongLicense.trim());
    if (editSongTrackNumber) formData.append('trackNumber', editSongTrackNumber);
    if (editSongDuration) formData.append('durationSeconds', editSongDuration);
    if (editSongExternalUrl.trim()) formData.append('externalUrl', editSongExternalUrl.trim());
    if (editSongAudioFile) formData.append('audio', editSongAudioFile);
    if (editSongCoverFile) formData.append('cover', editSongCoverFile);

    try {
      const updated = await api.updateSong(song.id, formData);
      setSongs((current) => current.map((item) => (item.id === song.id ? updated : item)));
      setEditingSongId(null);
      setSuccessMsg(`Updated “${updated.title}”.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update song.');
    } finally {
      setSavingSong(false);
    }
  };

  const handleChangeSongGenre = async (song: Song, nextGenreId: string) => {
    try {
      setError(null);
      const updated = await api.updateSong(song.id, { genreId: nextGenreId || null });
      setSongs((prev) => prev.map((s) => (s.id === song.id ? updated : s)));
      const refreshedGenres = await api.getGenres();
      setGenres(refreshedGenres);
      setSuccessMsg(`Updated song type for "${song.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update song type.');
    }
  };

  const handleDeleteSong = async (id: string) => {
    const song = songs.find((item) => item.id === id);
    if (!window.confirm(`Delete “${song?.title || 'this song'}” and its uploaded media?`)) return;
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
    setSavingGenre(true);
    setError(null);
    try {
      const created = await api.createGenre({
        name: newGenreName.trim(),
        nameKm: newGenreNameKm.trim() || undefined,
        accentHex: newGenreColor,
      });
      setGenres((prev) => [...prev, { ...created, songCount: 0 }].sort((a, b) => a.name.localeCompare(b.name)));
      setGenreId(created.id);
      setNewGenreName('');
      setNewGenreNameKm('');
      setNewGenreColor('#f43f5e');
      setSuccessMsg(`Created song type "${created.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create song type.');
    } finally {
      setSavingGenre(false);
    }
  };

  const startEditGenre = (genre: Genre) => {
    setEditingGenreId(genre.id);
    setEditGenreName(genre.name);
    setEditGenreNameKm(genre.nameKm || '');
    setEditGenreColor(genre.accentHex || '#f43f5e');
  };

  const handleSaveGenre = async (id: string) => {
    if (!editGenreName.trim()) return;
    setSavingGenre(true);
    setError(null);
    try {
      const updated = await api.updateGenre(id, {
        name: editGenreName.trim(),
        nameKm: editGenreNameKm.trim(),
        accentHex: editGenreColor,
      });
      setGenres((prev) =>
        prev
          .map((g) => (g.id === id ? { ...g, ...updated } : g))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
      setSongs((prev) =>
        prev.map((s) => (s.genre?.id === id ? { ...s, genre: { ...s.genre, ...updated } } : s)),
      );
      setEditingGenreId(null);
      setSuccessMsg(`Updated song type "${updated.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update song type.');
    } finally {
      setSavingGenre(false);
    }
  };

  const handleDeleteGenre = async (genre: Genre) => {
    if (!window.confirm(`Delete genre “${genre.name}”? Its songs will stay and become uncategorized.`)) return;
    setError(null);
    try {
      await api.deleteGenre(genre.id);
      setGenres((prev) => prev.filter((g) => g.id !== genre.id));
      setSongs((prev) => prev.map((s) => (s.genre?.id === genre.id ? { ...s, genre: null } : s)));
      if (genreId === genre.id) setGenreId('');
      if (editingGenreId === genre.id) setEditingGenreId(null);
      setSuccessMsg(`Deleted song type "${genre.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete song type.');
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

          <nav aria-label="Admin sections" className="flex gap-2 overflow-x-auto rounded-2xl border border-white/[0.08] bg-white/[0.025] p-2">
            {([
              ['songs', 'Songs'],
              ['artists', 'Artists'],
              ['albums', 'Albums'],
              ['genres', 'Genres'],
              ['users', 'Users'],
              ['playlists', 'Playlists'],
            ] as const).map(([section, label]) => (
              <button
                key={section}
                type="button"
                onClick={() => setActiveSection(section)}
                aria-current={activeSection === section ? 'page' : undefined}
                className={`shrink-0 rounded-xl px-4 py-2 text-xs font-medium transition ${
                  activeSection === section
                    ? 'bg-[#f5b4c4] text-[#170c14]'
                    : 'text-rose-100/65 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Upload Song / Add YouTube or TikTok Link Form */}
          {activeSection === 'songs' ? (
          <>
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
                <label className="mb-1 block text-xs text-rose-100/75">{t('songType')}</label>
                <select
                  value={genreId}
                  onChange={(e) => setGenreId(e.target.value)}
                  className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
                >
                  <option value="">{t('noType')}</option>
                  {genres.map((g) => (
                    <option key={g.id} value={g.id}>
                      {getGenreLabel(g, locale)}
                      {g.nameKm && locale === 'en' ? ` (${g.nameKm})` : ''}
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
                    <p className="mt-1 text-[11px] text-rose-100/65">
                      This saves a link only; BloomRose cannot play YouTube/TikTok audio directly. Upload the licensed MP3/MP4 in the Upload tab, or edit this song and add its audio file, for in-app and lock-screen playback. YouTube links can still provide cover thumbnails.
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
                  onChange={(e) => {
                    handleCoverChange(e.target.files?.[0] || null);
                    e.target.value = '';
                  }}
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
                            : 'Cropped Image Cover'}
                      </p>
                    </div>
                    {rawCoverSource ? (
                      <button
                        type="button"
                        onClick={() => setPendingCoverCrop(rawCoverSource)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-400/20 px-3 py-1.5 text-[11px] font-medium text-rose-200 transition hover:bg-rose-400/30"
                      >
                        <Crop className="h-3.5 w-3.5" />
                        <span>{t('recropLabel')}</span>
                      </button>
                    ) : null}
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

          {/* Quick Artist & Album Creators */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form onSubmit={handleCreateArtist} className="glass-panel space-y-4 rounded-3xl p-6">
              <h3 className="text-sm font-semibold text-white">{t('quickAddArtist')}</h3>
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
                <Plus className="h-3.5 w-3.5" /> {t('addArtist')}
              </button>
            </form>

            <form onSubmit={handleCreateAlbum} className="glass-panel space-y-4 rounded-3xl p-6">
              <h3 className="text-sm font-semibold text-white">{t('quickAddAlbum')}</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-400/20 px-4 py-2 text-xs font-medium text-rose-100 transition hover:bg-rose-400/30"
              >
                <Plus className="h-3.5 w-3.5" /> {t('addAlbum')}
              </button>
            </form>
          </div>
          </>
          ) : null}

          {/* Manage Song Types / Genres (Add, Edit EN & Khmer, Color, Delete) */}
          {activeSection === 'genres' ? (
          <section className="glass-panel space-y-6 rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Sparkles className="h-4.5 w-4.5 text-rose-400" />
                  <span>
                    {t('manageSongTypes')} ({genres.length})
                  </span>
                </h2>
                <p className="mt-1 text-xs text-rose-100/60">{t('manageSongTypesSub')}</p>
              </div>
            </div>

            {/* Add New Song Type Form */}
            <form
              onSubmit={handleCreateGenre}
              className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end"
            >
              <div>
                <label className="mb-1 block text-xs text-rose-100/75">{t('songTypeEn')}</label>
                <input
                  type="text"
                  required
                  value={newGenreName}
                  onChange={(e) => setNewGenreName(e.target.value)}
                  placeholder="e.g. Khmer Pop"
                  className="w-full rounded-xl border border-white/10 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs text-rose-100/75">{t('songTypeKm')}</label>
                  <button
                    type="button"
                    disabled={translatingGenre || !newGenreName.trim()}
                    onClick={() => void handleAutoTranslateGenre(newGenreName, 'new')}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-400/20 px-2.5 py-0.5 text-[10px] font-semibold text-rose-200 transition hover:bg-rose-400/30 disabled:opacity-40"
                  >
                    <Languages className="h-3 w-3" />
                    <span>{translatingGenre ? '...' : 'Auto ខ្មែរ'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={newGenreNameKm}
                  onChange={(e) => setNewGenreNameKm(e.target.value)}
                  placeholder="ឧ. បទខ្មែរពេញនិយម"
                  className="w-full rounded-xl border border-white/10 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-rose-100/75">Color</label>
                <input
                  type="color"
                  aria-label="Song type accent color"
                  value={newGenreColor}
                  onChange={(e) => setNewGenreColor(e.target.value)}
                  className="h-[42px] w-14 cursor-pointer rounded-xl border border-white/10 bg-[#110c14] p-1"
                />
              </div>

              <button
                type="submit"
                disabled={savingGenre}
                className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#f5b4c4] px-5 text-xs font-semibold text-[#170c14] shadow-md shadow-rose-500/20 transition hover:bg-[#fcc7d4] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>{t('addSongType')}</span>
              </button>
            </form>

            {/* Song Types List with Inline Edit & Delete */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {genres.map((genre) => {
                const isEditing = editingGenreId === genre.id;
                return (
                  <div
                    key={genre.id}
                    className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-rose-300/30"
                  >
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <input
                            type="text"
                            value={editGenreName}
                            onChange={(e) => setEditGenreName(e.target.value)}
                            placeholder={t('songTypeEn')}
                            className="w-full rounded-xl border border-rose-400/40 bg-[#110c14] px-3 py-2 text-sm text-white focus:outline-none"
                          />
                          <input
                            type="text"
                            value={editGenreNameKm}
                            onChange={(e) => setEditGenreNameKm(e.target.value)}
                            placeholder={t('songTypeKm')}
                            className="w-full rounded-xl border border-rose-400/40 bg-[#110c14] px-3 py-2 text-sm text-white focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="color"
                            aria-label="Edit song type color"
                            value={editGenreColor}
                            onChange={(e) => setEditGenreColor(e.target.value)}
                            className="h-9 w-12 cursor-pointer rounded-lg border border-white/10 bg-[#110c14] p-1"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingGenreId(null)}
                              className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-rose-100 hover:bg-white/15"
                            >
                              <X className="h-3.5 w-3.5" /> {t('cancel')}
                            </button>
                            <button
                              type="button"
                              disabled={savingGenre}
                              onClick={() => void handleSaveGenre(genre.id)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#f5b4c4] px-4 py-1.5 text-xs font-semibold text-[#170c14] hover:bg-[#fcc7d4]"
                            >
                              <Check className="h-3.5 w-3.5" /> {t('save')}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white/15"
                            style={{ backgroundColor: genre.accentHex }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">
                              {genre.name}
                            </p>
                            <p className="truncate text-xs text-rose-200/75">
                              {genre.nameKm || '—'} · {genre.songCount ?? 0} {t('songsCount')}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditGenre(genre)}
                            title={t('edit')}
                            className="rounded-lg p-2 text-rose-100/70 transition hover:bg-white/10 hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteGenre(genre)}
                            title={t('deleteLabel')}
                            className="rounded-lg p-2 text-rose-100/70 transition hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
          ) : null}

          {/* Manage Songs Table */}
          {activeSection === 'songs' ? (
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white">
              {t('manageSongs')} ({songs.length})
            </h2>
            <div className="glass-panel overflow-x-auto rounded-3xl">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-rose-100/50">
                  <tr>
                    <th className="px-5 py-4">Title</th>
                    <th className="px-5 py-4">Artist</th>
                    <th className="px-5 py-4">{t('songType')}</th>
                    <th className="px-5 py-4">Source</th>
                    <th className="px-5 py-4">Duration</th>
                    <th className="px-5 py-4">Plays</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {songs.map((song) => (
                    <React.Fragment key={song.id}>
                    <tr className="transition hover:bg-white/[0.03]">
                      <td className="px-5 py-4 font-medium text-white">{song.title}</td>
                      <td className="px-5 py-4 text-rose-100/70">{song.artist.name}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Song type for ${song.title}`}
                          value={song.genre?.id || ''}
                          onChange={(e) => void handleChangeSongGenre(song, e.target.value)}
                          className="rounded-xl border border-white/10 bg-[#110c14] px-2.5 py-1.5 text-xs text-white focus:border-rose-400 focus:outline-none"
                        >
                          <option value="">{t('noType')}</option>
                          {genres.map((g) => (
                            <option key={g.id} value={g.id}>
                              {getGenreLabel(g, locale)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-4">
                        {song.sourceType === 'YOUTUBE' ? (
                          <a
                            href={song.externalUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[11px] font-medium text-red-300 hover:bg-red-500/25"
                          >
                            <span>YouTube · link only</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : song.sourceType === 'TIKTOK' ? (
                          <a
                            href={song.externalUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-fuchsia-500/15 px-2.5 py-0.5 text-[11px] font-medium text-fuchsia-300 hover:bg-fuchsia-500/25"
                          >
                            <span>TikTok · link only</span>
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
                            onClick={() => startEditSong(song)}
                            title="Edit song"
                            className="rounded-lg p-1.5 text-rose-100/60 hover:bg-white/10 hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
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
                    {editingSongId === song.id ? (
                      <tr>
                        <td colSpan={8} className="border-b border-white/[0.08] p-4 sm:p-5">
                          <form onSubmit={(event) => void handleSaveSong(event, song)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            <input required maxLength={140} className="rounded-xl border border-white/10 bg-[#100b14] px-3 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none" value={editSongTitle} onChange={(e) => setEditSongTitle(e.target.value)} placeholder="Song title" aria-label="Song title" />
                            <select required className="rounded-xl border border-white/10 bg-[#100b14] px-3 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none" value={editSongArtistId} onChange={(e) => { setEditSongArtistId(e.target.value); if (albums.find((album) => album.id === editSongAlbumId)?.artist?.id !== e.target.value) setEditSongAlbumId(''); }} aria-label="Artist">
                              {artists.map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
                            </select>
                            <select className="rounded-xl border border-white/10 bg-[#100b14] px-3 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none" value={editSongAlbumId} onChange={(e) => setEditSongAlbumId(e.target.value)} aria-label="Album">
                              <option value="">No album</option>{albums.filter((album) => album.artist?.id === editSongArtistId).map((album) => <option key={album.id} value={album.id}>{album.title}</option>)}
                            </select>
                            <select className="rounded-xl border border-white/10 bg-[#100b14] px-3 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none" value={editSongGenreId} onChange={(e) => setEditSongGenreId(e.target.value)} aria-label="Genre">
                              <option value="">No genre</option>{genres.map((genre) => <option key={genre.id} value={genre.id}>{getGenreLabel(genre, locale)}</option>)}
                            </select>
                            <input type="number" min={1} className="rounded-xl border border-white/10 bg-[#100b14] px-3 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none" value={editSongTrackNumber} onChange={(e) => setEditSongTrackNumber(e.target.value)} placeholder="Track number" aria-label="Track number" />
                            <input type="number" min={1} className="rounded-xl border border-white/10 bg-[#100b14] px-3 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none" value={editSongDuration} onChange={(e) => setEditSongDuration(e.target.value)} placeholder="Duration in seconds" aria-label="Duration in seconds" />
                            <input maxLength={200} className="rounded-xl border border-white/10 bg-[#100b14] px-3 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none" value={editSongLicense} onChange={(e) => setEditSongLicense(e.target.value)} placeholder="License / attribution" aria-label="License" />
                            <input type="url" maxLength={500} className="rounded-xl border border-white/10 bg-[#100b14] px-3 py-2.5 text-sm text-white focus:border-rose-300/50 focus:outline-none" value={editSongExternalUrl} onChange={(e) => { setEditSongExternalUrl(e.target.value); if (e.target.value) setEditSongAudioFile(null); }} placeholder="YouTube / TikTok URL (optional)" aria-label="External media URL" />
                            <label className="space-y-1 text-[11px] text-rose-100/60"><span>{song.sourceType === 'YOUTUBE' || song.sourceType === 'TIKTOK' ? 'Upload licensed audio/video for native and lock-screen playback' : 'Replace audio/video (optional)'}</span><input type="file" accept="audio/*,video/mp4,video/webm,video/quicktime" onChange={(e) => { const file = e.target.files?.[0] || null; setEditSongAudioFile(file); if (file) setEditSongExternalUrl(''); }} className="block w-full text-xs text-rose-100/75 file:mr-2 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:text-white" /></label>
                            <label className="space-y-1 text-[11px] text-rose-100/60"><span>Replace cover art (optional)</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={(e) => setEditSongCoverFile(e.target.files?.[0] || null)} className="block w-full text-xs text-rose-100/75 file:mr-2 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:text-white" /></label>
                            <div className="flex items-end gap-2 xl:col-span-2">
                              <button type="submit" disabled={savingSong} className="inline-flex items-center gap-1.5 rounded-full bg-[#f5b4c4] px-4 py-2.5 text-xs font-semibold text-[#170c14] disabled:opacity-50"><Check className="h-4 w-4" /> {savingSong ? 'Saving…' : 'Save changes'}</button>
                              <button type="button" onClick={() => setEditingSongId(null)} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-4 py-2.5 text-xs text-rose-100/75 hover:bg-white/[0.06]"><X className="h-4 w-4" /> Cancel</button>
                            </div>
                          </form>
                        </td>
                      </tr>
                    ) : null}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          ) : null}

          {activeSection === 'artists' || activeSection === 'albums' || activeSection === 'users' || activeSection === 'playlists' ? (
            <AdminEntityManager
              section={activeSection}
              artists={artists}
              albums={albums}
              songs={songs}
              currentUserId={user?.id || ''}
              onRefresh={() => loadAll(false)}
            />
          ) : null}
        </>
      )}

      {/* Interactive 1:1 Cover Art Cropper before Upload */}
      <ImageCropModal
        file={pendingCoverCrop}
        shape="square"
        outputSize={1024}
        title={t('cropCover')}
        onCancel={() => setPendingCoverCrop(null)}
        onConfirm={(croppedFile) => {
          setPendingCoverCrop(null);
          applyCoverFile(croppedFile);
        }}
      />
    </div>
  );
}
