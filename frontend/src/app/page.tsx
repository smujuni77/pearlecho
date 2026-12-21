"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  CircleCheckIcon,
  MicIcon,
  ShieldCheckIcon,
  SparklesIcon,
  WaveformIcon,
} from "@/components/icons";
import ObjectCard from "@/components/object-card";
import { api } from "@/lib/api";
import type { PaginatedObjects } from "@/lib/types";

const WAVE_BARS = [28, 52, 36, 76, 48, 92, 64, 40, 84, 56, 32, 68, 44, 24, 60, 38, 72, 30];

export default function HomePage() {
  const [archive, setArchive] = useState<PaginatedObjects | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .listObjects({ limit: 6, status: "published" })
      .then((res) => {
        if (alive) setArchive(res);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="hero-surface relative overflow-hidden border-b border-line">
        <div className="container-page grid items-center gap-14 py-16 sm:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:py-24">
          <div>
            <p className="eyebrow">A living archive of Ugandan oral culture</p>
            <h1 className="mt-4 max-w-2xl font-serif text-4xl font-bold leading-[1.08] tracking-tight text-brand-dark sm:text-5xl lg:text-6xl">
              What did your{" "}
              <span className="text-brand">grandmother</span> tell you?
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Preserve the stories, songs, riddles and proverbs of Uganda — the original
              recordings, never altered — so the next generation can still hear them.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/record" className="btn btn-primary btn-lg">
                <MicIcon className="h-5 w-5" />
                Tell us a story
              </Link>
              <Link href="/archive" className="btn btn-secondary btn-lg">
                <BookOpenIcon className="h-5 w-5" />
                Explore the archive
              </Link>
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted">
              {[
                "Originals kept immutable",
                "Community consent recorded",
                "Human-reviewed transcripts",
              ].map((item) => (
                <li key={item} className="inline-flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-success-soft text-success">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Decorative archive preview */}
          <div className="relative mx-auto hidden w-full max-w-md lg:block" aria-hidden="true">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-brand/10 blur-3xl" />
            <div className="card relative p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="badge-brand">
                  <WaveformIcon className="h-3.5 w-3.5" />
                  Cultural Object
                </span>
                <span className="font-mono text-[11px] text-muted-soft">
                  MZ-UG-LGD-STORY-00000001
                </span>
              </div>

              <div className="mt-6 flex h-20 items-center gap-1.5 rounded-xl bg-surface-muted px-4">
                {WAVE_BARS.map((height, index) => (
                  <span
                    key={index}
                    className="flex-1 rounded-full bg-brand/70"
                    style={{ height: `${height}%`, opacity: 0.55 + (index % 4) * 0.1 }}
                  />
                ))}
              </div>
              <p className="mt-3 text-center text-xs text-muted-soft">
                Original recording · preserved exactly as told
              </p>

              <div className="mt-6 space-y-3">
                {[
                  { icon: BookOpenIcon, label: "Transcript in the original language" },
                  { icon: SparklesIcon, label: "Translation and verified derivatives" },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="flex items-center gap-3 text-sm text-muted">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand-dark">
                      <Icon className="h-4 w-4" />
                    </span>
                    {label}
                  </div>
                ))}
              </div>

              <p className="mt-6 border-t border-line pt-4 font-serif text-lg italic leading-snug text-brand-dark">
                &ldquo;So the stories don&apos;t disappear.&rdquo;
              </p>
            </div>

            <div className="card absolute left-0 top-full mt-4 flex items-center gap-3 px-4 py-3 shadow-lift">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-success-soft text-success">
                <ShieldCheckIcon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-foreground">Original never altered</p>
                <p className="text-[11px] text-muted">SHA-256 verified</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recently preserved */}
      <section className="container-page py-14 sm:py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">From the archive</p>
            <h2 className="section-title mt-2">Recently preserved</h2>
            <p className="mt-1.5 text-sm text-muted">
              Published cultural material, shared with community permission.
            </p>
          </div>
          <Link href="/archive" className="link inline-flex items-center gap-1.5 text-sm">
            Browse the archive
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>

        {failed ? (
          <div className="alert-warning flex flex-wrap items-center justify-between gap-3">
            <span>The archive could not be loaded right now. Make sure the API is running.</span>
            <Link href="/archive" className="link">
              Try the archive page
            </Link>
          </div>
        ) : archive ? (
          archive.items.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {archive.items.map((obj) => (
                <ObjectCard key={obj.id} obj={obj} />
              ))}
            </div>
          ) : (
            <div className="card-muted flex flex-col items-center px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-dark">
                <BookOpenIcon className="h-6 w-6" />
              </span>
              <h3 className="mt-4 font-serif text-xl font-bold text-brand-dark">
                The archive is still growing
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-muted">
                Nothing has been published yet. Be among the first to share a story from your
                community.
              </p>
              <Link href="/record" className="btn btn-primary mt-5">
                Record the first story
              </Link>
            </div>
          )
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card space-y-4 p-5">
                <div className="flex justify-between">
                  <div className="skeleton h-6 w-20 rounded-full" />
                  <div className="skeleton h-6 w-16 rounded-full" />
                </div>
                <div className="skeleton h-12 w-full" />
                <div className="skeleton h-4 w-full" />
                <div className="skeleton h-4 w-2/3" />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="border-y border-line bg-surface">
        <div className="container-page py-14 sm:py-16">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">How PearlEcho works</p>
            <h2 className="section-title mt-2">A simple path from memory to archive</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Every object carries its provenance, consent and review history from the very first
              recording.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                step: "01",
                icon: MicIcon,
                title: "Record or upload",
                text: "Speak naturally in your language or upload an existing audio or video file. The original is kept exactly as submitted.",
              },
              {
                step: "02",
                icon: CircleCheckIcon,
                title: "Review by people",
                text: "AI can draft a transcript, but a human reviewer verifies it against the recording before anything is published.",
              },
              {
                step: "03",
                icon: BookOpenIcon,
                title: "Share with consent",
                text: "You decide who can listen, study or adapt the material. Permissions and consent stay attached to the object.",
              },
            ].map(({ step, icon: Icon, title, text }) => (
              <div key={step} className="card p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-dark">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-soft">{step}</span>
                </div>
                <h3 className="mt-5 font-serif text-xl font-bold text-brand-dark">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mission CTA */}
      <section className="container-page py-14 sm:py-16">
        <div className="card relative overflow-hidden p-8 sm:p-12">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand/10 blur-3xl"
          />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <p className="eyebrow">Why it matters</p>
              <h2 className="mt-3 font-serif text-3xl font-bold leading-tight text-brand-dark sm:text-4xl">
                Oral heritage is living heritage.
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
                PearlEcho is built so that stories, songs and proverbs are not only saved, but
                saved <em className="text-foreground">honestly</em> — with the community&apos;s
                consent, the original recording untouched, and the people who told it credited.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/register" className="btn btn-primary">
                  Join the archive
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <Link href="/review" className="btn btn-secondary">
                  Become a reviewer
                </Link>
              </div>
            </div>
            <div className="card-muted space-y-4 p-6">
              <p className="font-serif text-xl italic leading-relaxed text-brand-dark">
                &ldquo;No generation should be the last generation to remember a story.&rdquo;
              </p>
              <div className="flex items-center gap-2 border-t border-line pt-4 text-xs text-muted">
                <ShieldCheckIcon className="h-4 w-4 text-success" />
                Permission-aware archive · community-owned material
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
