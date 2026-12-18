"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ArrowLeftIcon,
  CheckIcon,
  CircleCheckIcon,
  ClockIcon,
  FileTextIcon,
  GlobeIcon,
  KeyIcon,
  LayersIcon,
  LockIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon,
  WaveformIcon,
} from "@/components/icons";
import StatusBadge, { VerificationBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { humanize, typeLabel } from "@/lib/labels";
import type { CulturalObject, PublishCheck } from "@/lib/types";

export default function ObjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = useAuth();
  const [obj, setObj] = useState<CulturalObject | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"transcript" | "translation" | "provenance">("transcript");
  const [publishCheck, setPublishCheck] = useState<PublishCheck | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishMsg, setPublishMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [permBusy, setPermBusy] = useState(false);
  const [permMsg, setPermMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [keyInput, setKeyInput] = useState("");

  useEffect(() => {
    let alive = true;
    params.then(({ id }) =>
      api
        .getObject(id)
        .then((o) => {
          if (!alive) return;
          setObj(o);
          if (user) {
            api
              .publishCheck(id)
              .then((pc) => alive && setPublishCheck(pc))
              .catch(() => alive && setPublishCheck(null));
          }
        })
        .catch((e) => alive && setError(e instanceof Error ? e.message : String(e)))
    );
    return () => {
      alive = false;
    };
  }, [params, user]);

  if (error) {
    return (
      <div className="container-page py-16">
        <div className="alert-error mx-auto max-w-xl text-center">
          <p className="font-semibold">This object could not be loaded</p>
          <p className="mt-1">{error}</p>
          <Link href="/archive" className="btn btn-secondary btn-sm mt-4">
            Back to archive
          </Link>
        </div>
      </div>
    );
  }

  if (!obj) {
    return (
      <div className="container-page max-w-5xl py-10">
        <div className="skeleton h-4 w-32" />
        <div className="mt-6 card space-y-4 p-6">
          <div className="skeleton h-6 w-24 rounded-full" />
          <div className="skeleton h-10 w-2/3" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-1/2" />
        </div>
        <div className="skeleton mt-8 h-48 w-full rounded-2xl" />
      </div>
    );
  }

  const original = obj.media_assets.find((m) => m.is_original) ?? obj.media_assets[0];
  const latestTranscript = obj.transcriptions[0];
  const latestTranslation = obj.translations[0];
  const publicPermission = obj.permissions.find((p) => p.public_access);

  async function doPublish() {
    if (!obj) return;
    setPublishing(true);
    setPublishMsg(null);
    try {
      const updated = await api.publish(obj.id);
      setObj(updated);
      const pc = await api.publishCheck(obj.id);
      setPublishCheck(pc);
      setPublishMsg({ ok: true, text: `${updated.object_code} is now live in the archive.` });
    } catch (err) {
      setPublishMsg({ ok: false, text: err instanceof Error ? err.message : "Publishing failed" });
    } finally {
      setPublishing(false);
    }
  }

  async function grantPublicAccess() {
    if (!obj) return;
    const key = keyInput.trim();
    setPermBusy(true);
    setPermMsg(null);
    try {
      await api.setPermissions(obj.id, { public_access: true }, key || undefined);
      const fresh = await api.getObject(obj.id);
      setObj(fresh);
      const pc = await api.publishCheck(obj.id);
      setPublishCheck(pc);
      setKeyInput("");
      setPermMsg({
        ok: true,
        text: "Public access granted by the creator. Recorded in the provenance trail.",
      });
    } catch (err) {
      setPermMsg({ ok: false, text: err instanceof Error ? err.message : "Failed to grant access" });
    } finally {
      setPermBusy(false);
    }
  }

  const allSatisfied = publishCheck?.requirements.every((r) => r.satisfied) ?? false;

  return (
    <div className="container-page max-w-5xl py-8 sm:py-10">
      <Link
        href="/archive"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-brand-dark"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to archive
      </Link>

      <header className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge-brand">{typeLabel(obj.object_type)}</span>
            <span className="font-mono text-xs text-muted-soft">{obj.object_code}</span>
          </div>
          <h1 className="mt-3 font-serif text-3xl font-bold leading-tight text-brand-dark sm:text-4xl">
            {obj.title ?? "Untitled"}
          </h1>
          {obj.description && (
            <p className="mt-3 max-w-2xl leading-relaxed text-muted">{obj.description}</p>
          )}
        </div>

        <div className="card h-fit p-4">
          <p className="section-label">Record status</p>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Status</dt>
              <dd>
                <StatusBadge status={obj.status} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Verified</dt>
              <dd>
                <VerificationBadge status={obj.verification_status} />
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted">Public access</dt>
              <dd>
                {publicPermission ? (
                  <span className="badge-success">Granted</span>
                ) : (
                  <span className="badge-neutral">Not granted</span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      {publishCheck && obj.status !== "published" && (
        <section className="card mt-7 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title text-xl">Publication requirements</h2>
            <span className={allSatisfied ? "badge-success" : "badge-warning"}>
              {allSatisfied
                ? "Ready to publish"
                : `${publishCheck.requirements.filter((r) => !r.satisfied).length} requirement(s) missing`}
            </span>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {publishCheck.requirements.map((r) => (
              <li
                key={r.requirement}
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${
                  r.satisfied
                    ? "border-success/20 bg-success-soft text-success"
                    : "border-line bg-surface-muted text-muted"
                }`}
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                  {r.satisfied ? (
                    <CheckIcon className="h-4 w-4" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  )}
                </span>
                {r.label}
              </li>
            ))}
          </ul>

          {allSatisfied && obj.status === "verified" && (
            <div className="mt-5 border-t border-line pt-5">
              <button onClick={doPublish} disabled={publishing} className="btn btn-success">
                <CircleCheckIcon className="h-4 w-4" />
                {publishing ? "Publishing..." : "Publish to archive"}
              </button>
              <p className="mt-2 text-xs text-muted">
                The object becomes publicly visible with its provenance and permissions intact.
              </p>
            </div>
          )}
          {allSatisfied && obj.status !== "verified" && (
            <p className="alert-info mt-5">
              All requirements are met. A human reviewer must verify the object before it can be
              published.
            </p>
          )}
          {publishMsg && (
            <p
              role={publishMsg.ok ? "status" : "alert"}
              className={`${publishMsg.ok ? "alert-success" : "alert-error"} mt-4`}
            >
              {publishMsg.text}
            </p>
          )}
        </section>
      )}

      {obj.status === "published" && publishMsg && (
        <p role="status" className="alert-success mt-6">
          {publishMsg.text}
        </p>
      )}

      {original && (
        <section className="card mt-7 p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title flex items-center gap-2 text-xl">
              <WaveformIcon className="h-5 w-5 text-brand" />
              Original recording
            </h2>
            <span className="badge-success">
              <ShieldCheckIcon className="h-3.5 w-3.5" />
              SHA-256 verified · immutable
            </span>
          </div>

          {original.media_type === "audio" ? (
            <audio
              controls
              preload="metadata"
              crossOrigin="use-credentials"
              src={api.mediaUrl(obj.id, original.id)}
              className="w-full"
            />
          ) : (
            <video
              controls
              preload="metadata"
              crossOrigin="use-credentials"
              src={api.mediaUrl(obj.id, original.id)}
              className="w-full rounded-xl"
            />
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="font-mono">{original.sha256_checksum.slice(0, 16)}…</span>
            <span>{Math.round((original.file_size ?? 0) / 1024)} KB</span>
            {original.duration_seconds && <span>{Math.round(original.duration_seconds)}s</span>}
            <span className="inline-flex items-center gap-1 text-success">
              <CheckIcon className="h-3 w-3" />
              Original never altered
            </span>
          </div>
        </section>
      )}

      <section className="card mt-7 overflow-hidden">
        <div
          role="tablist"
          aria-label="Object content"
          className="flex gap-1 border-b border-line bg-surface-muted p-2"
        >
          {(["transcript", "translation", "provenance"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={activeTab === t}
              onClick={() => setActiveTab(t)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold capitalize transition sm:flex-none ${
                activeTab === t
                  ? "bg-surface text-brand-dark shadow-sm"
                  : "text-muted hover:bg-surface hover:text-foreground"
              }`}
            >
              {t === "transcript" && <FileTextIcon className="h-4 w-4" />}
              {t === "translation" && <GlobeIcon className="h-4 w-4" />}
              {t === "provenance" && <ClockIcon className="h-4 w-4" />}
              {t}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-6">
          {activeTab === "transcript" &&
            (latestTranscript ? (
              <>
                <p className="whitespace-pre-wrap text-lg leading-8 text-foreground">
                  {latestTranscript.text}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-xs text-muted">
                  <span className="badge-neutral">
                    {latestTranscript.language?.name ?? "Original language"}
                  </span>
                  <span className="badge-neutral">v{latestTranscript.version}</span>
                  <VerificationBadge status={latestTranscript.verification_status} />
                  {latestTranscript.confidence != null && (
                    <span className="badge-info">
                      {Math.round(latestTranscript.confidence * 100)}% confidence
                    </span>
                  )}
                </div>
              </>
            ) : (
              <EmptyState
                icon={<FileTextIcon className="h-6 w-6" />}
                title="No transcript yet"
                text="A reviewer can add a transcript from the review queue, or the contributor can add one."
              />
            ))}

          {activeTab === "translation" &&
            (latestTranslation ? (
              <>
                <p className="whitespace-pre-wrap text-lg leading-8 text-foreground">
                  {latestTranslation.text}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-xs text-muted">
                  <span className="badge-neutral">
                    {latestTranslation.target_language?.name ?? "English"}
                  </span>
                  <VerificationBadge status={latestTranslation.verification_status} />
                </div>
              </>
            ) : (
              <EmptyState
                icon={<GlobeIcon className="h-6 w-6" />}
                title="No translation yet"
                text="A translation can be added once the original-language transcript is ready."
              />
            ))}

          {activeTab === "provenance" &&
            (obj.provenance_events.length > 0 ? (
              <ol className="relative space-y-5 border-l border-line pl-6">
                {obj.provenance_events.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-brand bg-surface" />
                    <p className="text-sm font-semibold capitalize text-brand-dark">
                      {humanize(ev.event_type)}
                    </p>
                    {ev.description && (
                      <p className="mt-0.5 text-sm leading-relaxed text-muted">{ev.description}</p>
                    )}
                    <p className="mt-1 text-xs text-muted-soft">
                      {ev.actor && `${ev.actor} · `}
                      {new Date(ev.created_at).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState
                icon={<ClockIcon className="h-6 w-6" />}
                title="Provenance trail is empty"
                text="Events will appear here as the object is reviewed, permissioned and published."
              />
            ))}
        </div>
      </section>

      <section className="mt-7 grid gap-5 sm:grid-cols-2">
        <div className="card p-5 sm:p-6">
          <h2 className="section-title flex items-center gap-2 text-xl">
            <ShieldCheckIcon className="h-5 w-5 text-brand" />
            Permissions &amp; consent
          </h2>

          {obj.permissions.map((p) => (
            <ul key={p.id} className="mt-4 space-y-1.5 text-sm">
              {[
                ["Preservation", p.preservation],
                ["Public access", p.public_access],
                ["Educational use", p.educational_use],
                ["AI analysis", p.ai_analysis],
                ["AI training", p.ai_training],
                ["Derivative work", p.derivative_work],
                ["Commercial use", p.commercial_use],
                ["Voice cloning", p.voice_cloning],
              ].map(([label, on]) => (
                <li
                  key={label as string}
                  className="flex items-center justify-between gap-2 border-b border-line/70 pb-1.5 last:border-0"
                >
                  <span className="text-muted">{label}</span>
                  {on ? (
                    <span className="inline-flex items-center gap-1 font-medium text-success">
                      <CheckIcon className="h-3.5 w-3.5" />
                      Granted
                    </span>
                  ) : (
                    <span className="text-muted-soft">—</span>
                  )}
                </li>
              ))}
            </ul>
          ))}
          {obj.permissions.length === 0 && (
            <p className="mt-4 text-sm text-muted">No permission record has been set yet.</p>
          )}

          <div className="mt-5 border-t border-line pt-4">
            {publicPermission ? (
              <p className="alert-success flex items-center gap-2">
                <CheckIcon className="h-4 w-4 shrink-0" />
                Public access granted — this object may be published
              </p>
            ) : user ? (
              <>
                <p className="text-sm font-semibold text-foreground">Grant public access</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Only the object&apos;s creator can grant public access. If you created it in
                  this browser the creator key is already held securely; otherwise paste your key
                  below.
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <KeyIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-soft" />
                    <input
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      placeholder="Creator key (optional in this browser)"
                      aria-label="Creator key"
                      className="input pl-9 font-mono text-xs"
                    />
                  </div>
                  <button
                    onClick={() => void grantPublicAccess()}
                    disabled={permBusy}
                    className="btn btn-primary shrink-0"
                  >
                    {permBusy ? "Granting..." : "Grant access"}
                  </button>
                </div>
              </>
            ) : (
              <p className="flex items-center gap-2 text-xs text-muted">
                <LockIcon className="h-4 w-4" />
                <span>
                  <Link href="/login" className="link">
                    Sign in
                  </Link>{" "}
                  to manage permissions and publishing for your objects.
                </span>
              </p>
            )}
            {permMsg && (
              <p
                role={permMsg.ok ? "status" : "alert"}
                className={`${permMsg.ok ? "alert-success" : "alert-error"} mt-3`}
              >
                {permMsg.text}
              </p>
            )}
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <p className="section-label">Consent records</p>
            {obj.consents.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {obj.consents.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-muted">{c.consenting_party}</span>
                    <span className="badge-neutral">{humanize(c.consent_type)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted">No consents recorded yet.</p>
            )}
          </div>
        </div>

        <div className="card p-5 sm:p-6">
          <h2 className="section-title flex items-center gap-2 text-xl">
            <LayersIcon className="h-5 w-5 text-brand" />
            Context
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            {obj.original_language && (
              <ContextRow icon={<GlobeIcon className="h-4 w-4" />} label="Language" value={obj.original_language.name} />
            )}
            {obj.community && (
              <ContextRow icon={<UsersIcon className="h-4 w-4" />} label="Community" value={obj.community.name} />
            )}
            {obj.place && (
              <ContextRow icon={<MapPinIcon className="h-4 w-4" />} label="Place" value={obj.place.name} />
            )}
            {obj.contributor && (
              <ContextRow
                icon={<UsersIcon className="h-4 w-4" />}
                label="Contributor"
                value={
                  obj.contributor.display_name ??
                  (obj.contributor.anonymous ? "Anonymous" : "Unknown")
                }
              />
            )}
          </dl>

          {obj.cultural_context && (
            <div className="mt-4 border-t border-line pt-4 text-sm">
              <p className="section-label">Cultural context</p>
              <div className="mt-2 space-y-1.5 text-muted">
                {obj.cultural_context.genre && (
                  <p>
                    <span className="font-medium text-foreground">Genre:</span>{" "}
                    {obj.cultural_context.genre}
                  </p>
                )}
                {obj.cultural_context.themes && (
                  <p>
                    <span className="font-medium text-foreground">Themes:</span>{" "}
                    {obj.cultural_context.themes}
                  </p>
                )}
                {obj.cultural_context.audience && (
                  <p>
                    <span className="font-medium text-foreground">Audience:</span>{" "}
                    {obj.cultural_context.audience}
                  </p>
                )}
              </div>
            </div>
          )}

          {obj.derivatives.length > 0 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="section-label">Derivatives ({obj.derivatives.length})</p>
              <ul className="mt-2 space-y-2">
                {obj.derivatives.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-muted">
                      <span className="capitalize">{humanize(d.derivative_type)}</span>
                      {d.title && <> · {d.title}</>}
                    </span>
                    <span className={d.human_reviewed ? "badge-success" : "badge-warning"}>
                      {d.human_reviewed ? "Human reviewed" : "Pending review"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {obj.derivatives.length === 0 && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="flex items-center gap-2 text-xs text-muted">
                <SparklesIcon className="h-4 w-4" />
                No AI derivatives have been created for this object.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong px-6 py-10 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-muted">
        {icon}
      </span>
      <p className="mt-4 font-serif text-lg font-bold text-brand-dark">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">{text}</p>
    </div>
  );
}

function ContextRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/70 pb-2.5 last:border-0">
      <dt className="inline-flex items-center gap-2 text-muted">
        {icon}
        {label}
      </dt>
      <dd className="text-right font-medium text-foreground">{value}</dd>
    </div>
  );
}
