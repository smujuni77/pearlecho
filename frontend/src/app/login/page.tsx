"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  BookOpenIcon,
  EyeIcon,
  EyeOffIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "@/components/icons";
import { useAuth } from "@/lib/auth";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      router.push("/account");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hero-surface border-b border-line">
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_440px] lg:items-center lg:gap-16 lg:py-20">
        <section className="hidden lg:block">
          <p className="eyebrow">Welcome back</p>
          <h1 className="mt-3 max-w-lg font-serif text-4xl font-bold leading-tight text-brand-dark xl:text-5xl">
            Return to the stories you help keep alive.
          </h1>
          <p className="mt-4 max-w-md leading-relaxed text-muted">
            Sign in to manage your recordings, follow their journey through review, and decide
            how your community&apos;s heritage may be shared.
          </p>
          <div className="mt-8 space-y-3">
            {[
              { icon: BookOpenIcon, text: "Manage your Cultural Objects and consents" },
              { icon: ShieldCheckIcon, text: "Your session stays protected in a secure cookie" },
              { icon: SparklesIcon, text: "Review AI drafts and keep the record accurate" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-muted">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-brand-dark shadow-card">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </section>

        <section className="card p-6 sm:p-8">
          <div className="text-center lg:text-left">
            <h2 className="font-serif text-2xl font-bold text-brand-dark">Sign in</h2>
            <p className="mt-1.5 text-sm text-muted">Use the email and password for your account.</p>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="field-label">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="field-label">
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pr-11"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-surface-muted hover:text-foreground"
                >
                  {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="alert-error">
                {error}
              </p>
            )}

            <button type="submit" disabled={busy} className="btn btn-primary btn-lg w-full">
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="mt-6 border-t border-line pt-5 text-center text-sm text-muted">
            New to PearlEcho?{" "}
            <Link href="/register" className="link">
              Join the archive
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
