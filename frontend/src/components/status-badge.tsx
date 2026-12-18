const STATUS_STYLES: Record<string, string> = {
  draft: "badge-neutral",
  processing: "badge-info",
  review: "badge-warning",
  verified: "badge-success",
  published: "badge-success",
  restricted: "badge-neutral",
  withdrawn: "badge-danger",
  archived: "badge-neutral",
};

export default function StatusBadge({
  status,
  className = "",
}: {
  status: string;
  className?: string;
}) {
  return (
    <span className={`${STATUS_STYLES[status] ?? "badge-neutral"} capitalize ${className}`}>
      {status}
    </span>
  );
}

const VERIFICATION_STYLES: Record<string, string> = {
  unverified: "badge-neutral",
  ai_processed: "badge-info",
  pending_review: "badge-warning",
  human_reviewed: "badge-success",
  verified: "badge-success",
};

export function VerificationBadge({
  status,
  className = "",
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      className={`${VERIFICATION_STYLES[status] ?? "badge-neutral"} capitalize ${className}`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
