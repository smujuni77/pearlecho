"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  ChevronDownIcon,
  ClockIcon,
  KeyIcon,
  LayersIcon,
  LockIcon,
  SearchIcon,
  UsersIcon,
} from "@/components/icons";
import StatusBadge from "@/components/status-badge";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { humanize } from "@/lib/labels";
import type {
  AdminObject,
  AdminUser,
  CreatorKey,
  CreatorKeyRequest,
} from "@/lib/types";

type Tab = "users" | "objects" | "keys" | "requests";

export default function AdminPage() {
  const { user, isAdmin, loading } = useAuth();
  const [tab, setTab] = useState<Tab>("users");

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [objects, setObjects] = useState<AdminObject[]>([]);
  const [keys, setKeys] = useState<CreatorKey[]>([]);
  const [requests, setRequests] = useState<CreatorKeyRequest[]>([]);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    let alive = true;
    api.admin
      .users()
      .then((res) => {
        if (alive) setUsers(res.items);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : "Could not load users.");
      })
      .finally(() => {
        if (alive) setUsersLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    let alive = true;
    if (tab === "objects") {
      api.admin
        .objects(search ? { q: search } : {})
        .then((res) => {
          if (alive) setObjects(res.items);
        })
        .catch((err) => {
          if (alive) setError(err instanceof Error ? err.message : "Could not load objects.");
        });
    }
    if (tab === "keys") {
      api.admin
        .creatorKeys()
        .then((res) => {
          if (alive) setKeys(res);
        })
        .catch((err) => {
          if (alive) setError(err instanceof Error ? err.message : "Could not load creator keys.");
        });
    }
    if (tab === "requests") {
      api.admin
        .keyRequests()
        .then((res) => {
          if (alive) setRequests(res);
        })
        .catch((err) => {
          if (alive) setError(err instanceof Error ? err.message : "Could not load key requests.");
        });
    }
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, tab]);

  async function searchObjects() {
    setBusy(true);
    setError("");
    try {
      const res = await api.admin.objects(search ? { q: search } : {});
      setObjects(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load objects.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshUsers() {
    try {
      const res = await api.admin.users();
      setUsers(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load users.");
    }
  }

  async function refreshObjects() {
    try {
      const res = await api.admin.objects(search ? { q: search } : {});
      setObjects(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load objects.");
    }
  }

  async function deleteObject(obj: AdminObject) {
    setBusy(true);
    setError("");
    try {
      const res = await api.admin.deleteObject(obj.id);
      setNotice(res.detail);
      if (tab === "users") {
        await refreshUsers();
      } else {
        await refreshObjects();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the object.");
    } finally {
      setBusy(false);
    }
  }

  async function issueKey(req: CreatorKeyRequest) {
    setBusy(true);
    setError("");
    try {
      await api.admin.issueKey(req.id);
      setNotice(`Creator key emailed to ${req.user_email}.`);
      const res = await api.admin.keyRequests();
      setRequests(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not issue the key.");
    } finally {
      setBusy(false);
    }
  }

  async function declineKey(req: CreatorKeyRequest) {
    setBusy(true);
    setError("");
    try {
      await api.admin.declineKey(req.id);
      setNotice(`Key request from ${req.user_email} declined.`);
      const res = await api.admin.keyRequests();
      setRequests(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not decline the request.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-24">
        <div className="skeleton mx-auto h-9 w-56" />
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
          <h1 className="mt-5 font-serif text-3xl font-bold text-brand-dark">Admin console</h1>
          <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted">
            Sign in to access the PearlEcho administration console.
          </p>
          <Link href="/login" className="btn btn-primary mt-7">
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container-page py-16 sm:py-24">
        <div className="card mx-auto max-w-xl p-8 text-center sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-dark">
            <LockIcon className="h-7 w-7" />
          </span>
          <h1 className="mt-5 font-serif text-3xl font-bold text-brand-dark">Admin only</h1>
          <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted">
            This console is reserved for the PearlEcho Administrator. You do not have access.
          </p>
          <Link href="/" className="btn btn-primary mt-7">
            Back home
          </Link>
        </div>
      </div>
    );
  }

  const tabs: {
    id: Tab;
    label: string;
    count: number;
    icon: typeof UsersIcon;
  }[] = [
    { id: "users", label: "Users", count: users.length, icon: UsersIcon },
    { id: "objects", label: "Objects", count: objects.length, icon: LayersIcon },
    { id: "keys", label: "Creator keys", count: keys.length, icon: KeyIcon },
    { id: "requests", label: "Key requests", count: requests.length, icon: ClockIcon },
  ];

  return (
    <div>
      <section className="hero-surface border-b border-line">
        <div className="container-page py-9 sm:py-11">
          <p className="eyebrow">Administration</p>
          <h1 className="page-title mt-2">Admin console</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">
            Manage accounts, moderate the archive, and handle creator-key recovery requests.
          </p>
        </div>
      </section>

      <div className="container-page py-8">
        {notice && (
          <p role="status" className="alert-success mb-5">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="alert-error mb-5">
            {error}
          </p>
        )}

        <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-2xl border border-line bg-surface p-1.5 shadow-card md:flex">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  setNotice(null);
                  setError(null);
                }}
                aria-current={tab === t.id ? "page" : undefined}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition md:flex-1 ${
                  tab === t.id
                    ? "bg-brand text-brand-contrast shadow-sm"
                    : "text-muted hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                <Icon className="hidden h-4 w-4 sm:block" />
                <span>{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                    tab === t.id ? "bg-black/15" : "bg-surface-muted text-muted"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {tab === "users" && (
          <section className="space-y-3">
            {usersLoading &&
              [0, 1, 2].map((i) => <div key={i} className="skeleton h-24 w-full rounded-2xl" />)}

            {!usersLoading &&
              users.map((u) => {
                const name = u.display_name ?? u.email;
                const initial = name.trim().charAt(0).toUpperCase();
                const isOpen = expanded === u.id;
                return (
                  <div key={u.id} className="card overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : u.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-surface-muted/50 sm:p-5"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-semibold text-brand-dark">
                          {initial}
                        </span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold text-foreground">
                            <span>{name}</span>
                            <span className="font-mono text-xs font-normal text-muted-soft">
                              {u.email}
                            </span>
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                            <span className="badge-neutral capitalize">{humanize(u.role)}</span>
                            <span>Joined {new Date(u.created_at).toLocaleDateString()}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {u.object_count} object{u.object_count === 1 ? "" : "s"}
                            </span>
                          </div>
                        </div>
                      </div>
                      <ChevronDownIcon
                        className={`h-5 w-5 shrink-0 text-muted-soft transition ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="space-y-2 border-t border-line bg-surface-muted/40 p-4 sm:p-5">
                        {u.objects.length === 0 ? (
                          <p className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-sm text-muted">
                            This user has no objects.
                          </p>
                        ) : (
                          u.objects.map((o) => (
                            <ObjectRow key={o.id} obj={o} onDelete={deleteObject} busy={busy} />
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            {!usersLoading && users.length === 0 && (
              <p className="card-muted px-6 py-10 text-center text-sm text-muted">No users yet.</p>
            )}
          </section>
        )}

        {tab === "objects" && (
          <section>
            <div className="card mb-4 flex flex-col gap-2 p-4 sm:flex-row">
              <div className="relative flex-1">
                <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-soft" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !busy) void searchObjects();
                  }}
                  placeholder="Search by title or object code..."
                  aria-label="Search objects"
                  className="input pl-10"
                />
              </div>
              <button
                onClick={() => void searchObjects()}
                disabled={busy}
                className="btn btn-primary shrink-0"
              >
                <SearchIcon className="h-4 w-4" />
                Search
              </button>
            </div>
            <div className="space-y-2">
              {objects.map((o) => (
                <ObjectRow key={o.id} obj={o} onDelete={deleteObject} busy={busy} />
              ))}
              {objects.length === 0 && (
                <p className="card-muted px-6 py-10 text-center text-sm text-muted">
                  No objects found.
                </p>
              )}
            </div>
          </section>
        )}

        {tab === "keys" && (
          <section>
            <p className="alert-info mb-4 flex items-start gap-2">
              <KeyIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                The escrow ledger records an encrypted copy of every creator key for recovery.
                Keys are never displayed here: issuing a request emails the key directly to the
                contributor&apos;s registered address.
              </span>
            </p>
            <div className="card overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-muted text-xs uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Object</th>
                    <th className="px-4 py-3 font-semibold">Creator</th>
                    <th className="px-4 py-3 font-semibold">Escrowed</th>
                    <th className="px-4 py-3 font-semibold">Last issued</th>
                  </tr>
                </thead>
                <tbody>
                  {keys.map((k) => (
                    <tr key={k.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3">
                        <Link
                          href={`/object/${k.cultural_object_id}`}
                          className="font-medium text-foreground hover:text-brand-dark hover:underline"
                        >
                          {k.object_title ?? "Untitled"}
                        </Link>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-soft">
                          {k.object_code}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-muted">{k.user_email ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                        {new Date(k.created_at).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                        {k.last_issued_at ? new Date(k.last_issued_at).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                  {keys.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-sm text-muted">
                        No keys escrowed yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "requests" && (
          <section className="space-y-3">
            {requests.map((r) => (
              <div key={r.id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-foreground">{r.user_email}</p>
                      <span
                        className={`${
                          r.status === "sent"
                            ? "badge-success"
                            : r.status === "declined"
                              ? "badge-danger"
                              : "badge-warning"
                        } capitalize`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-muted">
                      <span className="font-mono text-xs text-muted-soft">{r.object_code}</span>{" "}
                      · {r.object_title ?? "Untitled"}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-soft">
                      <ClockIcon className="h-3.5 w-3.5" />
                      Requested {new Date(r.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => void issueKey(r)}
                      disabled={busy}
                      className="btn btn-primary btn-sm"
                    >
                      <KeyIcon className="h-3.5 w-3.5" />
                      Email key
                    </button>
                    <button
                      onClick={() => void declineKey(r)}
                      disabled={busy || r.status !== "pending"}
                      className="btn btn-danger btn-sm"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {requests.length === 0 && (
              <p className="card-muted px-6 py-10 text-center text-sm text-muted">
                No pending creator-key requests.
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function ObjectRow({
  obj,
  onDelete,
  busy,
}: {
  obj: AdminObject;
  onDelete: (obj: AdminObject) => void;
  busy: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
      <div className="min-w-0">
        <Link
          href={`/object/${obj.id}`}
          className="font-medium text-foreground hover:text-brand-dark hover:underline"
        >
          {obj.title ?? "Untitled"}
        </Link>
        <p className="mt-0.5 font-mono text-[11px] text-muted-soft">
          {obj.object_code} · {humanize(obj.object_type)}
        </p>
        {obj.user_email && <p className="mt-0.5 text-xs text-muted">by {obj.user_email}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={obj.status} />
        {confirming ? (
          <span className="flex flex-wrap items-center gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-1.5 text-xs">
            <span className="font-medium text-danger">Delete permanently?</span>
            <button
              onClick={() => onDelete(obj)}
              disabled={busy}
              className="rounded-lg bg-red-700 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-red-800 disabled:opacity-50"
            >
              Yes
            </button>
            <button
              onClick={() => setConfirming(false)}
              disabled={busy}
              className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium text-muted hover:bg-surface-muted"
            >
              No
            </button>
          </span>
        ) : (
          <button
            onClick={() => setConfirming(true)}
            disabled={busy}
            className="btn btn-danger btn-sm"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}
