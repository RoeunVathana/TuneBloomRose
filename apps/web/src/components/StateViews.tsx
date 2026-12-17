import React from 'react';
import { AlertCircle, Disc3 } from 'lucide-react';

export function LoadingGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-24 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#140f17] p-4"
        >
          <div className="flex items-center gap-4">
            <div className="skeleton-shimmer h-14 w-14 rounded-xl" />
            <div className="flex-1 space-y-2.5">
              <div className="skeleton-shimmer h-4 w-2/3 rounded-md" />
              <div className="skeleton-shimmer h-3 w-1/2 rounded-md" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="glass-panel flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-rose-400/25 to-pink-500/10 text-rose-300 ring-1 ring-rose-300/25">
        <Disc3 className="h-7 w-7" />
      </div>
      <h3 className="font-editorial text-xl font-medium text-white">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-rose-100/55 sm:text-sm">
        {description}
      </p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/35 bg-rose-950/45 px-4 py-3 text-sm text-rose-100 backdrop-blur-xl"
    >
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
        <span>{message}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full bg-rose-400/20 px-3.5 py-1.5 text-xs font-medium text-rose-100 transition hover:bg-rose-400/30"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}
