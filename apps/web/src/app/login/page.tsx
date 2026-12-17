'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Flower2 } from 'lucide-react';
import { ErrorBanner } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="glass-panel rounded-[30px] p-7 sm:p-9">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-3.5 flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-300/30 to-pink-500/20 ring-1 ring-rose-300/35">
            <Flower2 className="h-6 w-6 text-rose-300" />
          </div>
          <h1 className="font-editorial text-3xl font-medium text-white">Welcome back</h1>
          <p className="mt-1.5 text-xs text-rose-100/60">Sign in to TuneBloomRose</p>
        </div>

        {error ? (
          <div className="mb-5">
            <ErrorBanner message={error} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="login-email" className="mb-2 block text-xs font-medium text-rose-100/80">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white focus:border-rose-300/55 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-2 block text-xs font-medium text-rose-100/80">
              Password
            </label>
            <input
              id="login-password"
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
            className="w-full rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] py-3 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/20 transition hover:brightness-105 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-rose-100/60">
          New to TuneBloomRose?{' '}
          <Link href="/register" className="font-semibold text-rose-300 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
