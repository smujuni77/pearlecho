"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { BookOpenIcon, FilterIcon, SearchIcon } from "@/components/icons";
import ObjectCard from "@/components/object-card";
import { api } from "@/lib/api";
import type { PaginatedObjects, Language, Community } from "@/lib/types";

const TYPE_FILTERS = [
  { value: "", label: "All types" },
  { value: "story", label: "Stories" },
  { value: "song", label: "Songs" },
  { value: "riddle", label: "Riddles" },
  { value: "proverb", label: "Proverbs" },
  { value: "poem", label: "Poems" },
  { value: "oral_history", label: "Oral history" },
];

export default function ArchivePage() {
  const [objects, setObjects] = useState<PaginatedObjects | null>(null);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [type, setType] = useState("");
  const [language, setLanguage] = useState("");
  const [community, setCommunity] = useState("");
  const [q, setQ] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api.languages().then(setLanguages).catch(() => {});
    api.communities().then(setCommunities).catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .listObjects({
        object_type: type || undefined,
        language: language || undefined,
        community: community || undefined,
        limit: 50,
      })
      .then((res) => {
        if (alive) setObjects(res);
      })
      .catch(() => {
        if (alive) {
          setObjects(null);
          setError("Unable to reach the PearlEcho API. Make sure the backend is running.");
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [type, language, community, refreshKey]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.search(term);
      setObjects({
        items: res.results,
        total: res.total,
        limit: 50,
        offset: 0,
      });
      setActiveQuery(term);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function updateFilter(setter: (value: string) => void, value: string) {
    setLoading(true);
    setError(null);
    setActiveQuery("");
    setter(value);
  }

  function clearFilters() {
    setLoading(true);
    setError(null);
    setType("");
    setLanguage("");
    setCommunity("");
    setQ("");
    setActiveQuery("");
    setRefreshKey((k) => k + 1);
  }

  const hasFilters = Boolean(type || language || community || q || activeQuery);

  return (
    <div>
      <section className="hero-surface border-b border-line">
        <div className="container-page py-10 sm:py-12">
          <p className="eyebrow">Explore the archive</p>
          <h1 className="page-title mt-2">The Archive</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">
            Uganda&apos;s cultural memory — oral heritage from communities across the country,
            with provenance and permissions recorded for every object.
          </p>
        </div>
      </section>

      <div className="container-page py-8">
        <form onSubmit={handleSearch} className="card p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-soft" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search stories, songs, riddles, proverbs..."
                aria-label="Search the archive"
                className="input pl-10"
              />
            </div>
            <button type="submit" disabled={loading || !q.trim()} className="btn btn-primary">
              <SearchIcon className="h-4 w-4" />
              {loading && activeQuery ? "Searching..." : "Search"}
            </button>
          </div>

          <div className="mt-4 border-t border-line pt-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                <FilterIcon className="h-4 w-4" />
                Refine results
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-semibold text-accent underline-offset-4 hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="field-label">Type</span>
                <select
                  value={type}
                  onChange={(e) => updateFilter(setType, e.target.value)}
                  className="select"
                >
                  {TYPE_FILTERS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="field-label">Language</span>
                <select
                  value={language}
                  onChange={(e) => updateFilter(setLanguage, e.target.value)}
                  className="select"
                >
                  <option value="">All languages</option>
                  {languages
                    .filter((l) => l.iso_639_3 !== "eng" && l.iso_639_3 !== "swa")
                    .map((l) => (
                      <option key={l.id} value={l.iso_639_3}>
                        {l.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block">
                <span className="field-label">Community</span>
                <select
                  value={community}
                  onChange={(e) => updateFilter(setCommunity, e.target.value)}
                  className="select"
                >
                  <option value="">All communities</option>
                  {communities.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </form>

        <div className="mb-5 mt-8 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted" aria-live="polite">
            {loading
              ? "Loading cultural objects..."
              : `${objects?.total ?? 0} cultural object${objects?.total === 1 ? "" : "s"}`}
            {!loading && activeQuery && (
              <>
                {" "}
                matching <span className="font-semibold text-foreground">&ldquo;{activeQuery}&rdquo;</span>
              </>
            )}
          </p>
        </div>

        {error ? (
          <div className="alert-error flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="btn btn-secondary btn-sm">
                Clear filters
              </button>
            )}
          </div>
        ) : loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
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
        ) : objects && objects.items.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {objects.items.map((obj) => (
              <ObjectCard key={obj.id} obj={obj} />
            ))}
          </div>
        ) : (
          <div className="card-muted flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-dark">
              <BookOpenIcon className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-serif text-xl font-bold text-brand-dark">
              No objects match these filters yet
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-muted">
              Try a different search, clear the filters, or contribute something new to the
              archive.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {hasFilters && (
                <button type="button" onClick={clearFilters} className="btn btn-secondary">
                  Clear filters
                </button>
              )}
              <Link href="/record" className="btn btn-primary">
                Record a story
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
