'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { clearAuthSession, getStoredToken, getStoredUser } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/dashboard/subjects', label: 'Subjects' },
  { href: '/dashboard/questions', label: 'MCQ Questions' },
  { href: '/dashboard/subjective-questions', label: 'Subjective Questions' },
];

const emptySubscribe = () => () => {};

function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isClient = useIsClient();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const token = isClient ? getStoredToken() : null;
  const user = isClient ? getStoredUser() : null;
  const authorized = Boolean(isClient && token && user && user.role === 'ADMIN');

  useEffect(() => {
    if (!isClient) return;
    if (!authorized) {
      clearAuthSession();
      router.replace('/login');
    }
  }, [isClient, authorized, router]);

  function handleLogout() {
    clearAuthSession();
    router.replace('/login');
  }

  if (!authorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-sm text-text-secondary">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-border-subtle border-t-forest" />
          Checking session...
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-forest text-white">
      <div className="flex items-center gap-3 border-b border-white/10 px-6 py-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-terracotta text-sm font-bold text-white">
          BQ
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">
            BCA Quiz
          </p>
          <p className="truncate text-xs text-white/65">Admin Dashboard</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-forest-light text-white'
                  : 'text-white/75 hover:bg-forest-light/60 hover:text-white'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isActive ? 'bg-terracotta' : 'bg-white/30'
                }`}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 rounded-lg bg-forest-light/60 px-3 py-2.5">
          <p className="truncate text-sm font-medium text-white">
            {user?.fullName || 'Admin'}
          </p>
          <p className="truncate text-xs text-white/70">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full rounded-lg border border-white/20 px-3 py-2 text-sm font-medium text-white/90 transition hover:bg-white/10 hover:text-white"
        >
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-20 flex items-center justify-between bg-forest px-4 py-3 text-white lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-terracotta text-xs font-bold">
            BQ
          </div>
          <span className="text-sm font-semibold">BCA Quiz Admin</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium hover:bg-white/10"
        >
          {mobileMenuOpen ? 'Close' : 'Menu'}
        </button>
      </header>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-64 shadow-xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="flex-1 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main content */}
      <div className="lg:pl-64">
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
