"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  BookOpenIcon,
  CheckIcon,
  KeyIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/icons";
import StatusBadge from "@/components/status-badge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { humanize } from "@/lib/labels";
import type { CulturalObject, Permission, ReviewerApplication, User } from "@/lib/types";

type PermissionField = Exclude<keyof Permission, "id">;

const PERM_FIELDS: { key: PermissionField; label: string }[] = [
  { key: "preservation", label: "Preservation (archival)" },
  { key: "public_access", label: "Public access", },
  { key: "educational_use", label: "Educational use" },
  { key: "ai_analysis", label: "AI analysis" },
  { key: "ai_training", label: "AI training" },
  { key: "derivative_work", label: "Derivative work" },
  { key: "commercial_use", label: "Commercial use" },
  { key: "voice_cloning", label: "Voice cloning" },
];

const CONSENT_TYPES = [
  "preservation",
  "public_access",
  "educational_use",
  "research",
  "ai_analysis",
  "ai_training",
  "derivative_work",
  "commercial_use",
  "voice_cloning",
];

export default function AccountPage() {
  const { user, isAdmin, loading } = useAuth();
  const [objects, setObjects] = useState<CulturalObject[]>([]);
  const [applications, setApplications] = useState<ReviewerApplication[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const mine = await api.auth.myObjects();
      setObjects(mine);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your contributions.");
    }
    if (isAdmin) {
      try {
        setApplications(await api.auth.listApplications());
      } catch {
        /* ignore */
      }
    }
  }

  useEffect(() => {
    if (!user) return;
    let alive = true;
    api.auth
      .myObjects()
      .then((mine) => {
        if (alive) setObjects(mine);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : "Could not load your contributions.");
      });
    if (isAdmin) {
      api.auth.listApplications().then((apps) => {
        if (alive) setApplications(apps);
      }).catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, [user, isAdmin]);

  if (loading) {
    return (
      <div className="container-page max-w-5xl py-10">
        <div className="card space-y-4 p-6">
          <div className="skeleton h-14 w-14 rounded-2xl" />
          <div className="skeleton h-7 w-52" />
          <div className="skeleton h-4 w-72" />
        </div>
        <div className="skeleton mt-6 h-44 w-full rounded-2xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-page py-16 sm:py-24">
        <div className="card mx-auto max-w-xl p-8 text-center sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-dark">
            <BookOpenIcon className="h-7 w-7" />
          </span>
          <h1 className="mt-5 font-serif text-3xl font-bold text-brand-dark">Your account</h1>
          <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted">
            Sign in to see your contributions, manage permissions and consent, and track your
            objects through the review pipeline.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/login" className="btn btn-primary">
              Sign in
            </Link>
            <Link href="/register" className="btn btn-secondary">
              Join PearlEcho
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const initial = (user.display_name ?? user.email).trim().charAt(0).toUpperCase();

  return (
    <div className="container-page max-w-5xl py-8 sm:py-10">
      <header className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft font-serif text-2xl font-bold text-brand-dark">
              {initial}
            </span>
            <div>
              <p className="eyebrow">Your account</p>
              <h1 className="mt-1 font-serif text-2xl font-bold text-brand-dark sm:text-3xl">
                {user.display_name ?? user.email}
              </h1>
              <p className="mt-0.5 text-sm text-muted">{user.email}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="badge-brand capitalize">{humanize(user.role)}</span>
              </div>
            </div>
          </div>
          <Link href="/record" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" />
            Record new
          </Link>
        </div>

        {(user.languages.length > 0 ||
          user.places.length > 0 ||
          user.communities.length > 0) && (
          <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
            <BackgroundGroup label="Languages" items={user.languages.map((l) => l.name)} />
            <BackgroundGroup label="Places" items={user.places.map((p) => p.name)} />
            <BackgroundGroup label="Communities" items={user.communities.map((c) => c.name)} />
          </div>
        )}
      </header>

      {notice && (
        <p role="status" className="alert-success mb-6 mt-6">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="alert-error mb-6 mt-6">
          {error}
        </p>
      )}

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="section-title">
              My contributions{" "}
              <span className="font-sans text-base font-medium text-muted">
                ({objects.length})
              </span>
            </h2>
            <p className="mt-1 text-sm text-muted">
              Manage permissions, consents and publication for your objects.
            </p>
          </div>
        </div>

        {objects.length === 0 ? (
          <div className="card-muted flex flex-col items-center px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-dark">
              <BookOpenIcon className="h-6 w-6" />
            </span>
            <h3 className="mt-4 font-serif text-xl font-bold text-brand-dark">
              Nothing recorded yet
            </h3>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
              Your drafts and submissions will appear here. Start with a story, song or proverb
              you remember.
            </p>
            <Link href="/record" className="btn btn-primary mt-5">
              Record your first story
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {objects.map((obj) => (
              <ObjectCard
                key={obj.id}
                obj={obj}
                background={user}
                onNotice={setNotice}
                onError={setError}
                onChanged={load}
              />
            ))}
          </div>
        )}
      </section>

      {isAdmin && (
        <section className="mt-10">
          <h2 className="section-title">
            Reviewer applications{" "}
            <span className="font-sans text-base font-medium text-muted">
              ({applications.length})
            </span>
          </h2>
          <div className="mt-4 space-y-3">
            {applications.map((app) => (
              <div key={app.id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">
                    {app.user_display_name ?? app.user_email}{" "}
                    <span className="ml-1 font-mono text-xs font-normal text-muted-soft">
                      {app.user_email}
                    </span>
                  </p>
                  <span
                    className={`${
                      app.status === "approved"
                        ? "badge-success"
                        : app.status === "rejected"
                          ? "badge-danger"
                          : "badge-warning"
                    } capitalize`}
                  >
                    {app.status}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">{app.statement}</p>
                {app.status === "pending" && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() =>
                        void api.auth
                          .decideApplication(app.id, true)
                          .then(() => {
                            setNotice(`${app.user_email} is now a reviewer.`);
                            void load();
                          })
                          .catch((err) =>
                            setError(err instanceof Error ? err.message : "Decision failed")
                          )
                      }
                      className="btn btn-success btn-sm"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() =>
                        void api.auth
                          .decideApplication(app.id, false)
                          .then(() => {
                            setNotice(`Application from ${app.user_email} rejected.`);
                            void load();
                          })
                          .catch((err) =>
                            setError(err instanceof Error ? err.message : "Decision failed")
                          )
                      }
                      className="btn btn-danger btn-sm"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
            {applications.length === 0 && (
              <p className="rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-8 text-center text-sm text-muted">
                No reviewer applications yet.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function BackgroundGroup({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="section-label">{label}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.length > 0 ? (
          items.map((item) => (
            <span key={item} className="badge-neutral font-medium">
              {item}
            </span>
          ))
        ) : (
          <span className="text-xs text-muted-soft">Not set</span>
        )}
      </div>
    </div>
  );
}

function ObjectCard({
  obj,
  background,
  onNotice,
  onError,
  onChanged,
}: {
  obj: CulturalObject;
  background: User;
  onNotice: (m: string) => void;
  onError: (m: string) => void;
  onChanged: () => void;
}) {
  const [perms, setPerms] = useState<Permission | null>(obj.permissions[0] ?? null);
  const [pubKey, setPubKey] = useState("");
  const [party, setParty] = useState("");
  const [consentType, setConsentType] = useState("public_access");
  const [check, setCheck] = useState<{ requirement: string; label: string; satisfied: boolean }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmRestrict, setConfirmRestrict] = useState(false);
  const [keyReq, setKeyReq] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    title: obj.title ?? "",
    description: obj.description ?? "",
    original_language_id: obj.original_language?.id ?? "",
    community_id: obj.community?.id ?? "",
    place_id: obj.place?.id ?? "",
  });

  async function saveEdit() {
    setBusy(true);
    onError("");
    try {
      const payload: {
        title?: string;
        description?: string;
        original_language_id?: string;
        community_id?: string;
        place_id?: string;
      } = {};
      if (draft.title.trim() && draft.title !== obj.title) payload.title = draft.title.trim();
      if (draft.description !== (obj.description ?? "")) payload.description = draft.description;
      if (draft.original_language_id && draft.original_language_id !== (obj.original_language?.id ?? ""))
        payload.original_language_id = draft.original_language_id;
      if (draft.community_id && draft.community_id !== (obj.community?.id ?? ""))
        payload.community_id = draft.community_id;
      if (draft.place_id && draft.place_id !== (obj.place?.id ?? "")) payload.place_id = draft.place_id;
      if (Object.keys(payload).length > 0) {
        await api.updateObject(obj.id, payload);
        onNotice("Object updated.");
      }
      setEditing(false);
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteObject() {
    setBusy(true);
    onError("");
    try {
      await api.deleteObject(obj.id);
      setConfirmDelete(false);
      onNotice(
        `"${obj.title ?? "Untitled"}" permanently deleted. The object, its media and its records have been removed from the archive.`
      );
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not delete this object.");
    } finally {
      setBusy(false);
    }
  }

  async function submitForReview() {
    setBusy(true);
    onError("");
    try {
      await api.setStatus(obj.id, "processing");
      onNotice("Submitted for review. Reviewers can now verify it.");
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not submit for review.");
    } finally {
      setBusy(false);
    }
  }

  async function publishToArchive() {
    setBusy(true);
    onError("");
    try {
      await api.publish(obj.id);
      onNotice("Published to the public archive.");
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not publish.");
    } finally {
      setBusy(false);
    }
  }

  async function restrictFromArchive() {
    setBusy(true);
    onError("");
    try {
      await api.setStatus(obj.id, "restricted");
      setConfirmRestrict(false);
      onNotice("Removed from the public archive (restricted). You can publish again any time.");
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not restrict this object.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(field: PermissionField) {
    if (!perms) return;
    if (field === "public_access" && !perms.public_access) {
      onError("Granting public access needs the creator key — use the key box below.");
      return;
    }
    setBusy(true);
    onError("");
    try {
      const next = await api.setPermissions(obj.id, { [field]: !perms[field] });
      setPerms(next);
      onNotice(field === "public_access" ? "Public access revoked." : `${field.replaceAll("_", " ")} updated.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Permission update failed");
    } finally {
      setBusy(false);
    }
  }

  async function grantPublic() {
    if (!pubKey.trim()) {
      onError("Enter the creator key to grant public access.");
      return;
    }
    setBusy(true);
    onError("");
    try {
      const next = await api.setPermissions(obj.id, { public_access: true }, pubKey.trim());
      setPerms(next);
      setPubKey("");
      onNotice("Public access granted. The community is now visible in the archive.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not grant public access.");
    } finally {
      setBusy(false);
    }
  }

  async function requestKey() {
    setBusy(true);
    onError("");
    try {
      const req = await api.requestCreatorKey(obj.id);
      setKeyReq(req.status);
      onNotice(
        "Your key request has been sent to the PearlEcho Administrator. The key will be emailed to your registered address."
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not request the creator key.");
    } finally {
      setBusy(false);
    }
  }

  async function addConsent() {
    if (!party.trim()) return;
    setBusy(true);
    onError("");
    try {
      await api.createConsent(obj.id, { consenting_party: party.trim(), consent_type: consentType });
      setParty("");
      onNotice("Consent recorded.");
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not record consent.");
    } finally {
      setBusy(false);
    }
  }

  async function showCheck() {
    setBusy(true);
    onError("");
    try {
      const res = await api.publishCheck(obj.id);
      setCheck(res.requirements);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not load the checklist.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/object/${obj.id}`}
              className="font-serif text-lg font-bold text-brand-dark hover:underline"
            >
              {obj.title ?? "Untitled"}
            </Link>
            <StatusBadge status={obj.status} />
          </div>
          <p className="mt-1 font-mono text-xs text-muted-soft">
            {obj.object_code} · {humanize(obj.object_type)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {obj.status !== "withdrawn" && (
            <>
              <button
                onClick={() => setEditing((v) => !v)}
                className="btn btn-secondary btn-sm"
              >
                <PencilIcon className="h-3.5 w-3.5" />
                {editing ? "Cancel" : "Edit"}
              </button>
              {confirmDelete ? (
                <span className="flex flex-wrap items-center gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-1.5 text-xs">
                  <span className="font-medium text-danger">Permanently delete? This cannot be undone.</span>
                  <button
                    onClick={() => void deleteObject()}
                    disabled={busy}
                    className="rounded-lg bg-red-700 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-red-800 disabled:opacity-50"
                  >
                    Yes, delete
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    disabled={busy}
                    className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium text-muted hover:bg-surface-muted"
                  >
                    No
                  </button>
                </span>
              ) : (
                <button onClick={() => setConfirmDelete(true)} className="btn btn-danger btn-sm">
                  <TrashIcon className="h-3.5 w-3.5" />
                  Delete
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {editing && (
        <div className="mt-5 rounded-xl border border-brand/20 bg-brand-soft/50 p-4 sm:p-5">
          <p className="section-label">Edit object</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="field-label md:col-span-2">
              Title
              <input
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                className="input mt-1.5"
              />
            </label>
            <label className="field-label md:col-span-2">
              Description
              <textarea
                value={draft.description}
                onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                rows={3}
                className="textarea mt-1.5"
              />
            </label>
            <label className="field-label">
              Language
              <select
                value={draft.original_language_id}
                onChange={(e) => setDraft((d) => ({ ...d, original_language_id: e.target.value }))}
                className="select mt-1.5"
              >
                {background.languages.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Place
              <select
                value={draft.place_id}
                onChange={(e) => setDraft((d) => ({ ...d, place_id: e.target.value }))}
                className="select mt-1.5"
              >
                {background.places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label md:col-span-2">
              Community
              <select
                value={draft.community_id}
                onChange={(e) => setDraft((d) => ({ ...d, community_id: e.target.value }))}
                className="select mt-1.5"
              >
                {background.communities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={() => void saveEdit()} disabled={busy} className="btn btn-primary btn-sm">
              Save changes
            </button>
            <button
              onClick={() => setEditing(false)}
              disabled={busy}
              className="btn btn-secondary btn-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div>
          <p className="section-label mb-2">Permissions</p>
          <div className="space-y-2 rounded-xl border border-line bg-surface-muted/60 p-3.5">
            {PERM_FIELDS.map(({ key, label }) => (
              <label key={key} className="flex items-start gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={perms?.[key] ?? false}
                  disabled={busy}
                  onChange={() => void toggle(key)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-line-strong"
                />
                <span>
                  {label}
                  {key === "public_access" && !perms?.public_access && (
                    <span className="ml-2 text-xs text-warning">needs creator key</span>
                  )}
                </span>
              </label>
            ))}
          </div>
          {!perms?.public_access && (
            <div className="mt-3 space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <KeyIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-soft" />
                  <input
                    value={pubKey}
                    onChange={(e) => setPubKey(e.target.value)}
                    placeholder="Creator key"
                    aria-label="Creator key"
                    className="input pl-9 font-mono text-xs"
                  />
                </div>
                <button
                  onClick={() => void grantPublic()}
                  disabled={busy || !pubKey.trim()}
                  className="btn btn-primary btn-sm shrink-0"
                >
                  Grant public
                </button>
              </div>
              <p className="text-xs text-muted">
                Lost your key? It is stored safely with the PearlEcho Administrator.
              </p>
              {keyReq ? (
                <p className="alert-warning text-xs">
                  {keyReq === "sent"
                    ? "Your key has been emailed to your registered address."
                    : keyReq === "declined"
                      ? "Your key request was declined by the administrator."
                      : "Key request submitted. The administrator will email your key to your registered address."}
                </p>
              ) : (
                <button
                  onClick={() => void requestKey()}
                  disabled={busy}
                  className="link text-xs disabled:opacity-50"
                >
                  Request my creator key from the administrator →
                </button>
              )}
            </div>
          )}
        </div>

        <div>
          <p className="section-label mb-2">Consents ({obj.consents.length})</p>
          <ul className="mb-3 space-y-1.5 text-sm">
            {obj.consents.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-surface-muted px-3 py-2"
              >
                <span className="truncate text-foreground">{c.consenting_party}</span>
                <span className="badge-neutral shrink-0">{humanize(c.consent_type)}</span>
              </li>
            ))}
            {obj.consents.length === 0 && (
              <li className="rounded-lg border border-dashed border-line-strong px-3 py-2 text-xs text-muted">
                No consents recorded yet.
              </li>
            )}
          </ul>
          <div className="flex flex-wrap gap-2">
            <input
              value={party}
              onChange={(e) => setParty(e.target.value)}
              placeholder="Consenting party"
              aria-label="Consenting party"
              className="input min-w-0 flex-1 basis-full sm:basis-auto"
            />
            <select
              value={consentType}
              onChange={(e) => setConsentType(e.target.value)}
              aria-label="Consent type"
              className="select w-auto flex-1 sm:flex-none"
            >
              {CONSENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {humanize(t)}
                </option>
              ))}
            </select>
            <button
              onClick={() => void addConsent()}
              disabled={busy || !party.trim()}
              className="btn btn-primary btn-sm shrink-0"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
        <button
          onClick={() => void showCheck()}
          disabled={busy}
          className="link text-sm disabled:opacity-50"
        >
          Publication checklist
        </button>
        {obj.status === "draft" && (
          <button
            onClick={() => void submitForReview()}
            disabled={busy}
            className="btn btn-primary btn-sm"
          >
            Submit for review
          </button>
        )}
        {(obj.status === "processing" || obj.status === "review") && (
          <span className="badge-warning">In the review queue</span>
        )}
        {obj.status === "verified" && (
          <button
            onClick={() => void publishToArchive()}
            disabled={busy}
            className="btn btn-primary btn-sm"
          >
            Publish to public archive
          </button>
        )}
        {obj.status === "published" &&
          (confirmRestrict ? (
            <span className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/30 bg-warning-soft px-3 py-1.5 text-xs">
              <span className="font-medium text-warning">Remove from the public archive?</span>
              <button
                onClick={() => void restrictFromArchive()}
                disabled={busy}
                className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                Yes
              </button>
              <button
                onClick={() => setConfirmRestrict(false)}
                disabled={busy}
                className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium text-muted hover:bg-surface-muted"
              >
                No
              </button>
            </span>
          ) : (
            <button
              onClick={() => setConfirmRestrict(true)}
              className="btn btn-warning btn-sm"
            >
              Remove from archive
            </button>
          ))}
        {check && (
          <div className="mt-1 w-full space-y-1.5 rounded-xl bg-surface-muted p-3.5">
            {check.map((r) => (
              <p key={r.requirement} className="flex items-center gap-2 text-sm">
                <span
                  className={`flex h-4 w-4 items-center justify-center ${
                    r.satisfied ? "text-success" : "text-muted-soft"
                  }`}
                >
                  {r.satisfied ? <CheckIcon className="h-3.5 w-3.5" /> : "•"}
                </span>
                <span className={r.satisfied ? "text-foreground" : "text-muted"}>{r.label}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}