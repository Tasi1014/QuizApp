'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getStoredToken, setAuthSession } from '@/lib/api';
import type { LoginResponse } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (getStoredToken()) {
      router.replace('/dashboard/subjects');
    }
  }, [router]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const data = await api.post<LoginResponse>(
        '/auth/login',
        { email: email.trim(), password },
        { skipAuthRedirect: true },
      );

      if (!data?.user || data.user.role !== 'ADMIN') {
        setError('Admin access required');
        return;
      }

      setAuthSession(data.access_token, data.user);
      router.replace('/dashboard/subjects');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-8 shadow-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-forest text-white">
            <span className="text-lg font-bold tracking-tight">BQ</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-forest">
            BCA Quiz Admin
          </h1>
          <p className="mt-1.5 text-sm text-text-secondary">
            Sign in with an administrator account to manage subjects and MCQs.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-wrong/30 bg-wrong-soft px-4 py-3 text-sm font-medium text-wrong"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@bcaquiz.com"
              className="w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-text-primary"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-light disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Signing in...
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-text-secondary">
          TU BCA Quiz Platform &middot; Admin Console
        </p>
      </div>
    </main>
  );
}
