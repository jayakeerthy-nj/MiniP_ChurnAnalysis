import React from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

export const WatchlistSearchInput = ({
  value,
  onChange,
  placeholder = "Filter watchlist by name, ID, or city...",
  className = ""
}) => (
  <div className={`relative ${className}`}>
    <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-surface-subtle border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-neutral-600 font-mono"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange("")}
        aria-label="Clear watchlist filter"
        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
      >
        <X className="w-3 h-3" />
      </button>
    )}
  </div>
);

export const WatchlistPaginationBar = ({
  page,
  totalPages,
  totalFiltered,
  shownCount,
  onPageChange
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
    <span>
      Showing {shownCount} of {totalFiltered} accounts
    </span>
    {totalPages > 1 && (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous watchlist page"
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border bg-surface-subtle text-foreground hover:border-neutral-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="w-3 h-3" />
          <span>Prev</span>
        </button>
        <span className="px-2 text-neutral-300 tabular-nums">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Next watchlist page"
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border bg-surface-subtle text-foreground hover:border-neutral-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <span>Next</span>
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>
    )}
  </div>
);
