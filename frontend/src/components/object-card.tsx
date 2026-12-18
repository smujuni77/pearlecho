import Link from "next/link";

import { ArrowRightIcon, GlobeIcon, UsersIcon } from "@/components/icons";
import StatusBadge from "@/components/status-badge";
import { typeLabel } from "@/lib/labels";
import type { CulturalObject } from "@/lib/types";

export default function ObjectCard({ obj }: { obj: CulturalObject }) {
  const label = typeLabel(obj.object_type);
  return (
    <Link href={`/object/${obj.id}`} className="card card-hover group flex flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="badge-brand">{label}</span>
        <StatusBadge status={obj.status} />
      </div>

      <div className="mt-4 flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted font-serif text-lg font-bold text-brand-dark"
        >
          {label.charAt(0)}
        </span>
        <div className="min-w-0">
          <h3 className="font-serif text-lg font-semibold leading-snug text-foreground transition group-hover:text-brand-dark">
            {obj.title ?? "Untitled"}
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-muted-soft">{obj.object_code}</p>
        </div>
      </div>

      <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">
        {obj.description || "No description has been added yet."}
      </p>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          {obj.original_language && (
            <span className="inline-flex items-center gap-1">
              <GlobeIcon className="h-3.5 w-3.5" />
              {obj.original_language.name}
            </span>
          )}
          {obj.community && (
            <span className="inline-flex items-center gap-1">
              <UsersIcon className="h-3.5 w-3.5" />
              {obj.community.name}
            </span>
          )}
        </div>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-muted text-muted transition group-hover:bg-brand group-hover:text-brand-contrast">
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
