"use client";

import { useEffect, useRef, useState } from "react";

import {
  CircleCheckIcon,
  MicIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
  TrashIcon,
} from "@/components/icons";

interface RecorderProps {
  onRecorded: (file: File | null) => void;
}

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
];

function pickMime(): { mime: string; ext: string } {
  for (const mime of MIME_CANDIDATES) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime)) {
      return { mime, ext: mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm" };
    }
  }
  return { mime: "", ext: "webm" };
}

export default function Recorder({ onRecorded }: RecorderProps) {
  const [supported] = useState(() => typeof MediaRecorder !== "undefined");
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [starting, setStarting] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  function startTimer() {
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
  }

  async function start() {
    setStarting(true);
    setError(null);
    setPermissionDenied(false);
    setDone(false);
    setAudioUrl(null);
    chunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const { mime } = pickMime();
      const rec = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const { ext } = pickMime();
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        const file = new File([blob], `pearlecho-recording-${Date.now()}.${ext}`, {
          type: rec.mimeType || "audio/webm",
        });
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setDone(true);
        onRecorded(file);
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
      };
      rec.start();
      setRecording(true);
      startTimer();
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setPermissionDenied(true);
        setError("Microphone access was denied. Allow the mic in your browser, then try again.");
      } else {
        setError("Could not access the microphone.");
      }
      setRecording(false);
    } finally {
      setStarting(false);
    }
  }

  function pause() {
    recorderRef.current?.pause();
    setPaused(true);
  }

  function resume() {
    recorderRef.current?.resume();
    setPaused(false);
  }

  function stop() {
    recorderRef.current?.stop();
    setRecording(false);
    setPaused(false);
  }

  function discard() {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setDone(false);
    setElapsed(0);
    onRecorded(null);
  }

  function format(s: number) {
    const m = Math.floor(s / 60)
      .toString()
      .padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  }

  if (!supported) {
    return (
      <p className="alert-warning flex items-start gap-2.5">
        <MicIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Live recording is not supported in this browser. Please upload an audio file instead.
        </span>
      </p>
    );
  }

  if (!recording && !done) {
    return (
      <div className="rounded-xl border border-dashed border-line-strong bg-surface-muted/40 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-dark">
              <MicIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">Record in your browser</p>
              <p className="mt-0.5 max-w-md text-xs leading-relaxed text-muted">
                Find a quiet space and speak or sing clearly. You can listen back before attaching
                the recording — nothing is uploaded until you save the object.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={start}
            disabled={starting}
            className="btn btn-primary shrink-0"
          >
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-full bg-brand-contrast ${
                starting ? "animate-pulse" : ""
              }`}
            />
            {starting ? "Requesting microphone..." : "Start recording"}
          </button>
        </div>
        {error && (
          <p role="alert" className="alert-error mt-3">
            {error}
          </p>
        )}
        {permissionDenied && (
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Tip: click the padlock icon in your browser&apos;s address bar to re-enable the
            microphone for this site.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-surface-muted/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span
          aria-hidden="true"
          className={`relative flex h-3 w-3 shrink-0 ${
            recording && !paused
              ? "rounded-full bg-rose-500"
              : recording && paused
                ? "rounded-full bg-warning"
                : "rounded-full bg-success"
          }`}
        >
          {recording && !paused && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-70" />
          )}
        </span>
        <span className="font-mono text-xl font-semibold tabular-nums text-foreground">
          {format(elapsed)}
        </span>
        <span
          aria-live="polite"
          className={
            recording && !paused
              ? "badge-danger"
              : recording && paused
                ? "badge-warning"
                : "badge-success"
          }
        >
          {recording ? (paused ? "Paused" : "Recording…") : "Recording captured"}
        </span>
      </div>

      {audioUrl && <audio controls src={audioUrl} className="mt-4 w-full" />}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {recording ? (
          <>
            {paused ? (
              <button type="button" onClick={resume} className="btn btn-primary">
                <PlayIcon className="h-4 w-4" />
                Resume
              </button>
            ) : (
              <button type="button" onClick={pause} className="btn btn-secondary">
                <PauseIcon className="h-4 w-4" />
                Pause
              </button>
            )}
            <button type="button" onClick={stop} className="btn btn-danger">
              <StopIcon className="h-4 w-4" />
              Stop
            </button>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5 text-sm font-medium text-success">
              <CircleCheckIcon className="h-4 w-4" />
              Ready to attach
            </span>
            <button type="button" onClick={discard} className="btn btn-secondary btn-sm">
              <TrashIcon className="h-3.5 w-3.5" />
              Discard
            </button>
          </>
        )}
      </div>
    </div>
  );
}
