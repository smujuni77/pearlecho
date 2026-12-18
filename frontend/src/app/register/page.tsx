"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  GlobeIcon,
  MapPinIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/components/icons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Community, Language, Place } from "@/lib/types";

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
        active
          ? "border-brand bg-brand text-brand-contrast shadow-sm"
          : "border-line-strong bg-surface text-muted hover:border-brand/50 hover:text-foreground"
      }`}
    >
      {active && <CheckIcon className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [languageIds, setLanguageIds] = useState<string[]>([]);
  const [placeIds, setPlaceIds] = useState<string[]>([]);
  const [communityIds, setCommunityIds] = useState<string[]>([]);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([api.languages(), api.places(), api.communities()])
      .then(([langs, plcs, comms]) => {
        if (!alive) return;
        setLanguages(langs);
        setPlaces(plcs);
        setCommunities(comms);
      })
      .catch(() => {
        if (alive) setError("Could not load the cultural background options. Refresh to try again.");
      });
    return () => {
      alive = false;
    };
  }, []);

  function toggle(list: string[], set: (v: string[]) => void, id: string) {
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register({
        email,
        password,
        display_name: displayName || undefined,
        language_ids: languageIds,
        place_ids: placeIds,
        community_ids: communityIds,
      });
      router.push("/account");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hero-surface border-b border-line">
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[0.85fr_1.15fr] lg:items-start lg:gap-14 lg:py-16">
        <aside className="lg:sticky lg:top-24">
          <p className="eyebrow">Become a member</p>
          <h1 className="mt-3 font-serif text-4xl font-bold leading-tight text-brand-dark">
            Help keep Uganda&apos;s stories alive.
          </h1>
          <p className="mt-4 max-w-md leading-relaxed text-muted">
            Membership keeps the archive accountable to the communities behind it. Tell us a
            little about your cultural background so contributions are recorded in context.
          </p>

          <div className="card-muted mt-8 space-y-4 p-5">
            {[
              {
                icon: GlobeIcon,
                title: "Your languages",
                text: "Select the languages you can record and verify in.",
              },
              {
                icon: MapPinIcon,
                title: "Your places",
                text: "Connect stories to the places they come from.",
              },
              {
                icon: UsersIcon,
                title: "Your communities",
                text: "Keep heritage tied to the people who hold it.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-brand-dark">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">{title}</p>
                  <p className="text-xs leading-relaxed text-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
            <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            You can record and submit material right away, and request a reviewer role later.
          </p>
        </aside>

        <section className="card p-6 sm:p-8">
          <form onSubmit={onSubmit} className="space-y-7">
            <fieldset>
              <legend className="section-label">1 · Account details</legend>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="display_name" className="field-label">
                    Name <span className="font-normal text-muted-soft">(optional)</span>
                  </label>
                  <input
                    id="display_name"
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="input"
                    placeholder="How you'd like to be known"
                  />
                </div>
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
                <div className="sm:col-span-2">
                  <label htmlFor="password" className="field-label">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input pr-11"
                      placeholder="At least 8 characters"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-surface-muted hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOffIcon className="h-4 w-4" />
                      ) : (
                        <EyeIcon className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="field-hint">Use at least 8 characters. Longer is better.</p>
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend className="section-label">2 · Your cultural background</legend>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                These choices shape what you can record: you will only be able to use the
                languages, places and communities you select here.
              </p>

              <div className="mt-5 space-y-5">
                <div>
                  <p className="field-label">
                    Languages{" "}
                    <span className="font-normal text-muted-soft">
                      (required — {languageIds.length} selected)
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {languages.map((l) => (
                      <Chip
                        key={l.id}
                        active={languageIds.includes(l.id)}
                        onClick={() => toggle(languageIds, setLanguageIds, l.id)}
                      >
                        {l.name}
                      </Chip>
                    ))}
                  </div>
                  {languageIds.length === 0 && (
                    <p className="field-hint">Select at least one language to continue.</p>
                  )}
                </div>

                <div>
                  <p className="field-label">
                    Places{" "}
                    <span className="font-normal text-muted-soft">
                      ({placeIds.length} selected)
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {places.map((p) => (
                      <Chip
                        key={p.id}
                        active={placeIds.includes(p.id)}
                        onClick={() => toggle(placeIds, setPlaceIds, p.id)}
                      >
                        {p.name}
                      </Chip>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="field-label">
                    Communities{" "}
                    <span className="font-normal text-muted-soft">
                      ({communityIds.length} selected)
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {communities.map((c) => (
                      <Chip
                        key={c.id}
                        active={communityIds.includes(c.id)}
                        onClick={() => toggle(communityIds, setCommunityIds, c.id)}
                      >
                        {c.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="alert-error">
                {error}
              </p>
            )}

            <div className="border-t border-line pt-5">
              <button
                type="submit"
                disabled={busy || languageIds.length === 0}
                className="btn btn-primary btn-lg w-full"
              >
                {busy ? "Creating account..." : "Create account"}
              </button>
              <p className="mt-3 text-center text-xs leading-relaxed text-muted">
                By joining you agree to our{" "}
                <Link href="/terms" className="link">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="link">
                  Privacy Policy
                </Link>
                .
              </p>
            </div>
          </form>

          <div className="mt-6 border-t border-line pt-5 text-center text-sm text-muted">
            Already a member?{" "}
            <Link href="/login" className="link">
              Sign in
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
