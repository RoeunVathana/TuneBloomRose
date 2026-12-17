'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';
import { ErrorBanner } from '@/components/StateViews';
import { api } from '@/lib/api';

type Step = 'request' | 'verify' | 'done';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [emailReady, setEmailReady] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getAuthProviders()
      .then((providers) => {
        if (active) setEmailReady(providers.passwordResetEmail);
      })
      .catch(() => {
        if (active) setEmailReady(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const requestCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await api.requestPasswordReset(email.trim());
      setMessage(result.message);
      setStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send a reset code.');
    } finally {
      setLoading(false);
    }
  };

  const finishReset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await api.resetPassword({ email: email.trim(), code, newPassword: password });
      setMessage(result.message);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your password.');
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
          <h1 className="font-editorial text-3xl font-medium text-white">Reset your password</h1>
          <p className="mt-2 text-sm text-rose-100/60">
            We’ll email you a one-time code that expires after 10 minutes.
          </p>
        </div>

        {error ? (
          <div className="mb-5">
            <ErrorBanner message={error} />
          </div>
        ) : null}

        {message ? (
          <div className="mb-5 rounded-2xl border border-rose-200/15 bg-rose-200/[0.06] px-4 py-3 text-sm text-rose-100/80">
            {message}
          </div>
        ) : null}

        {emailReady === false ? (
          <div className="mb-5 rounded-2xl border border-amber-200/20 bg-amber-200/[0.06] px-4 py-3 text-sm text-amber-100/80">
            Email delivery is not configured yet. Please contact the BloomRose administrator.
          </div>
        ) : null}

        {step === 'request' ? (
          <form onSubmit={requestCode} className="space-y-5">
            <div>
              <label htmlFor="reset-email" className="mb-2 block text-xs font-medium text-rose-100/80">
                Account email
              </label>
              <input
                id="reset-email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white focus:border-rose-300/55 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || emailReady !== true}
              className="w-full rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] py-3 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/20 transition hover:brightness-105 disabled:opacity-50"
            >
              {loading ? 'Sending code…' : 'Send reset code'}
            </button>
          </form>
        ) : null}

        {step === 'verify' ? (
          <form onSubmit={finishReset} className="space-y-5">
            <div>
              <label htmlFor="reset-code" className="mb-2 block text-xs font-medium text-rose-100/80">
                Six-digit email code
              </label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm tracking-[0.3em] text-white focus:border-rose-300/55 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reset-new-password" className="mb-2 block text-xs font-medium text-rose-100/80">
                New password
              </label>
              <input
                id="reset-new-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white focus:border-rose-300/55 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reset-confirm-password" className="mb-2 block text-xs font-medium text-rose-100/80">
                Confirm new password
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white focus:border-rose-300/55 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || emailReady !== true}
              className="w-full rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] py-3 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/20 transition hover:brightness-105 disabled:opacity-50"
            >
              {loading ? 'Updating password…' : 'Update password'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('request');
                setCode('');
                setMessage(null);
                setError(null);
              }}
              className="w-full text-xs text-rose-100/60 hover:text-rose-200"
            >
              Use a different email
            </button>
          </form>
        ) : null}

        {step === 'done' ? (
          <Link
            href="/login"
            className="block w-full rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] py-3 text-center text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/20 transition hover:brightness-105"
          >
            Back to sign in
          </Link>
        ) : null}

        <p className="mt-6 text-center text-xs text-rose-100/60">
          Remembered your password?{' '}
          <Link href="/login" className="font-semibold text-rose-300 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
