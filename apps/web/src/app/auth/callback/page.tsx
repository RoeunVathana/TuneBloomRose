'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { ErrorBanner } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { setStoredToken } from '@/lib/api';

export default function AuthCallbackPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '';
    const params = new URLSearchParams(hash);
    const token = params.get('token');

    if (!token) {
      setError('Missing authentication token from Google sign-in.');
      return;
    }

    setStoredToken(token);
    window.history.replaceState(null, '', '/auth/callback');

    refreshUser()
      .then(() => {
        router.replace('/');
      })
      .catch(() => {
        setError('Could not complete Google sign-in. Please try again.');
      });
  }, [refreshUser, router]);

  return (
    <div className="mx-auto max-w-md py-16">
      <div className="glass-panel flex flex-col items-center rounded-[30px] p-8 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-300/20 to-pink-500/12 p-2 ring-1 ring-rose-300/35">
          <BrandLogo className="h-full w-full" />
        </div>

        {error ? (
          <div className="w-full space-y-4">
            <ErrorBanner message={error} />
            <Link
              href="/login"
              className="inline-block rounded-full bg-[#f6b8c7] px-6 py-2.5 text-sm font-semibold text-[#170c14]"
            >
              Back to Sign in
            </Link>
          </div>
        ) : (
          <>
            <Loader2 className="mb-3 h-6 w-6 animate-spin text-rose-300" />
            <h1 className="font-editorial text-2xl font-medium text-white">
              Signing you in with Google…
            </h1>
            <p className="mt-1.5 text-xs text-rose-100/60">
              Preparing your TuneBloomRose library
            </p>
          </>
        )}
      </div>
    </div>
  );
}
