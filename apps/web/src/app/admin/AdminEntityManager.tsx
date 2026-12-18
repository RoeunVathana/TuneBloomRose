'use client';

import React, { useEffect, useState } from 'react';
import { Check, Mail, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api';
import type { AdminPlaylist, AdminUser, AlbumSummary, ArtistSummary, Song } from '@/lib/types';

type ManagedSection = 'artists' | 'albums' | 'users' | 'playlists';

interface Props {
  section: ManagedSection;
  artists: ArtistSummary[];
  albums: AlbumSummary[];
  songs: Song[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
}

const fieldClass =
  'w-full rounded-xl border border-white/10 bg-[#100b14] px-3.5 py-2.5 text-sm text-white placeholder:text-rose-100/35 focus:border-rose-300/50 focus:outline-none';
const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-full bg-[#f5b4c4] px-4 py-2 text-xs font-semibold text-[#170c14] transition hover:bg-[#fcc7d4] disabled:cursor-not-allowed disabled:opacity-50';
const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-full border border-white/10 px-3.5 py-2 text-xs text-rose-100/80 transition hover:bg-white/[0.06]';

export default function AdminEntityManager({
  section,
  artists,
  albums,
  songs,
  currentUserId,
  onRefresh,
}: Props) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [playlists, setPlaylists] = useState<AdminPlaylist[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [newArtistName, setNewArtistName] = useState('');
  const [newArtistBio, setNewArtistBio] = useState('');
  const [newArtistImage, setNewArtistImage] = useState<File | null>(null);
  const [editingArtistId, setEditingArtistId] = useState<string | null>(null);
  const [editArtistName, setEditArtistName] = useState('');
  const [editArtistBio, setEditArtistBio] = useState('');
  const [editArtistImage, setEditArtistImage] = useState<File | null>(null);

  const [newAlbumTitle, setNewAlbumTitle] = useState('');
  const [newAlbumArtistId, setNewAlbumArtistId] = useState('');
  const [newAlbumYear, setNewAlbumYear] = useState('');
  const [newAlbumCover, setNewAlbumCover] = useState<File | null>(null);
  const [editingAlbumId, setEditingAlbumId] = useState<string | null>(null);
  const [editAlbumTitle, setEditAlbumTitle] = useState('');
  const [editAlbumArtistId, setEditAlbumArtistId] = useState('');
  const [editAlbumYear, setEditAlbumYear] = useState('');
  const [editAlbumCover, setEditAlbumCover] = useState<File | null>(null);

  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserDisplayName, setNewUserDisplayName] = useState('');
  const [newUserBio, setNewUserBio] = useState('');
  const [newUserAvatarUrl, setNewUserAvatarUrl] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<'USER' | 'ADMIN'>('USER');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserName, setEditUserName] = useState('');
  const [editUserDisplayName, setEditUserDisplayName] = useState('');
  const [editUserBio, setEditUserBio] = useState('');
  const [editUserAvatarUrl, setEditUserAvatarUrl] = useState('');
  const [editUserRole, setEditUserRole] = useState<'USER' | 'ADMIN'>('USER');

  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistOwner, setNewPlaylistOwner] = useState('');
  const [newPlaylistDescription, setNewPlaylistDescription] = useState('');
  const [newPlaylistPublic, setNewPlaylistPublic] = useState(false);
  const [newPlaylistSongs, setNewPlaylistSongs] = useState<string[]>([]);
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editPlaylistName, setEditPlaylistName] = useState('');
  const [editPlaylistDescription, setEditPlaylistDescription] = useState('');
  const [editPlaylistPublic, setEditPlaylistPublic] = useState(false);
  const [editPlaylistSongs, setEditPlaylistSongs] = useState<string[]>([]);

  const loadSystemData = async () => {
    setError(null);
    try {
      const [usersResult, playlistsResult] = await Promise.all([
        section === 'users' || section === 'playlists' ? api.getAdminUsers() : Promise.resolve([]),
        section === 'playlists' ? api.getAdminPlaylists() : Promise.resolve([]),
      ]);
      if (section === 'users' || section === 'playlists') setUsers(usersResult);
      if (section === 'playlists') setPlaylists(playlistsResult);
      if (!newPlaylistOwner && usersResult.length > 0) setNewPlaylistOwner(usersResult[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load admin records.');
    }
  };

  useEffect(() => {
    void loadSystemData();
    // The manager reloads when its section is selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  const runSave = async (action: () => Promise<unknown>, message: string) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      await onRefresh();
      await loadSystemData();
      setError(null);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleCreateArtist = async (event: React.FormEvent) => {
    event.preventDefault();
    const formData = new FormData();
    formData.append('name', newArtistName.trim());
    if (newArtistBio.trim()) formData.append('bio', newArtistBio.trim());
    if (newArtistImage) formData.append('image', newArtistImage);
    const done = await runSave(
      () => api.createArtist(formData),
      'Could not create artist.',
    );
    if (done) {
      setNewArtistName('');
      setNewArtistBio('');
      setNewArtistImage(null);
    }
  };

  const startEditArtist = (artist: ArtistSummary) => {
    setEditingArtistId(artist.id);
    setEditArtistName(artist.name);
    setEditArtistBio(artist.bio || '');
    setEditArtistImage(null);
  };

  const saveArtist = async (id: string) => {
    if (!editArtistName.trim()) return;
    const formData = new FormData();
    formData.append('name', editArtistName.trim());
    formData.append('bio', editArtistBio);
    if (editArtistImage) formData.append('image', editArtistImage);
    if (await runSave(() => api.updateArtist(id, formData), 'Could not update artist.')) {
      setEditingArtistId(null);
    }
  };

  const deleteArtist = async (artist: ArtistSummary) => {
    if (!window.confirm(`Delete artist “${artist.name}”? Artists with albums or songs must be cleared first.`)) return;
    await runSave(() => api.deleteArtist(artist.id), 'Could not delete artist.');
  };

  const handleCreateAlbum = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newAlbumArtistId) return;
    const formData = new FormData();
    formData.append('title', newAlbumTitle.trim());
    formData.append('artistId', newAlbumArtistId);
    if (newAlbumYear) formData.append('releaseYear', newAlbumYear);
    if (newAlbumCover) formData.append('cover', newAlbumCover);
    const done = await runSave(
      () => api.createAlbum(formData),
      'Could not create album.',
    );
    if (done) {
      setNewAlbumTitle('');
      setNewAlbumYear('');
      setNewAlbumCover(null);
    }
  };

  const startEditAlbum = (album: AlbumSummary) => {
    setEditingAlbumId(album.id);
    setEditAlbumTitle(album.title);
    setEditAlbumArtistId(album.artist?.id || artists[0]?.id || '');
    setEditAlbumYear(album.releaseYear ? String(album.releaseYear) : '');
    setEditAlbumCover(null);
  };

  const saveAlbum = async (id: string) => {
    if (!editAlbumTitle.trim() || !editAlbumArtistId) return;
    const formData = new FormData();
    formData.append('title', editAlbumTitle.trim());
    formData.append('artistId', editAlbumArtistId);
    if (editAlbumYear) formData.append('releaseYear', editAlbumYear);
    else formData.append('releaseYear', '');
    if (editAlbumCover) formData.append('cover', editAlbumCover);
    if (await runSave(() => api.updateAlbum(id, formData), 'Could not update album.')) {
      setEditingAlbumId(null);
    }
  };

  const deleteAlbum = async (album: AlbumSummary) => {
    if (!window.confirm(`Delete album “${album.title}”? Its songs will remain in the catalog without an album.`)) return;
    await runSave(() => api.deleteAlbum(album.id), 'Could not delete album.');
  };

  const handleCreateUser = async (event: React.FormEvent) => {
    event.preventDefault();
    const done = await runSave(() => api.createAdminUser({
      email: newUserEmail.trim(),
      username: newUserName.trim(),
      displayName: newUserDisplayName.trim(),
      password: newUserPassword,
      bio: newUserBio.trim() || undefined,
      avatarUrl: newUserAvatarUrl.trim() || undefined,
      role: newUserRole,
    }), 'Could not create user.');
    if (done) {
      setNewUserEmail('');
      setNewUserName('');
      setNewUserDisplayName('');
      setNewUserBio('');
      setNewUserAvatarUrl('');
      setNewUserPassword('');
      setNewUserRole('USER');
    }
  };

  const startEditUser = (managedUser: AdminUser) => {
    setEditingUserId(managedUser.id);
    setEditUserEmail(managedUser.email);
    setEditUserName(managedUser.username);
    setEditUserDisplayName(managedUser.displayName);
    setEditUserBio(managedUser.bio || '');
    setEditUserAvatarUrl(managedUser.avatarUrl || '');
    setEditUserRole(managedUser.role);
  };

  const saveUser = async (id: string) => {
    if (await runSave(() => api.updateAdminUser(id, {
      email: editUserEmail.trim(),
      username: editUserName.trim(),
      displayName: editUserDisplayName.trim(),
      bio: editUserBio,
      avatarUrl: editUserAvatarUrl,
      role: editUserRole,
    }), 'Could not update user.')) {
      setEditingUserId(null);
    }
  };

  const deleteUser = async (managedUser: AdminUser) => {
    if (managedUser.id === currentUserId) return;
    if (!window.confirm(`Delete ${managedUser.displayName} (${managedUser.email})? Their playlists and account activity will also be deleted.`)) return;
    await runSave(() => api.deleteAdminUser(managedUser.id), 'Could not delete user.');
  };

  const sendUserPasswordReset = async (managedUser: AdminUser) => {
    setError(null);
    setNotice(null);
    try {
      const result = await api.sendAdminPasswordReset(managedUser.id);
      setNotice(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send password reset code.');
    }
  };

  const handleCreatePlaylist = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newPlaylistOwner) return;
    const done = await runSave(() => api.createAdminPlaylist({
      name: newPlaylistName.trim(),
      userId: newPlaylistOwner,
      description: newPlaylistDescription.trim(),
      isPublic: newPlaylistPublic,
      songIds: newPlaylistSongs,
    }), 'Could not create playlist.');
    if (done) {
      setNewPlaylistName('');
      setNewPlaylistDescription('');
      setNewPlaylistPublic(false);
      setNewPlaylistSongs([]);
    }
  };

  const startEditPlaylist = (playlist: AdminPlaylist) => {
    setEditingPlaylistId(playlist.id);
    setEditPlaylistName(playlist.name);
    setEditPlaylistDescription(playlist.description || '');
    setEditPlaylistPublic(playlist.isPublic);
    setEditPlaylistSongs(playlist.songIds);
  };

  const savePlaylist = async (id: string) => {
    if (!editPlaylistName.trim()) return;
    if (await runSave(() => api.updateAdminPlaylist(id, {
      name: editPlaylistName.trim(),
      description: editPlaylistDescription,
      isPublic: editPlaylistPublic,
      songIds: editPlaylistSongs,
    }), 'Could not update playlist.')) {
      setEditingPlaylistId(null);
    }
  };

  const deletePlaylist = async (playlist: AdminPlaylist) => {
    if (!window.confirm(`Delete playlist “${playlist.name}”?`)) return;
    await runSave(() => api.deleteAdminPlaylist(playlist.id), 'Could not delete playlist.');
  };

  if (section === 'artists') {
    return (
      <section className="glass-panel space-y-5 rounded-3xl p-5 sm:p-7">
        <div>
          <h2 className="text-lg font-semibold text-white">Artists ({artists.length})</h2>
          <p className="mt-1 text-xs text-rose-100/55">Create and edit artist profiles. Delete is blocked while albums or songs are attached.</p>
        </div>
        {error ? <p role="alert" className="rounded-xl bg-rose-950/60 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
        <form onSubmit={handleCreateArtist} className="grid gap-3 md:grid-cols-[1fr_2fr_1fr_auto]">
          <input required maxLength={100} className={fieldClass} value={newArtistName} onChange={(e) => setNewArtistName(e.target.value)} placeholder="Artist name" />
          <input maxLength={1000} className={fieldClass} value={newArtistBio} onChange={(e) => setNewArtistBio(e.target.value)} placeholder="Short artist bio" />
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setNewArtistImage(e.target.files?.[0] || null)} className="w-full self-center text-xs text-rose-100/65 file:mr-2 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:text-white" aria-label="Artist image" />
          <button disabled={saving} className={primaryButtonClass}><Plus className="h-4 w-4" /> Add artist</button>
        </form>
        <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.08]">
          {artists.map((artist) => (
            <div key={artist.id} className="flex flex-wrap items-center gap-3 p-4">
              {editingArtistId === artist.id ? (
                <div className="grid w-full gap-3 md:grid-cols-[auto_1fr_2fr_1fr_auto]">
                  <div className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-rose-500/40 to-pink-500/20 text-sm font-bold text-rose-200 ring-1 ring-rose-300/25">
                    <span>{artist.name.slice(0, 1).toUpperCase()}</span>
                    {artist.imageUrl ? <img src={artist.imageUrl} alt={artist.name} className="absolute inset-0 h-full w-full object-cover" onError={(event) => event.currentTarget.remove()} /> : null}
                  </div>
                  <input className={fieldClass} value={editArtistName} onChange={(e) => setEditArtistName(e.target.value)} aria-label="Artist name" />
                  <input className={fieldClass} value={editArtistBio} onChange={(e) => setEditArtistBio(e.target.value)} aria-label="Artist bio" />
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => setEditArtistImage(e.target.files?.[0] || null)} className="w-full self-center text-xs text-rose-100/65 file:mr-2 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:text-white" aria-label="Replace artist image" />
                  <div className="flex gap-2">
                    <button disabled={saving} onClick={() => void saveArtist(artist.id)} className={primaryButtonClass}><Check className="h-4 w-4" /> Save</button>
                    <button onClick={() => setEditingArtistId(null)} className={secondaryButtonClass}><X className="h-4 w-4" /> Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-rose-500/40 to-pink-500/20 text-sm font-bold text-rose-200 ring-1 ring-rose-300/25">
                    <span>{artist.name.slice(0, 1).toUpperCase()}</span>
                    {artist.imageUrl ? <img src={artist.imageUrl} alt={artist.name} className="absolute inset-0 h-full w-full object-cover" onError={(event) => event.currentTarget.remove()} /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{artist.name}</p>
                    <p className="mt-1 truncate text-xs text-rose-100/55">{artist.bio || 'No bio'} · {artist.albumCount ?? 0} albums · {artist.songCount ?? 0} songs</p>
                  </div>
                  <button aria-label={`Edit ${artist.name}`} onClick={() => startEditArtist(artist)} className={secondaryButtonClass}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                  <button aria-label={`Delete ${artist.name}`} onClick={() => void deleteArtist(artist)} className="rounded-full p-2 text-rose-200/65 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
                </>
              )}
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (section === 'albums') {
    return (
      <section className="glass-panel space-y-5 rounded-3xl p-5 sm:p-7">
        <div>
          <h2 className="text-lg font-semibold text-white">Albums ({albums.length})</h2>
          <p className="mt-1 text-xs text-rose-100/55">Manage album title, artist, and release year. Removing an album keeps its songs.</p>
        </div>
        {error ? <p role="alert" className="rounded-xl bg-rose-950/60 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
        <form onSubmit={handleCreateAlbum} className="grid gap-3 md:grid-cols-[1.3fr_1fr_140px_1fr_auto]">
          <input required maxLength={120} className={fieldClass} value={newAlbumTitle} onChange={(e) => setNewAlbumTitle(e.target.value)} placeholder="Album title" />
          <select required className={fieldClass} value={newAlbumArtistId} onChange={(e) => setNewAlbumArtistId(e.target.value)}>
            <option value="">Select artist</option>{artists.map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
          </select>
          <input type="number" min={1900} max={2100} className={fieldClass} value={newAlbumYear} onChange={(e) => setNewAlbumYear(e.target.value)} placeholder="Release year" />
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={(e) => setNewAlbumCover(e.target.files?.[0] || null)} className="w-full self-center text-xs text-rose-100/65 file:mr-2 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:text-white" aria-label="Album cover" />
          <button disabled={saving || artists.length === 0} className={primaryButtonClass}><Plus className="h-4 w-4" /> Add album</button>
        </form>
        <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.08]">
          {albums.map((album) => (
            <div key={album.id} className="flex flex-wrap items-center gap-3 p-4">
              {editingAlbumId === album.id ? (
                <div className="grid w-full gap-3 sm:grid-cols-[1.3fr_1fr_130px_1fr_auto]">
                  <input className={fieldClass} value={editAlbumTitle} onChange={(e) => setEditAlbumTitle(e.target.value)} aria-label="Album title" />
                  <select className={fieldClass} value={editAlbumArtistId} onChange={(e) => setEditAlbumArtistId(e.target.value)}>{artists.map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}</select>
                  <input type="number" min={1900} max={2100} className={fieldClass} value={editAlbumYear} onChange={(e) => setEditAlbumYear(e.target.value)} aria-label="Release year" placeholder="Release year" />
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" onChange={(e) => setEditAlbumCover(e.target.files?.[0] || null)} className="w-full self-center text-xs text-rose-100/65 file:mr-2 file:rounded-full file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:text-white" aria-label="Replace album cover" />
                  <div className="flex gap-2"><button disabled={saving} onClick={() => void saveAlbum(album.id)} className={primaryButtonClass}><Check className="h-4 w-4" /> Save</button><button onClick={() => setEditingAlbumId(null)} className={secondaryButtonClass}><X className="h-4 w-4" /> Cancel</button></div>
                </div>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{album.title}</p>
                    <p className="mt-1 truncate text-xs text-rose-100/55">{album.artist?.name || 'Unknown artist'} · {album.releaseYear || 'Year not set'} · {album.songCount ?? 0} songs</p>
                  </div>
                  <button aria-label={`Edit ${album.title}`} onClick={() => startEditAlbum(album)} className={secondaryButtonClass}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                  <button aria-label={`Delete ${album.title}`} onClick={() => void deleteAlbum(album)} className="rounded-full p-2 text-rose-200/65 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
                </>
              )}
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (section === 'users') {
    return (
      <section className="glass-panel space-y-5 rounded-3xl p-5 sm:p-7">
        <div>
          <h2 className="text-lg font-semibold text-white">User accounts ({users.length})</h2>
          <p className="mt-1 text-xs text-rose-100/55">Admins can create accounts, update profile details and roles, or remove accounts. You cannot remove your own admin access.</p>
        </div>
        {error ? <p role="alert" className="rounded-xl bg-rose-950/60 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
        {notice ? <p role="status" className="rounded-xl bg-emerald-950/35 px-3 py-2 text-sm text-emerald-200">{notice}</p> : null}
        <form onSubmit={handleCreateUser} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <input type="email" required maxLength={254} className={fieldClass} value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} placeholder="Email address" />
          <input required maxLength={40} className={fieldClass} value={newUserName} onChange={(e) => setNewUserName(e.target.value)} placeholder="Username" />
          <input required maxLength={100} className={fieldClass} value={newUserDisplayName} onChange={(e) => setNewUserDisplayName(e.target.value)} placeholder="Display name" />
          <input type="password" required minLength={8} maxLength={100} className={fieldClass} value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} placeholder="Temporary password (8+ characters)" />
          <input maxLength={500} className={fieldClass} value={newUserBio} onChange={(e) => setNewUserBio(e.target.value)} placeholder="Profile bio" />
          <input type="url" maxLength={500} className={fieldClass} value={newUserAvatarUrl} onChange={(e) => setNewUserAvatarUrl(e.target.value)} placeholder="Avatar image URL (optional)" />
          <select className={fieldClass} value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as 'USER' | 'ADMIN')}><option value="USER">User</option><option value="ADMIN">Administrator</option></select>
          <button disabled={saving} className={primaryButtonClass}><Plus className="h-4 w-4" /> Create account</button>
        </form>
        <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-rose-100/45"><tr><th className="px-4 py-3">Account</th><th className="px-4 py-3">Usage</th><th className="px-4 py-3">Role</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-white/[0.06]">{users.map((managedUser) => (
              <tr key={managedUser.id}>
                {editingUserId === managedUser.id ? (
                  <td colSpan={4} className="p-3"><div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
                    <input className={fieldClass} value={editUserDisplayName} onChange={(e) => setEditUserDisplayName(e.target.value)} aria-label="Display name" />
                    <input type="email" className={fieldClass} value={editUserEmail} onChange={(e) => setEditUserEmail(e.target.value)} aria-label="Email" />
                    <input className={fieldClass} value={editUserName} onChange={(e) => setEditUserName(e.target.value)} aria-label="Username" />
                    <input className={fieldClass} value={editUserBio} onChange={(e) => setEditUserBio(e.target.value)} aria-label="Profile bio" placeholder="Profile bio" />
                    <input type="url" className={fieldClass} value={editUserAvatarUrl} onChange={(e) => setEditUserAvatarUrl(e.target.value)} aria-label="Avatar URL" placeholder="Avatar image URL" />
                    <select className={fieldClass} disabled={managedUser.id === currentUserId} value={editUserRole} onChange={(e) => setEditUserRole(e.target.value as 'USER' | 'ADMIN')}><option value="USER">User</option><option value="ADMIN">Administrator</option></select>
                    <div className="flex gap-2"><button disabled={saving} onClick={() => void saveUser(managedUser.id)} className={primaryButtonClass}><Check className="h-4 w-4" /> Save</button><button onClick={() => setEditingUserId(null)} className={secondaryButtonClass}><X className="h-4 w-4" /></button></div>
                  </div></td>
                ) : <>
                  <td className="px-4 py-3"><p className="font-medium text-white">{managedUser.displayName}{managedUser.id === currentUserId ? ' (you)' : ''}</p><p className="text-xs text-rose-100/50">{managedUser.email} · @{managedUser.username}</p></td>
                  <td className="px-4 py-3 text-xs text-rose-100/60">{managedUser._count.playlists} playlists · {managedUser._count.favorites} likes · {managedUser._count.uploadedSongs} uploads</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-rose-400/10 px-2.5 py-1 text-[10px] font-medium text-rose-100/80">{managedUser.role}</span></td>
                  <td className="px-4 py-3 text-right"><div className="inline-flex gap-1"><button aria-label={`Send password reset OTP to ${managedUser.email}`} title="Send password reset OTP" onClick={() => void sendUserPasswordReset(managedUser)} className="rounded-lg p-2 text-rose-100/65 hover:bg-white/10"><Mail className="h-4 w-4" /></button><button aria-label={`Edit ${managedUser.email}`} onClick={() => startEditUser(managedUser)} className="rounded-lg p-2 text-rose-100/65 hover:bg-white/10"><Pencil className="h-4 w-4" /></button><button aria-label={`Delete ${managedUser.email}`} disabled={managedUser.id === currentUserId} onClick={() => void deleteUser(managedUser)} className="rounded-lg p-2 text-rose-100/65 hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button></div></td>
                </>}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    );
  }

  return (
    <section className="glass-panel space-y-5 rounded-3xl p-5 sm:p-7">
      <div>
        <h2 className="text-lg font-semibold text-white">Playlists ({playlists.length})</h2>
        <p className="mt-1 text-xs text-rose-100/55">Create playlists, edit their contents and visibility, and delete playlists owned by any account.</p>
      </div>
      {error ? <p role="alert" className="rounded-xl bg-rose-950/60 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
      <form onSubmit={handleCreatePlaylist} className="grid gap-3 lg:grid-cols-2">
        <input required maxLength={100} className={fieldClass} value={newPlaylistName} onChange={(e) => setNewPlaylistName(e.target.value)} placeholder="Playlist name" />
        <select required className={fieldClass} value={newPlaylistOwner} onChange={(e) => setNewPlaylistOwner(e.target.value)}><option value="">Choose owner</option>{users.map((managedUser) => <option key={managedUser.id} value={managedUser.id}>{managedUser.displayName} · {managedUser.email}</option>)}</select>
        <textarea maxLength={500} className={fieldClass} value={newPlaylistDescription} onChange={(e) => setNewPlaylistDescription(e.target.value)} placeholder="Description" />
        <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-xs text-rose-100/70"><input type="checkbox" checked={newPlaylistPublic} onChange={(e) => setNewPlaylistPublic(e.target.checked)} /> Public playlist</label><button disabled={saving || users.length === 0} className={primaryButtonClass}><Plus className="h-4 w-4" /> Create playlist</button></div>
        <label className="space-y-1 text-xs text-rose-100/65 lg:col-span-2"><span>Playlist songs (Ctrl/Cmd-click for multiple)</span><select multiple className={`${fieldClass} min-h-32`} value={newPlaylistSongs} onChange={(e) => setNewPlaylistSongs(Array.from(e.target.selectedOptions, (option) => option.value))}>{songs.map((song) => <option key={song.id} value={song.id}>{song.title} — {song.artist.name}</option>)}</select></label>
      </form>
      <div className="space-y-3">
        {playlists.map((playlist) => (
          <div key={playlist.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
            {editingPlaylistId === playlist.id ? (
              <div className="grid gap-3 lg:grid-cols-2">
                <input className={fieldClass} value={editPlaylistName} onChange={(e) => setEditPlaylistName(e.target.value)} aria-label="Playlist name" />
                <textarea className={fieldClass} value={editPlaylistDescription} onChange={(e) => setEditPlaylistDescription(e.target.value)} aria-label="Playlist description" />
                <label className="flex items-center gap-2 text-xs text-rose-100/70"><input type="checkbox" checked={editPlaylistPublic} onChange={(e) => setEditPlaylistPublic(e.target.checked)} /> Public playlist</label>
                <div className="flex gap-2"><button disabled={saving} onClick={() => void savePlaylist(playlist.id)} className={primaryButtonClass}><Check className="h-4 w-4" /> Save playlist</button><button onClick={() => setEditingPlaylistId(null)} className={secondaryButtonClass}><X className="h-4 w-4" /> Cancel</button></div>
                <label className="space-y-1 text-xs text-rose-100/65 lg:col-span-2"><span>Playlist songs</span><select multiple className={`${fieldClass} min-h-32`} value={editPlaylistSongs} onChange={(e) => setEditPlaylistSongs(Array.from(e.target.selectedOptions, (option) => option.value))}>{songs.map((song) => <option key={song.id} value={song.id}>{song.title} — {song.artist.name}</option>)}</select></label>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{playlist.name}</p><p className="mt-1 truncate text-xs text-rose-100/55">{playlist.user.displayName} · {playlist.user.email} · {playlist._count.songs} songs · {playlist.isPublic ? 'Public' : 'Private'}</p></div>
                <button onClick={() => startEditPlaylist(playlist)} className={secondaryButtonClass}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                <button aria-label={`Delete ${playlist.name}`} onClick={() => void deletePlaylist(playlist)} className="rounded-full p-2 text-rose-200/65 hover:bg-rose-500/15 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
