"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ArrowRightIcon,
  CheckIcon,
  CircleCheckIcon,
  KeyIcon,
  LockIcon,
  MicIcon,
  ShieldCheckIcon,
  UploadIcon,
} from "@/components/icons";
import Recorder from "@/components/recorder";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Language, Community, Place, ObjectType } from "@/lib/types";

const TYPES: { value: ObjectType; label: string }[] = [
  { value: "story", label: "Story" },
  { value: "song", label: "Song" },
  { value: "riddle", label: "Riddle" },
  { value: "proverb", label: "Proverb" },
  { value: "poem", label: "Poem" },
  { value: "oral_history", label: "Oral history" },
  { value: "personal_memory", label: "Personal memory" },
  { value: "other", label: "Other" },
];

export default function RecordPage() {
  const { user, loading } = useAuth();
  const [languages, setLanguages] = useState<Language[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);

  const [type, setType] = useState<ObjectType>("story");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [languageId, setLanguageId] = useState("");
  const [communityId, setCommunityId] = useState("");
  const [placeId, setPlaceId] = useState("");
  const [source, setSource] = useState<"record" | "upload">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [translation, setTranslation] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    objectCode: string;
    objectId: string;
    creatorKey: string;
  } | null>(null);

  useEffect(() => {
    api.languages().then(setLanguages).catch(() => {});
    api.communities().then(setCommunities).catch(() => {});
    api.places().then(setPlaces).catch(() => {});
  }, []);

  const backgroundLanguageIds = new Set(user?.languages.map((l) => l.id) ?? []);
  const backgroundPlaceIds = new Set(user?.places.map((p) => p.id) ?? []);
  const backgroundCommunityIds = new Set(user?.communities.map((c) => c.id) ?? []);
  const visibleLanguages = languages.filter(
    (l) => backgroundLanguageIds.has(l.id) && l.iso_639_3 !== "eng" && l.iso_639_3 !== "swa"
  );
  const visibleCommunities = communities.filter((c) => backgroundCommunityIds.has(c.id));
  const visiblePlaces = places.filter((p) => backgroundPlaceIds.has(p.id));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const obj = await api.createObject({
        object_type: type,
        title: title || undefined,
        description: description || undefined,
        original_language_id: languageId || undefined,
        community_id: communityId || undefined,
        place_id: placeId || undefined,
      });

      if (file) {
        await api.uploadMedia(obj.id, file);
      }
      if (transcript.trim()) {
        await api.createTranscription(obj.id, {
          text: transcript.trim(),
          language_id: languageId || undefined,
          verification_status: "ai_processed",
        });
      }
      if (translation.trim()) {
        const eng = languages.find((l) => l.iso_639_3 === "eng");
        await api.createTranslation(obj.id, {
          text: translation.trim(),
          source_language_id: languageId || undefined,
          target_language_id: eng?.id,
        });
      }
      // Default consent + permissions for a community contribution.
      await api.createConsent(obj.id, {
        consenting_party: "Community contributor",
        consent_type: "preservation",
      });

      // Move the submission into the review pipeline (media upload already
      // advances draft → processing; this covers text-only contributions too).
      await api.setStatus(obj.id, "processing");

      // The plaintext key is shown here once. The server also sets an
      // HttpOnly, object-scoped creator-key cookie for this browser.
      setResult({
        objectCode: obj.object_code,
        objectId: obj.id,
        creatorKey: obj.creator_key,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-24">
        <div className="skeleton mx-auto h-9 w-64" />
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
            Sign in to record
          </h1>
          <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted">
            Recording a story creates a permanent Cultural Object with provenance and consent.
            To keep the archive accountable, only signed-in members can record or submit
            material.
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

  if (result) {
    return (
      <div className="hero-surface border-b border-line">
        <div className="container-page py-14 sm:py-20">
          <div className="card mx-auto max-w-xl p-7 sm:p-10">
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success-soft text-success">
                <CircleCheckIcon className="h-8 w-8" />
              </span>
              <p className="eyebrow mt-5">Submission received</p>
              <h1 className="mt-2 font-serif text-3xl font-bold text-brand-dark">Preserved.</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Your contribution entered the archive with a permanent identity:
              </p>
              <p className="mt-4 rounded-xl border border-line bg-surface-muted px-4 py-3 font-mono text-base font-semibold text-brand-dark">
                {result.objectCode}
              </p>
            </div>

            <div className="alert-warning mt-6 text-left">
              <p className="flex items-center gap-2 font-semibold">
                <KeyIcon className="h-4 w-4" />
                Your creator key — save this now
              </p>
              <p className="mt-2 break-all rounded-lg border border-warning/20 bg-surface px-3 py-2 font-mono text-sm text-foreground">
                {result.creatorKey}
              </p>
              <p className="mt-2 text-xs leading-relaxed">
                Only the holder of this key can grant public access to this story. This browser
                keeps a secure, object-scoped cookie so you can manage it without saving the key.
                The Administrator holds an encrypted copy — if you lose it, request recovery and
                it will be emailed to your registered address.
              </p>
            </div>

            <p className="mt-4 text-center text-sm leading-relaxed text-muted">
              The original recording is never altered. You can add further transcriptions,
              translations and permissions from the object page. Your submission is now in the
              review pipeline.
            </p>

            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href={`/object/${result.objectId}`} className="btn btn-primary">
                Open the Cultural Object
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link href="/account" className="btn btn-secondary">
                Go to your account
              </Link>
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
          <p className="eyebrow">Contribute to the archive</p>
          <h1 className="page-title mt-2">Tell us what you remember</h1>
          <p className="mt-3 max-w-2xl leading-relaxed text-muted">
            Every contribution is preserved as a Cultural Object with provenance and consent
            recorded from the very first step.
          </p>
        </div>
      </section>

      <div className="container-page grid gap-6 py-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Story details */}
          <section className="card p-5 sm:p-6">
            <h2 className="section-title text-xl">1 · The story</h2>
            <p className="mt-1 text-sm text-muted">A few details so the archive can identify it.</p>

            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
                <div>
                  <label htmlFor="record-type" className="field-label">
                    What are you recording?
                  </label>
                  <select
                    id="record-type"
                    value={type}
                    onChange={(e) => setType(e.target.value as ObjectType)}
                    className="select"
                  >
                    {TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="record-title" className="field-label">
                    Title
                  </label>
                  <input
                    id="record-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. The Hare and the Lion"
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="record-description" className="field-label">
                  About it
                </label>
                <textarea
                  id="record-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="When did you first hear it? From whom? Any context that matters."
                  className="textarea"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="record-language" className="field-label">
                    Language
                  </label>
                  <select
                    id="record-language"
                    value={languageId}
                    onChange={(e) => setLanguageId(e.target.value)}
                    className="select"
                  >
                    <option value="">Select...</option>
                    {visibleLanguages.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="record-community" className="field-label">
                    Community
                  </label>
                  <select
                    id="record-community"
                    value={communityId}
                    onChange={(e) => setCommunityId(e.target.value)}
                    className="select"
                  >
                    <option value="">Select...</option>
                    {visibleCommunities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="record-place" className="field-label">
                    Place
                  </label>
                  <select
                    id="record-place"
                    value={placeId}
                    onChange={(e) => setPlaceId(e.target.value)}
                    className="select"
                  >
                    <option value="">Select...</option>
                    {visiblePlaces.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {(visibleLanguages.length === 0 ||
                visibleCommunities.length === 0 ||
                visiblePlaces.length === 0) && (
                <p className="field-hint">
                  Some options are missing because they are not in your cultural background. You
                  can still submit, or update your profile later.
                </p>
              )}
            </div>
          </section>

          {/* Recording */}
          <section className="card p-5 sm:p-6">
            <h2 className="section-title text-xl">2 · Recording</h2>
            <p className="mt-1 text-sm text-muted">
              Speak naturally, or upload an existing audio or video file. The original is kept
              untouched.
            </p>

            <div className="mt-5">
              <div
                role="group"
                aria-label="Recording source"
                className="mb-4 inline-flex rounded-xl border border-line bg-surface-muted p-1"
              >
                {(
                  [
                    { value: "upload", label: "Upload file", icon: UploadIcon },
                    { value: "record", label: "Record live", icon: MicIcon },
                  ] as const
                ).map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={source === value}
                    onClick={() => {
                      setSource(value);
                      setFile(null);
                    }}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                      source === value
                        ? "bg-surface text-brand-dark shadow-sm"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>

              {source === "record" ? (
                <Recorder onRecorded={setFile} />
              ) : (
                <div>
                  <label htmlFor="record-file" className="sr-only">
                    Upload audio or video file
                  </label>
                  <input
                    id="record-file"
                    type="file"
                    accept="audio/*,video/*"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="file-input"
                  />
                  <p className="field-hint">Audio or video. Up to 50 MB per file.</p>
                </div>
              )}
              {file && source === "upload" && (
                <p className="mt-2 inline-flex items-center gap-2 rounded-lg bg-success-soft px-3 py-1.5 text-xs font-medium text-success">
                  <CheckIcon className="h-3.5 w-3.5" />
                  Selected: {file.name}
                </p>
              )}
            </div>
          </section>

          {/* Words */}
          <section className="card p-5 sm:p-6">
            <h2 className="section-title text-xl">3 · The words</h2>
            <p className="mt-1 text-sm text-muted">
              Optional. Add a transcript or translation now, or let reviewers help later.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="record-transcript" className="field-label">
                  Transcript <span className="font-normal text-muted-soft">(original language)</span>
                </label>
                <textarea
                  id="record-transcript"
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={4}
                  placeholder="Paste or type the original-language text"
                  className="textarea"
                />
              </div>
              <div>
                <label htmlFor="record-translation" className="field-label">
                  Translation <span className="font-normal text-muted-soft">(English)</span>
                </label>
                <textarea
                  id="record-translation"
                  value={translation}
                  onChange={(e) => setTranslation(e.target.value)}
                  rows={4}
                  placeholder="English translation, if you have one"
                  className="textarea"
                />
              </div>
            </div>
          </section>

          {error && (
            <p role="alert" className="alert-error">
              {error}
            </p>
          )}

          <div className="card p-5 sm:p-6">
            <button type="submit" disabled={busy} className="btn btn-primary btn-lg w-full">
              {busy ? "Preserving..." : "Submit to archive"}
            </button>
            <p className="mt-3 text-center text-xs leading-relaxed text-muted">
              By submitting you consent to preservation. Further permissions (public access, AI
              use) can be configured on the object page.
            </p>
          </div>
        </form>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <h2 className="section-label">What happens next</h2>
            <ol className="mt-3 space-y-3 text-sm text-muted">
              {[
                "Your submission enters the processing pipeline.",
                "A human reviewer checks the transcript against the recording.",
                "Once verified and public access is granted, it can be published.",
              ].map((step, index) => (
                <li key={step} className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand-dark">
                    {index + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="card-muted p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-dark">
              <ShieldCheckIcon className="h-4 w-4 text-success" />
              Keep the original safe
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              PearlEcho stores your original recording immutably with a SHA-256 checksum. AI
              transcripts and translations are separate, reviewable layers — they never alter the
              source.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
