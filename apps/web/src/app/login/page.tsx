'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BrandLogo } from '@/components/BrandLogo';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { ErrorBanner } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    'Google Sign-In is temporarily unavailable because the server OAuth credentials are not configured yet. Please use email sign-in for now.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_auth_failed: 'Could not verify your Google account. Please try again.',
};

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();
  const { t } = usePreferences();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const oauthErr = searchParams.get('error');
    if (oauthErr) {
      setError(OAUTH_ERROR_MESSAGES[oauthErr] || 'Sign-in failed. Please try again.');
    }
  }, [searchParams]);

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
          <div className="mb-3.5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-300/20 to-pink-500/12 p-2 ring-1 ring-rose-300/35">
            <BrandLogo className="h-full w-full" />
          </div>
          <h1 className="font-editorial text-3xl font-medium text-white">{t('welcomeBack')}</h1>
          <p className="mt-1.5 text-xs text-rose-100/60">{t('signInSubtitle')}</p>
        </div>

        {error ? (
          <div className="mb-5">
            <ErrorBanner message={error} />
          </div>
        ) : null}

        <GoogleSignInButton label={t('continueGoogle')} />

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] uppercase tracking-wider text-rose-100/40">{t('or')}</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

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
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-medium text-rose-100/80">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs text-rose-300 hover:underline">
                Forgot password?
              </Link>
            </div>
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
          New to BloomRose?{' '}
          <Link href="/register" className="font-semibold text-rose-300 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md py-10" />}>
      <LoginFormInner />
    </Suspense>
  );
}
