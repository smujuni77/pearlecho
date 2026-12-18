import Link from "next/link";

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-contrast shadow-sm ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor">
        <circle cx="6" cy="12" r="1.8" fill="currentColor" stroke="none" />
        <path
          d="M9.5 8.2a5.4 5.4 0 0 1 0 7.6M13 5.4a9.4 9.4 0 0 1 0 13.2M16.5 2.8a13.2 13.2 0 0 1 0 18.4"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function Brand({
  subtitle = true,
  href = "/",
}: {
  subtitle?: boolean;
  href?: string;
}) {
  return (
    <Link href={href} className="group flex items-center gap-2.5">
      <BrandMark className="transition group-hover:scale-105" />
      <span className="flex flex-col leading-none">
        <span className="font-serif text-lg font-bold tracking-tight text-brand-dark">
          PearlEcho
        </span>
        {subtitle && (
          <span className="mt-1 hidden text-[10px] font-medium uppercase tracking-[0.16em] text-muted sm:block">
            The Living Memory of Uganda
          </span>
        )}
      </span>
    </Link>
  );
}
