import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationControlsProps {
  pageNumber: number; // 0-based
  totalPages: number;
  totalElements: number;
  getPageHref: (pageNo: number) => string;
}

export function PaginationControls({
  pageNumber,
  totalPages,
  totalElements,
  getPageHref,
}: PaginationControlsProps) {
  if (totalPages <= 1) return null;

  const hasPrev = pageNumber > 0;
  const hasNext = pageNumber < totalPages - 1;

  // Compact window of up to 5 page numbers around current page
  const start = Math.max(0, Math.min(pageNumber - 2, totalPages - 5));
  const end = Math.min(totalPages - 1, start + 4);
  const pages: number[] = [];
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  return (
    <nav
      aria-label="Catalog pagination"
      className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-6 sm:flex-row"
    >
      <p className="text-sm text-slate-700">
        Page <span className="font-semibold text-slate-950">{pageNumber + 1}</span>{" "}
        of <span className="font-semibold text-slate-950">{totalPages}</span>{" "}
        <span className="text-slate-600">({totalElements} total items)</span>
      </p>

      <div className="flex items-center gap-1.5">
        {hasPrev ? (
          <Link
            href={getPageHref(pageNumber - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </Link>
        ) : (
          <span className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </span>
        )}

        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((p) => {
            const isCurrent = p === pageNumber;
            return (
              <Link
                key={p}
                href={getPageHref(p)}
                aria-current={isCurrent ? "page" : undefined}
                className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors ${
                  isCurrent
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                {p + 1}
              </Link>
            );
          })}
        </div>

        {hasNext ? (
          <Link
            href={getPageHref(pageNumber + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <span className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400">
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </nav>
  );
}
