import { useEffect, useMemo, useState } from "react";

/**
 * Shared client-side search & pagination hook for risk watchlist tables.
 */
export function useWatchlistPagination(items = [], pageSize = 8) {
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const name = String(item.name || "").toLowerCase();
      const id = String(item.customerId || "").toLowerCase();
      const city = String(item.city || "").toLowerCase();
      return name.includes(q) || id.includes(q) || city.includes(q);
    });
  }, [items, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, items.length]);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePage, pageSize]);

  return {
    searchQuery,
    setSearchQuery,
    page: safePage,
    setPage,
    totalPages,
    totalFiltered: filteredItems.length,
    paginatedItems
  };
}
