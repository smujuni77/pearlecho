"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ArrowLeftIcon,
  BookOpenIcon,
  CheckIcon,
  CircleCheckIcon,
  FileTextIcon,
  LockIcon,
  ShieldCheckIcon,
} from "@/components/icons";
import StatusBadge, { VerificationBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { humanize, typeLabel } from "@/lib/labels";
import type { CulturalObject } from "@/lib/types";

export default function ReviewPage() {
  const { user, isReviewer, loading: authLoading } = useAuth();
  const [queue, setQueue] = useState<CulturalObject[]>([]);
  const [queueLoading, setQueueLoading] = useState(true);
  const [selected, setSelected] = useState<CulturalObject | null>(null);
  const [detail, setDetail] = useState<CulturalObject | null>(null);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statement, setStatement] = useState("");
  const [applied, setApplied] = useState(false);

  async function loadQueue() {
    const res = await api.listObjects({ status: "review", limit: 100 });
    const res2 = await api.listObjects({ status: "processing", limit: 100 });
    const merged = [...res2.items, ...res.items];
    setQueue(merged);
    setSelected((prev) => (prev && merged.some((o) => o.id === prev.id) ? prev : null));
    setDetail(null);
  }

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.listObjects({ status: "review", limit: 100 }),
      api.listObjects({ status: "processing", limit: 100 }),
    ])
      .then(([r1, r2]) => {
        if (!alive) return;
        const merged = [...r2.items, ...r1.items];
        setQueue(merged);
        setSelected((prev) => (prev && merged.some((o) => o.id === prev.id) ? prev : null));
      })
      .catch(() => {
        if (alive) setError("Unable to load the review queue.");
      })
      .finally(() => {
        if (alive) setQueueLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function openObject(obj: CulturalObject) {
    setSelected(obj);
    setDetail(null);
    setText("");
    setMessage(null);
    setError(null);
    setLoading(true);
    try {
      const full = await api.getObject(obj.id);
      setDetail(full);
      setText(full.transcriptions[0]?.text ?? "");
    } catch {
      setError("Failed to load object details.");
    } finally {
      setLoading(false);
    }
  }

  async function approve() {
    if (!detail) return;
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await api.createTranscription(detail.id, {
        text,
        language_id: detail.original_language?.id,
        verification_status: "human_reviewed",
      });
      await api.setStatus(detail.id, "verified");
      setMessage(`"${detail.title ?? detail.object_code}" verified by a human.`);
      await loadQueue();
      setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setBusy(false);
    }
  }

  async function requestFix() {
    if (!detail) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.setStatus(detail.id, "processing");
      setMessage("Sent back for reprocessing.");
      await loadQueue();
      setSelected(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    setBusy(true);
    setError(null);
    try {
      await api.auth.applyReviewer(statement.trim());
      setApplied(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your application.");
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) {
    return (
      <div className="container-page py-24">
        <div className="skeleton mx-auto h-9 w-48" />
        <div className="skeleton mx-auto mt-4 h-4 w-80" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-page py-16 sm:py-24">
        <div className="card mx-auto max-w-xl p-8 text-center sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-dark">
            <LockIcon className="h-7 w-7" />
          </span>
          <h1 className="mt-5 font-serif text-3xl font-bold text-brand-dark">
            The review circle
          </h1>
          <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted">
            Human reviewers verify that AI transcriptions match the original recording before an
            object can be published. Reviewing is reserved for members accepted into the review
            circle.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/register" className="btn btn-primary">
              Join PearlEcho
            </Link>
            <Link href="/login" className="btn btn-secondary">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isReviewer) {
    return (
      <div className="hero-surface border-b border-line">
        <div className="container-page py-12 sm:py-16">
          <div className="mx-auto grid max-w-4xl gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-start">
            <div>
              <p className="eyebrow">Join the review circle</p>
              <h1 className="mt-2 font-serif text-3xl font-bold text-brand-dark sm:text-4xl">
                Become a reviewer
              </h1>
              <p className="mt-4 leading-relaxed text-muted">
                Reviewers verify that transcripts and translations faithfully represent the
                original recordings before they are published. Members can apply; an
                administrator decides.
              </p>
              <div className="card-muted mt-6 space-y-3 p-5 text-sm text-muted">
                {[
                  "Listen closely to the original recording.",
                  "Correct any transcription errors, then approve.",
                  "Only human-verified objects can be published.",
                ].map((item) => (
                  <p key={item} className="flex items-start gap-2.5">
                    <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-dark" />
                    {item}
                  </p>
                ))}
              </div>
            </div>

            <div className="card p-6 sm:p-8">
              {applied ? (
                <div className="alert-success text-center">
                  <CircleCheckIcon className="mx-auto h-8 w-8" />
                  <p className="mt-3 font-semibold">Application submitted</p>
                  <p className="mt-1 text-sm leading-relaxed">
                    An administrator will review your application. You will be able to join the
                    review queue once accepted.
                  </p>
                </div>
              ) : (
                <>
                  <label htmlFor="reviewer-statement" className="field-label">
                    Why do you want to review?
                  </label>
                  <textarea
                    id="reviewer-statement"
                    value={statement}
                    onChange={(e) => setStatement(e.target.value)}
                    rows={6}
                    placeholder="Tell us about your knowledge of the language, community or tradition..."
                    className="textarea"
                  />
                  <p className="field-hint">
                    {statement.trim().length < 10
                      ? "Write at least 10 characters so the administrator can assess your application."
                      : `${statement.trim().length} characters`}
                  </p>
                  {error && (
                    <p role="alert" className="alert-error mt-4">
                      {error}
                    </p>
                  )}
                  <button
                    onClick={() => void apply()}
                    disabled={busy || statement.trim().length < 10}
                    className="btn btn-primary mt-4 w-full"
                  >
                    {busy ? "Submitting..." : "Apply to review"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <section className="hero-surface border-b border-line">
        <div className="container-page py-9 sm:py-11">
          <p className="eyebrow">Human-in-the-loop verification</p>
          <h1 className="page-title mt-2">Review</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">
            AI transcribes; a person confirms. Only after a human review can an object be
            verified — and only verified objects can be published.
          </p>
        </div>
      </section>

      <div className="container-page py-8">
        {message && (
          <p role="status" className="alert-success mb-6 flex items-center gap-2">
            <CircleCheckIcon className="h-4 w-4 shrink-0" />
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="alert-error mb-6">
            {error}
          </p>
        )}

        <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <aside className="card h-fit p-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="section-label">Queue</h2>
              <span className="badge-neutral">{queue.length}</span>
            </div>
            <div className="space-y-2">
              {queueLoading &&
                [0, 1, 2].map((i) => <div key={i} className="skeleton h-20 w-full" />)}

              {!queueLoading &&
                queue.map((obj) => (
                  <button
                    key={obj.id}
                    onClick={() => void openObject(obj)}
                    className={`w-full rounded-xl border p-3 text-left text-sm transition ${
                      selected?.id === obj.id
                        ? "border-brand bg-brand-soft"
                        : "border-line bg-surface hover:border-brand/40 hover:bg-surface-muted"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-foreground">{obj.title ?? "Untitled"}</p>
                      <StatusBadge status={obj.status} />
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-muted-soft">{obj.object_code}</p>
                    <p className="mt-1.5 text-xs text-muted">
                      {typeLabel(obj.object_type)} · {humanize(obj.verification_status)}
                    </p>
                  </button>
                ))}

              {!queueLoading && queue.length === 0 && (
                <div className="rounded-xl border border-dashed border-line-strong px-4 py-8 text-center">
                  <CircleCheckIcon className="mx-auto h-8 w-8 text-success" />
                  <p className="mt-3 text-sm font-medium text-foreground">
                    Nothing awaiting review
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    The queue is empty — a healthy archive.
                  </p>
                  <Link href="/archive" className="link mt-3 inline-block text-xs">
                    Browse the archive
                  </Link>
                </div>
              )}
            </div>
          </aside>

          <section className="card min-h-[420px] p-5 sm:p-6">
            {loading ? (
              <div className="space-y-4">
                <div className="skeleton h-7 w-1/2" />
                <div className="skeleton h-4 w-1/3" />
                <div className="skeleton h-14 w-full" />
                <div className="skeleton h-40 w-full" />
              </div>
            ) : detail ? (
              <>
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge-brand">{typeLabel(detail.object_type)}</span>
                      <VerificationBadge status={detail.verification_status} />
                    </div>
                    <h2 className="mt-2 font-serif text-2xl font-bold text-brand-dark">
                      {detail.title ?? "Untitled"}
                    </h2>
                    <p className="mt-1 font-mono text-xs text-muted-soft">{detail.object_code}</p>
                  </div>
                  <Link href={`/object/${detail.id}`} className="link text-sm">
                    Open object →
                  </Link>
                </div>

                {detail.media_assets[0]?.media_type === "audio" && (
                  <div className="mb-5">
                    <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      <FileTextIcon className="h-4 w-4" />
                      Original recording
                    </p>
                    <audio
                      controls
                      preload="metadata"
                      crossOrigin="use-credentials"
                      src={api.mediaUrl(detail.id, detail.media_assets[0].id)}
                      className="w-full"
                    />
                  </div>
                )}
                {detail.media_assets[0]?.media_type === "video" && (
                  <div className="mb-5">
                    <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      <FileTextIcon className="h-4 w-4" />
                      Original recording
                    </p>
                    <video
                      controls
                      preload="metadata"
                      crossOrigin="use-credentials"
                      src={api.mediaUrl(detail.id, detail.media_assets[0].id)}
                      className="w-full rounded-xl"
                    />
                  </div>
                )}

                <label htmlFor="review-transcript" className="field-label">
                  Transcript — verify or correct, then approve
                </label>
                <textarea
                  id="review-transcript"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={9}
                  className="textarea"
                />
                <p className="field-hint">
                  Compare the text carefully with the recording. Approving saves this as a
                  human-reviewed transcript.
                </p>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    onClick={() => void approve()}
                    disabled={busy || !text.trim()}
                    className="btn btn-success"
                  >
                    <CheckIcon className="h-4 w-4" />
                    {busy ? "Verifying..." : "Verify & approve"}
                  </button>
                  <button
                    onClick={() => void requestFix()}
                    disabled={busy}
                    className="btn btn-warning"
                  >
                    <ArrowLeftIcon className="h-4 w-4" />
                    Send back for reprocessing
                  </button>
                </div>
              </>
            ) : (
              <div className="flex min-h-[380px] flex-col items-center justify-center px-6 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-muted">
                  <BookOpenIcon className="h-7 w-7" />
                </span>
                <p className="mt-4 font-serif text-xl font-bold text-brand-dark">
                  Select an item from the queue
                </p>
                <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">
                  Open a submission to listen to the original, check the transcript and approve
                  or send it back.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
