"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { Brand } from "@/components/brand";
import { CloseIcon, MenuIcon } from "@/components/icons";
import ThemeToggle from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth";

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const links = [
    { href: "/archive", label: "Archive" },
    { href: "/record", label: "Record" },
    { href: "/review", label: "Review" },
    { href: "/ai", label: "Ask PearlEcho" },
    ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  }

  function close() {
    setOpen(false);
  }

  const displayName = user ? (user.display_name ?? user.email) : "";
  const initial = displayName.trim().charAt(0).toUpperCase() || "?";

  return (
    <header className="glass-header">
      <nav className="container-page flex h-16 items-center justify-between gap-4">
        <Brand />

        {/* Desktop navigation */}
        <div className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive(l.href)
                  ? "bg-brand-soft text-brand-dark"
                  : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />

          {/* Desktop account actions */}
          <div className="hidden items-center gap-2 lg:flex">
            {user ? (
              <>
                <span className="mx-1 h-6 w-px bg-line" aria-hidden="true" />
                <Link
                  href="/account"
                  className="flex max-w-[11rem] items-center gap-2 rounded-xl border border-line bg-surface py-1.5 pl-1.5 pr-3 text-sm font-medium text-foreground transition hover:border-brand/40 hover:bg-surface-muted"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand-dark">
                    {initial}
                  </span>
                  <span className="truncate">{displayName}</span>
                </Link>
                <button type="button" onClick={() => void logout()} className="btn btn-ghost btn-sm">
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="btn btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link href="/register" className="btn btn-primary btn-sm">
                  Join PearlEcho
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="icon-btn lg:hidden"
          >
            {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div id="mobile-menu" className="border-t border-line bg-surface lg:hidden">
          <div className="container-page space-y-1 py-4">
            <Link
              href="/"
              onClick={close}
              className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                pathname === "/"
                  ? "bg-brand-soft text-brand-dark"
                  : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              Home
            </Link>
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={close}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive(l.href)
                    ? "bg-brand-soft text-brand-dark"
                    : "text-muted hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                {l.label}
              </Link>
            ))}

            <div className="mt-3 flex items-center gap-2 border-t border-line pt-4">
              {user ? (
                <>
                  <Link
                    href="/account"
                    onClick={close}
                    className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-surface-muted px-3 py-2.5 text-sm font-semibold text-foreground"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-xs font-bold text-brand-dark">
                      {initial}
                    </span>
                    <span className="truncate">{displayName}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      void logout();
                    }}
                    className="btn btn-secondary"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={close} className="btn btn-secondary flex-1">
                    Sign in
                  </Link>
                  <Link href="/register" onClick={close} className="btn btn-primary flex-1">
                    Join PearlEcho
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
