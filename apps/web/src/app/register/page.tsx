'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandLogo } from '@/components/BrandLogo';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { ErrorBanner } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register({ email, username, displayName, password });
      router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="glass-panel rounded-[30px] p-7 sm:p-9">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-3.5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-300/20 to-pink-500/12 p-2 ring-1 ring-rose-300/35">
            <BrandLogo className="h-full w-full" />
          </div>
          <h1 className="font-editorial text-3xl font-medium text-white">Create your account</h1>
          <p className="mt-1.5 text-xs text-rose-100/60">Listen. Discover. Bloom.</p>
        </div>

        {error ? (
          <div className="mb-5">
            <ErrorBanner message={error} />
          </div>
        ) : null}

        <GoogleSignInButton label="Sign up with Google" />

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-rose-100/40">or</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-display" className="mb-2 block text-xs font-medium text-rose-100/80">
              Display Name
            </label>
            <input
              id="reg-display"
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Aria Petal"
              className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white focus:border-rose-300/55 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-username" className="mb-2 block text-xs font-medium text-rose-100/80">
              Username
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              pattern="^[a-zA-Z0-9_]+$"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="aria_petal"
              className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white focus:border-rose-300/55 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-2 block text-xs font-medium text-rose-100/80">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white focus:border-rose-300/55 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-2 block text-xs font-medium text-rose-100/80">
              Password (min 8 chars)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white focus:border-rose-300/55 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] py-3 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/20 transition hover:brightness-105 disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-rose-100/60">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-rose-300 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
