"use client";

import { useState } from "react";
import Link from "next/link";

import {
  BookOpenIcon,
  CheckIcon,
  CircleCheckIcon,
  LockIcon,
  SearchIcon,
  SparklesIcon,
  WaveformIcon,
} from "@/components/icons";
import { api } from "@/lib/api";
import { typeLabel } from "@/lib/labels";
import type { CulturalObject, SearchResponse } from "@/lib/types";

export default function AiPage() {
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [selected, setSelected] = useState<CulturalObject | null>(null);

  const [derivativeType, setDerivativeType] = useState("adaptation");
  const [derivativeTitle, setDerivativeTitle] = useState("");
  const [derivativeContent, setDerivativeContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function doSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setSearching(true);
    setMessage(null);
    try {
      const res = await api.search(q.trim());
      setResults(res);
      setSelected((prev) => (prev && res.results.some((r) => r.id === prev.id) ? prev : null));
    } catch (err) {
      setMessage({
        ok: false,
        text: err instanceof Error ? err.message : "Search failed. Please try again.",
      });
    } finally {
      setSearching(false);
    }
  }

  const permission = selected?.permissions[0];
  const aiAllowed = !!permission?.ai_analysis && !!permission?.derivative_work;

  async function generateDerivative(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      const d = await api.createDerivative(selected.id, {
        derivative_type: derivativeType,
        title: derivativeTitle || undefined,
        content: derivativeContent || undefined,
        model_name: "pearlecho-adaptation-alpha",
      });
      setMessage({
        ok: true,
        text: `Derivative created (${d.derivative_type}). A human must review it before it can be shared.`,
      });
    } catch (err) {
      setMessage({
        ok: false,
        text: err instanceof Error ? err.message : "Generation blocked",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <section className="hero-surface border-b border-line">
        <div className="container-page py-9 sm:py-11">
          <p className="eyebrow">Permission-aware AI</p>
          <h1 className="page-title mt-2">Ask PearlEcho</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">
            PearlEcho never touches a story without consent: it can only adapt a Cultural Object
            when the community has granted <span className="font-semibold text-foreground">AI analysis</span>{" "}
            and <span className="font-semibold text-foreground">derivative work</span>. Everything
            AI produces is tagged, reviewable, and never replaces the original.
          </p>
        </div>
      </section>

      <div className="container-page py-8">
        <form onSubmit={doSearch} className="card flex flex-col gap-2 p-4 sm:flex-row sm:p-5">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-soft" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find a story to work with — e.g. 'the hare' or 'lullaby'"
              aria-label="Search for a Cultural Object"
              className="input pl-10"
            />
          </div>
          <button type="submit" disabled={searching || !q.trim()} className="btn btn-primary">
            <SearchIcon className="h-4 w-4" />
            {searching ? "Searching..." : "Search archive"}
          </button>
        </form>

        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={`${message.ok ? "alert-success" : "alert-error"} mt-5 flex items-start gap-2`}
          >
            {message.ok ? (
              <CircleCheckIcon className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <LockIcon className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </p>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="card h-fit p-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="section-label">Results</h2>
              <span className="badge-neutral">{results?.total ?? 0}</span>
            </div>

            {searching ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-20 w-full" />
                ))}
              </div>
            ) : !results ? (
              <div className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center">
                <SearchIcon className="mx-auto h-7 w-7 text-muted-soft" />
                <p className="mt-3 text-sm font-medium text-foreground">Search the archive</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Find a story, song or proverb to see whether its community permits AI use.
                </p>
              </div>
            ) : results.results.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center">
                <p className="text-sm font-medium text-foreground">No results found</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Try a different keyword, or browse the archive first.
                </p>
                <Link href="/archive" className="link mt-3 inline-block text-xs">
                  Browse the archive
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {results.results.map((obj) => {
                  const p = obj.permissions[0];
                  const can = !!p?.ai_analysis && !!p?.derivative_work;
                  return (
                    <button
                      key={obj.id}
                      onClick={() => {
                        setSelected(obj);
                        setMessage(null);
                        setDerivativeContent("");
                        setDerivativeTitle("");
                      }}
                      className={`w-full rounded-xl border p-3 text-left text-sm transition ${
                        selected?.id === obj.id
                          ? "border-brand bg-brand-soft"
                          : "border-line bg-surface hover:border-brand/40 hover:bg-surface-muted"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-foreground">{obj.title ?? "Untitled"}</p>
                        <span className={can ? "badge-success shrink-0" : "badge-neutral shrink-0"}>
                          {can ? "AI permitted" : "Not permitted"}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-muted-soft">{obj.object_code}</p>
                      <p className="mt-1.5 text-xs text-muted">{typeLabel(obj.object_type)}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          <section className="card min-h-[420px] p-5 sm:p-6">
            {selected ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge-brand">{typeLabel(selected.object_type)}</span>
                      {aiAllowed ? (
                        <span className="badge-success">
                          <CheckIcon className="h-3 w-3" />
                          AI use permitted
                        </span>
                      ) : (
                        <span className="badge-neutral">
                          <LockIcon className="h-3 w-3" />
                          Protected
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 font-serif text-2xl font-bold text-brand-dark">
                      {selected.title ?? "Untitled"}
                    </h2>
                    <p className="mt-1 font-mono text-xs text-muted-soft">{selected.object_code}</p>
                  </div>
                  <Link href={`/object/${selected.id}`} className="link text-sm">
                    Open object →
                  </Link>
                </div>

                {selected.description && (
                  <p className="mt-4 text-sm leading-relaxed text-muted">{selected.description}</p>
                )}

                <div className="mt-5 rounded-xl border border-line bg-surface-muted p-4">
                  <p className="section-label">Community permissions for AI</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span
                      className={`badge ${permission?.ai_analysis ? "badge-success" : "badge-neutral"}`}
                    >
                      {permission?.ai_analysis ? "Granted" : "Not granted"} · AI analysis
                    </span>
                    <span
                      className={`badge ${permission?.derivative_work ? "badge-success" : "badge-neutral"}`}
                    >
                      {permission?.derivative_work ? "Granted" : "Not granted"} · Derivative work
                    </span>
                  </div>
                </div>

                {aiAllowed ? (
                  <form onSubmit={generateDerivative} className="mt-6 space-y-4">
                    <div className="alert-success">
                      This community granted AI analysis and derivative work. PearlEcho may adapt
                      this story — the output is recorded as a derivative and requires human
                      review.
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="derivative-type" className="field-label">
                          Type of adaptation
                        </label>
                        <select
                          id="derivative-type"
                          value={derivativeType}
                          onChange={(e) => setDerivativeType(e.target.value)}
                          className="select"
                        >
                          <option value="adaptation">Adaptation</option>
                          <option value="retelling">Retelling</option>
                          <option value="translation_expansion">Translation expansion</option>
                          <option value="childrens_version">Children&apos;s version</option>
                          <option value="study_notes">Study notes</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="derivative-title" className="field-label">
                          Title <span className="font-normal text-muted-soft">(optional)</span>
                        </label>
                        <input
                          id="derivative-title"
                          value={derivativeTitle}
                          onChange={(e) => setDerivativeTitle(e.target.value)}
                          className="input"
                          placeholder="A working title"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="derivative-content" className="field-label">
                        AI output / draft
                      </label>
                      <textarea
                        id="derivative-content"
                        value={derivativeContent}
                        onChange={(e) => setDerivativeContent(e.target.value)}
                        rows={7}
                        placeholder="The AI-generated adaptation lands here (LLM integration hooks into the derivative endpoint)."
                        className="textarea"
                      />
                      <p className="field-hint">
                        Outputs are stored as derivatives — the original is never modified.
                      </p>
                    </div>

                    <button type="submit" disabled={busy} className="btn btn-primary">
                      <SparklesIcon className="h-4 w-4" />
                      {busy ? "Generating..." : "Generate derivative"}
                    </button>
                  </form>
                ) : (
                  <div className="mt-6 rounded-2xl border border-dashed border-line-strong p-8 text-center">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-muted">
                      <LockIcon className="h-6 w-6" />
                    </span>
                    <p className="mt-4 font-serif text-lg font-bold text-brand-dark">
                      AI use was not granted for this story
                    </p>
                    <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                      The community has not consented to{" "}
                      {permission?.ai_analysis
                        ? "derivative work"
                        : permission?.derivative_work
                          ? "AI analysis"
                          : "AI analysis and derivative work"}
                      . PearlEcho respects that boundary — this object is protected from
                      adaptation.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="flex min-h-[380px] flex-col items-center justify-center px-6 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-muted">
                  <WaveformIcon className="h-7 w-7" />
                </span>
                <p className="mt-4 font-serif text-xl font-bold text-brand-dark">
                  Choose a Cultural Object
                </p>
                <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">
                  Search the archive on the left and select a result to see its permissions and
                  work with it.
                </p>
                <Link href="/archive" className="btn btn-secondary btn-sm mt-4">
                  <BookOpenIcon className="h-4 w-4" />
                  Browse the archive
                </Link>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
