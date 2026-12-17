'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Camera,
  Check,
  Crop,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Lock,
  Music2,
  Pause,
  Pencil,
  Play,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { CoverMedia } from '@/components/CoverMedia';
import { ImageCropModal, isCroppableImage } from '@/components/ImageCropModal';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { usePlayer } from '@/context/PlayerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import { getGenreLabel } from '@/lib/i18n';
import type { Genre, Song, UserProfileDetail } from '@/lib/types';
import { cn, formatDuration } from '@/lib/utils';

const MAX_MEDIA_BYTES = 100 * 1024 * 1024;
const MAX_AVATAR_BYTES = 10 * 1024 * 1024;

export default function ProfilePage() {
  const { user, loading: authLoading, refreshUser } = useAuth();
  const { currentSong, isPlaying, playSong } = usePlayer();
  const { locale, t } = usePreferences();

  const [tab, setTab] = useState<'songs' | 'profile'>('songs');
  const [profile, setProfile] = useState<UserProfileDetail | null>(null);
  const [mySongs, setMySongs] = useState<Song[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Profile edit state
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Upload own song state
  const [sourceMode, setSourceMode] = useState<'UPLOAD' | 'LINK'>('UPLOAD');
  const [songTitle, setSongTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [genreId, setGenreId] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [isPublicSong, setIsPublicSong] = useState(true);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [pendingAvatarCrop, setPendingAvatarCrop] = useState<File | null>(null);
  const [pendingCoverCrop, setPendingCoverCrop] = useState<File | null>(null);
  const [rawCoverSource, setRawCoverSource] = useState<File | null>(null);
  const [uploadingSong, setUploadingSong] = useState(false);

  // Inline edit song state
  const [editingSongId, setEditingSongId] = useState<string | null>(null);
  const [editSongTitle, setEditSongTitle] = useState('');
  const [editSongGenreId, setEditSongGenreId] = useState('');
  const [savingSong, setSavingSong] = useState(false);

  const detectedPlatform = /youtu\.be|youtube\.com/i.test(externalUrl)
    ? 'YouTube'
    : /tiktok\.com/i.test(externalUrl)
      ? 'TikTok'
      : null;

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, songsRes, genresRes] = await Promise.all([
        api.getProfile(),
        api.getMySongs(),
        api.getGenres(),
      ]);
      setProfile(profileRes);
      setDisplayName(profileRes.displayName);
      setUsername(profileRes.username);
      setBio(profileRes.bio || '');
      if (!artistName) {
        setArtistName(profileRes.displayName);
      }
      setMySongs(songsRes);
      setGenres(genresRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (user) {
      void loadAll();
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const uploadAvatarFile = async (file: File) => {
    setUploadingAvatar(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const updated = await api.uploadAvatar(fd);
      setProfile(updated);
      await refreshUser();
      setSuccessMsg('Profile photo updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarFileChange = (file: File | null) => {
    if (!file) return;
    if (file.size > MAX_AVATAR_BYTES) {
      setError('Profile photo must be under 10 MB.');
      return;
    }
    setError(null);
    if (isCroppableImage(file)) {
      setPendingAvatarCrop(file);
    } else {
      void uploadAvatarFile(file);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await api.updateProfile({
        displayName: displayName.trim(),
        username: username.trim(),
        bio: bio.trim(),
      });
      setProfile(updated);
      await refreshUser();
      setSuccessMsg(t('profileSaved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) return;
    setSavingPassword(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await api.updateProfile({
        ...(profile?.hasPassword ? { currentPassword } : {}),
        newPassword,
      });
      setProfile(updated);
      setCurrentPassword('');
      setNewPassword('');
      setSuccessMsg('Password updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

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
    if (file.size > MAX_MEDIA_BYTES) {
      setError('Cover media must be under 100 MB.');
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

  const handleUploadMySong = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!songTitle.trim()) return;
    if (sourceMode === 'UPLOAD' && !audioFile) return;
    if (sourceMode === 'LINK' && !externalUrl.trim()) return;

    setUploadingSong(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const fd = new FormData();
      fd.append('title', songTitle.trim());
      if (artistName.trim()) fd.append('artistName', artistName.trim());
      if (genreId) fd.append('genreId', genreId);
      fd.append('isPublished', String(isPublicSong));
      if (sourceMode === 'LINK') {
        fd.append('externalUrl', externalUrl.trim());
      } else if (audioFile) {
        fd.append('audio', audioFile);
      }
      if (coverFile) fd.append('cover', coverFile);

      const created = await api.uploadMySong(fd);
      setMySongs((prev) => [created, ...prev]);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                uploadedSongsCount: prev.stats.uploadedSongsCount + 1,
              },
            }
          : prev,
      );
      setSongTitle('');
      setExternalUrl('');
      setAudioFile(null);
      handleCoverChange(null);
      setSuccessMsg(`Added "${created.title}" to your songs.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload song.');
    } finally {
      setUploadingSong(false);
    }
  };

  const startEditSong = (song: Song) => {
    setEditingSongId(song.id);
    setEditSongTitle(song.title);
    setEditSongGenreId(song.genre?.id || '');
  };

  const handleSaveSong = async (songId: string) => {
    if (!editSongTitle.trim()) return;
    setSavingSong(true);
    setError(null);
    try {
      const updated = await api.updateMySong(songId, {
        title: editSongTitle.trim(),
        genreId: editSongGenreId || null,
      });
      setMySongs((prev) => prev.map((s) => (s.id === songId ? updated : s)));
      setEditingSongId(null);
      setSuccessMsg(`Updated "${updated.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update song.');
    } finally {
      setSavingSong(false);
    }
  };

  const handleToggleSongVisibility = async (song: Song) => {
    setError(null);
    try {
      const updated = await api.updateMySong(song.id, { isPublished: !song.isPublished });
      setMySongs((prev) => prev.map((s) => (s.id === song.id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update visibility.');
    }
  };

  const handleDeleteMySong = async (song: Song) => {
    setError(null);
    try {
      await api.deleteMySong(song.id);
      setMySongs((prev) => prev.filter((s) => s.id !== song.id));
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                uploadedSongsCount: Math.max(0, prev.stats.uploadedSongsCount - 1),
              },
            }
          : prev,
      );
      setSuccessMsg(`Deleted "${song.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete song.');
    }
  };

  if (!authLoading && !user) {
    return (
      <EmptyState
        title="Sign in to manage your profile & songs"
        description="Customize your BloomRose profile and upload your own tracks."
        action={
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-6 py-2.5 text-sm font-semibold text-[#170c14]"
          >
            <UserIcon className="h-4 w-4" />
            <span>{t('signIn')}</span>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-7">
      {error ? <ErrorBanner message={error} onRetry={() => void loadAll()} /> : null}
      {successMsg ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
          {successMsg}
        </div>
      ) : null}

      {loading || !profile ? (
        <LoadingGrid count={3} />
      ) : (
        <>
          {/* Profile Hero Card */}
          <section className="glass-panel rounded-[30px] p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-5">
                <div className="relative">
                  <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-rose-300 to-pink-500 text-2xl font-bold text-[#170c14] shadow-[0_0_28px_rgba(244,114,182,0.3)] ring-2 ring-rose-300/45 sm:h-24 sm:w-24">
                    {profile.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.avatarUrl}
                        alt={profile.displayName}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      profile.displayName.slice(0, 1).toUpperCase()
                    )}
                  </div>

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => {
                      handleAvatarFileChange(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    title={t('changePhoto')}
                    aria-label={t('changePhoto')}
                    className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#f5b4c4] text-[#170c14] shadow-lg ring-2 ring-[#110c14] transition hover:scale-105 disabled:opacity-60"
                  >
                    {uploadingAvatar ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-editorial truncate text-2xl font-semibold text-white sm:text-3xl">
                      {profile.displayName}
                    </h1>
                    <span className="rounded-full bg-rose-400/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-rose-200">
                      {profile.role}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-rose-200/70">@{profile.username}</p>
                  {profile.bio ? (
                    <p className="mt-2 max-w-xl text-xs leading-relaxed text-rose-100/75">
                      {profile.bio}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Tab Switcher */}
              <div className="inline-flex self-start rounded-full border border-white/10 bg-[#110c14] p-1 sm:self-center">
                <button
                  type="button"
                  onClick={() => setTab('songs')}
                  className={cn(
                    'rounded-full px-4 py-2 text-xs font-semibold transition',
                    tab === 'songs'
                      ? 'bg-[#f5b4c4] text-[#170c14]'
                      : 'text-rose-100/70 hover:text-white',
                  )}
                >
                  {t('mySongs')} ({mySongs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className={cn(
                    'rounded-full px-4 py-2 text-xs font-semibold transition',
                    tab === 'profile'
                      ? 'bg-[#f5b4c4] text-[#170c14]'
                      : 'text-rose-100/70 hover:text-white',
                  )}
                >
                  {t('editProfile')}
                </button>
              </div>
            </div>

            {/* Stats Row */}
            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-5 sm:grid-cols-4">
              {[
                { label: t('mySongs'), value: profile.stats.uploadedSongsCount },
                { label: t('totalPlaysLabel'), value: profile.stats.totalPlays },
                { label: t('navFavorites'), value: profile.stats.favoritesCount },
                { label: t('navPlaylists'), value: profile.stats.playlistsCount },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3"
                >
                  <p className="text-[11px] font-medium uppercase tracking-wider text-rose-100/55">
                    {s.label}
                  </p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-white">{s.value}</p>
                </div>
              ))}
            </div>
          </section>

          {tab === 'songs' ? (
            <div className="space-y-7">
              {/* Upload Own Song Card */}
              <section className="glass-panel rounded-3xl p-6 sm:p-8">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                  <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                    {sourceMode === 'LINK' ? (
                      <Link2 className="h-4.5 w-4.5 text-rose-400" />
                    ) : (
                      <Upload className="h-4.5 w-4.5 text-rose-400" />
                    )}
                    <span>
                      {sourceMode === 'LINK' ? t('addMyLinkSong') : t('uploadMySong')}
                    </span>
                  </h2>

                  <div className="inline-flex rounded-full border border-white/10 bg-[#110c14] p-1">
                    <button
                      type="button"
                      onClick={() => setSourceMode('UPLOAD')}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 text-xs font-medium transition',
                        sourceMode === 'UPLOAD'
                          ? 'bg-[#f5b4c4] text-[#170c14]'
                          : 'text-rose-100/65 hover:text-white',
                      )}
                    >
                      {t('uploadMp3Mp4')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceMode('LINK')}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 text-xs font-medium transition',
                        sourceMode === 'LINK'
                          ? 'bg-[#f5b4c4] text-[#170c14]'
                          : 'text-rose-100/65 hover:text-white',
                      )}
                    >
                      {t('youtubeTiktokLink')}
                    </button>
                  </div>
                </div>

                <form onSubmit={handleUploadMySong} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-rose-100/75">Song Title</label>
                    <input
                      type="text"
                      required
                      value={songTitle}
                      onChange={(e) => setSongTitle(e.target.value)}
                      placeholder="Midnight Rose"
                      className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-rose-100/75">
                      {t('artistNameOptional')}
                    </label>
                    <input
                      type="text"
                      value={artistName}
                      onChange={(e) => setArtistName(e.target.value)}
                      placeholder={profile.displayName}
                      className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-rose-100/75">{t('songType')}</label>
                    <select
                      value={genreId}
                      onChange={(e) => setGenreId(e.target.value)}
                      className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                    >
                      <option value="">{t('noType')}</option>
                      {genres.map((g) => (
                        <option key={g.id} value={g.id}>
                          {getGenreLabel(g, locale)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-rose-100/75">Visibility</label>
                    <select
                      value={isPublicSong ? 'public' : 'private'}
                      onChange={(e) => setIsPublicSong(e.target.value === 'public')}
                      className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                    >
                      <option value="public">{t('publicSong')}</option>
                      <option value="private">{t('privateSong')}</option>
                    </select>
                  </div>

                  {sourceMode === 'LINK' ? (
                    <div className="sm:col-span-2">
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-xs text-rose-100/75">YouTube or TikTok URL</label>
                        {detectedPlatform ? (
                          <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-medium text-rose-200">
                            {detectedPlatform} link detected
                          </span>
                        ) : null}
                      </div>
                      <input
                        type="url"
                        required
                        value={externalUrl}
                        onChange={(e) => setExternalUrl(e.target.value)}
                        placeholder="https://www.youtube.com/watch?v=... or https://www.tiktok.com/@artist/video/..."
                        className="w-full rounded-xl border border-rose-500/25 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-xs text-rose-100/75">
                        Audio / MP4 File (under 100 MB)
                      </label>
                      <input
                        type="file"
                        required
                        accept="audio/*,video/mp4,video/webm,video/quicktime,.mp3,.wav,.flac,.ogg,.m4a,.mp4,.webm,.mov"
                        onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                        className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-xs text-rose-100 file:mr-3 file:rounded-full file:border-0 file:bg-rose-400/20 file:px-3 file:py-1 file:text-xs file:text-rose-200"
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs text-rose-100/75">
                      Cover Image, GIF, or Video (optional, under 100 MB)
                    </label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                      onChange={(e) => {
                        handleCoverChange(e.target.files?.[0] || null);
                        e.target.value = '';
                      }}
                      className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-xs text-rose-100 file:mr-3 file:rounded-full file:border-0 file:bg-rose-400/20 file:px-3 file:py-1 file:text-xs file:text-rose-200"
                    />
                    {coverPreviewUrl && coverFile ? (
                      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg">
                            <CoverMedia
                              src={coverPreviewUrl}
                              mediaType={coverFile.type.startsWith('video/') ? 'video' : 'image'}
                              alt="Cover preview"
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <p className="truncate text-xs text-rose-100/80">{coverFile.name}</p>
                        </div>
                        {rawCoverSource ? (
                          <button
                            type="button"
                            onClick={() => setPendingCoverCrop(rawCoverSource)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-400/20 px-3 py-1 text-[11px] font-medium text-rose-200 transition hover:bg-rose-400/30"
                          >
                            <Crop className="h-3 w-3" />
                            <span>{t('recropLabel')}</span>
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={uploadingSong}
                      className="inline-flex items-center gap-2 rounded-full bg-[#f5b4c4] px-6 py-2.5 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/20 transition hover:bg-[#fcc7d4] disabled:opacity-50"
                    >
                      {uploadingSong ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : sourceMode === 'LINK' ? (
                        <Link2 className="h-4 w-4" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>
                        {uploadingSong
                          ? 'Uploading...'
                          : sourceMode === 'LINK'
                            ? t('addMyLinkSong')
                            : t('uploadMySong')}
                      </span>
                    </button>
                  </div>
                </form>
              </section>

              {/* My Uploaded Songs List */}
              <section className="space-y-4">
                <h2 className="text-lg font-semibold text-white">
                  {t('mySongs')} ({mySongs.length})
                </h2>

                {mySongs.length === 0 ? (
                  <EmptyState
                    title={t('noUploadedSongs')}
                    description={t('noUploadedSongsSub')}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                    {mySongs.map((song) => {
                      const isThisPlaying = currentSong?.id === song.id && isPlaying;
                      const isEditing = editingSongId === song.id;

                      return (
                        <motion.div
                          key={song.id}
                          layout
                          className="glass-panel rounded-2xl p-4 transition hover:border-rose-300/30"
                        >
                          {isEditing ? (
                            <div className="space-y-3">
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <input
                                  type="text"
                                  value={editSongTitle}
                                  onChange={(e) => setEditSongTitle(e.target.value)}
                                  className="w-full rounded-xl border border-rose-400/40 bg-[#110c14] px-3 py-2 text-sm text-white focus:outline-none"
                                />
                                <select
                                  value={editSongGenreId}
                                  onChange={(e) => setEditSongGenreId(e.target.value)}
                                  className="w-full rounded-xl border border-rose-400/40 bg-[#110c14] px-3 py-2 text-sm text-white focus:outline-none"
                                >
                                  <option value="">{t('noType')}</option>
                                  {genres.map((g) => (
                                    <option key={g.id} value={g.id}>
                                      {getGenreLabel(g, locale)}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingSongId(null)}
                                  className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-rose-100"
                                >
                                  <X className="h-3.5 w-3.5" /> {t('cancel')}
                                </button>
                                <button
                                  type="button"
                                  disabled={savingSong}
                                  onClick={() => void handleSaveSong(song.id)}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#f5b4c4] px-4 py-1.5 text-xs font-semibold text-[#170c14]"
                                >
                                  <Check className="h-3.5 w-3.5" /> {t('save')}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                                <button
                                  type="button"
                                  onClick={() => void playSong(song, mySongs)}
                                  aria-label={isThisPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
                                  className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#1b1420] ring-1 ring-white/10"
                                >
                                  {song.coverUrl ? (
                                    <CoverMedia
                                      src={song.coverUrl}
                                      mediaType={song.coverMediaType}
                                      alt={song.title}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <Music2 className="h-5 w-5 text-rose-300" />
                                  )}
                                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition group-hover:opacity-100">
                                    {isThisPlaying ? (
                                      <Pause className="h-4 w-4 fill-white text-white" />
                                    ) : (
                                      <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                                    )}
                                  </span>
                                </button>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="truncate text-sm font-semibold text-white">
                                      {song.title}
                                    </p>
                                    {song.genre ? (
                                      <span className="rounded-full bg-rose-400/15 px-2 py-0.5 text-[10px] font-medium text-rose-200">
                                        {getGenreLabel(song.genre, locale)}
                                      </span>
                                    ) : null}
                                    {song.sourceType === 'YOUTUBE' ? (
                                      <a
                                        href={song.externalUrl || '#'}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-300"
                                      >
                                        YouTube <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    ) : song.sourceType === 'TIKTOK' ? (
                                      <a
                                        href={song.externalUrl || '#'}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 rounded-full bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-medium text-fuchsia-300"
                                      >
                                        TikTok <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    ) : song.mediaType === 'video' ? (
                                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-200">
                                        MP4
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="mt-0.5 text-xs text-rose-100/55">
                                    {song.artist.name} · {formatDuration(song.durationSeconds)} ·{' '}
                                    {song.playCount} plays
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    'rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                                    song.isPublished
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-amber-500/15 text-amber-300',
                                  )}
                                >
                                  {song.isPublished ? t('publicSong') : t('privateSong')}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => startEditSong(song)}
                                  title={t('edit')}
                                  className="rounded-lg p-2 text-rose-100/70 transition hover:bg-white/10 hover:text-white"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleSongVisibility(song)}
                                  title={song.isPublished ? t('privateSong') : t('publicSong')}
                                  className="rounded-lg p-2 text-rose-100/70 transition hover:bg-white/10 hover:text-white"
                                >
                                  {song.isPublished ? (
                                    <EyeOff className="h-4 w-4" />
                                  ) : (
                                    <Eye className="h-4 w-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteMySong(song)}
                                  title={t('deleteLabel')}
                                  className="rounded-lg p-2 text-rose-100/70 transition hover:bg-rose-500/15 hover:text-rose-400"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          ) : (
            /* Edit Profile & Password Tab */
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form
                onSubmit={handleSaveProfile}
                className="glass-panel space-y-4 rounded-3xl p-6 sm:p-8"
              >
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <UserIcon className="h-4.5 w-4.5 text-rose-400" />
                  <span>{t('editProfile')}</span>
                </h2>

                <div>
                  <label className="mb-1 block text-xs text-rose-100/75">{t('displayName')}</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-rose-100/75">{t('username')}</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    pattern="^[a-zA-Z0-9_]+$"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-rose-100/75">{t('bioLabel')}</label>
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder={t('bioPlaceholder')}
                    className="w-full rounded-xl border border-white/10 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 rounded-full bg-[#f5b4c4] px-6 py-2.5 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/20 transition hover:bg-[#fcc7d4] disabled:opacity-50"
                >
                  {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  <span>{t('save')}</span>
                </button>
              </form>

              <form
                onSubmit={handleSavePassword}
                className="glass-panel space-y-4 rounded-3xl p-6 sm:p-8"
              >
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Lock className="h-4.5 w-4.5 text-rose-400" />
                  <span>{t('changePassword')}</span>
                </h2>

                <div>
                  <label className="mb-1 block text-xs text-rose-100/75">{t('email')}</label>
                  <input
                    type="email"
                    disabled
                    value={profile.email}
                    className="w-full rounded-xl border border-white/10 bg-[#110c14] px-3.5 py-2.5 text-sm text-rose-100/55 opacity-75"
                  />
                </div>

                {profile.hasPassword ? (
                  <div>
                    <label className="mb-1 block text-xs text-rose-100/75">
                      {t('currentPassword')}
                    </label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-white/10 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                    />
                  </div>
                ) : null}

                <div>
                  <label className="mb-1 block text-xs text-rose-100/75">{t('newPassword')}</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-white/10 bg-[#110c14] px-3.5 py-2.5 text-sm text-white focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center gap-2 rounded-full bg-rose-400/20 px-6 py-2.5 text-sm font-semibold text-rose-100 transition hover:bg-rose-400/30 disabled:opacity-50"
                >
                  {savingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                  <span>{t('changePassword')}</span>
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* Interactive Image Cropper Modals (Avatar 1:1 Circle & Cover 1:1 Square) */}
      <ImageCropModal
        file={pendingAvatarCrop}
        shape="circle"
        outputSize={512}
        title={t('cropAvatar')}
        onCancel={() => setPendingAvatarCrop(null)}
        onConfirm={(croppedFile) => {
          setPendingAvatarCrop(null);
          void uploadAvatarFile(croppedFile);
        }}
      />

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
