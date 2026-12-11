'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

export type SortDirection = 'asc' | 'desc';
export type ExportFormat = 'csv' | 'excel';

export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => string | number | boolean | null | undefined;
}

export interface UseDataTableOptions<T extends { id: string }> {
  data: T[];
  initialSortKey?: string;
  initialSortDirection?: SortDirection;
  initialPageSize?: number;
  persistKey?: string;
  searchPredicate?: (row: T, query: string) => boolean;
  filterPredicate?: (row: T, filters: Record<string, string>) => boolean;
  sortValueGetter?: (row: T, key: string) => string | number;
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function useDataTable<T extends { id: string }>({
  data,
  initialSortKey = '',
  initialSortDirection = 'desc',
  initialPageSize = 10,
  persistKey,
  searchPredicate,
  filterPredicate,
  sortValueGetter,
}: UseDataTableOptions<T>) {
  const [sortKey, setSortKey] = useState<string>(initialSortKey);
  const [sortDirection, setSortDirection] = useState<SortDirection>(
    initialSortDirection
  );
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(initialPageSize);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Hydrate initial state from URL search params when persistKey is provided
  useEffect(() => {
    if (!persistKey || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const urlSort = params.get(`${persistKey}_sort`);
    const urlDir = params.get(`${persistKey}_dir`);
    const urlPage = Number(params.get(`${persistKey}_page`));
    const urlLimit = Number(params.get(`${persistKey}_limit`));
    const urlQuery = params.get(`${persistKey}_q`);

    if (urlSort) setSortKey(urlSort);
    if (urlDir === 'asc' || urlDir === 'desc') setSortDirection(urlDir);
    if (Number.isFinite(urlPage) && urlPage >= 1) setPage(urlPage);
    if (Number.isFinite(urlLimit) && [10, 25, 50, 100].includes(urlLimit)) {
      setLimit(urlLimit);
    }
    if (urlQuery) setSearchQuery(urlQuery);
  }, [persistKey]);

  // Persist active state back to URL search params
  useEffect(() => {
    if (!persistKey || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);

    if (sortKey) params.set(`${persistKey}_sort`, sortKey);
    else params.delete(`${persistKey}_sort`);

    params.set(`${persistKey}_dir`, sortDirection);
    params.set(`${persistKey}_page`, String(page));
    params.set(`${persistKey}_limit`, String(limit));

    if (searchQuery) params.set(`${persistKey}_q`, searchQuery);
    else params.delete(`${persistKey}_q`);

    const qs = params.toString();
    const nextUrl = qs
      ? `${window.location.pathname}?${qs}`
      : window.location.pathname;
    window.history.replaceState(null, '', nextUrl);
  }, [persistKey, sortKey, sortDirection, page, limit, searchQuery]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return data.filter((row) => {
      if (query) {
        if (searchPredicate) {
          if (!searchPredicate(row, query)) return false;
        } else {
          const text = JSON.stringify(row).toLowerCase();
          if (!text.includes(query)) return false;
        }
      }

      if (filterPredicate) {
        if (!filterPredicate(row, filters)) return false;
      } else {
        for (const [key, val] of Object.entries(filters)) {
          if (!val || val === 'ALL') continue;
          const recordVal = (row as Record<string, unknown>)[key];
          if (String(recordVal ?? '') !== val) return false;
        }
      }

      return true;
    });
  }, [data, searchQuery, filters, searchPredicate, filterPredicate]);

  const sortedRows = useMemo(() => {
    if (!sortKey) return filteredRows;
    const dir = sortDirection === 'asc' ? 1 : -1;

    return [...filteredRows].sort((a, b) => {
      const aVal = sortValueGetter
        ? sortValueGetter(a, sortKey)
        : (a as Record<string, unknown>)[sortKey];
      const bVal = sortValueGetter
        ? sortValueGetter(b, sortKey)
        : (b as Record<string, unknown>)[sortKey];

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * dir;
      }
      return String(aVal ?? '').localeCompare(String(bVal ?? '')) * dir;
    });
  }, [filteredRows, sortKey, sortDirection, sortValueGetter]);

  const totalCount = sortedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const safePage = Math.min(page, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * limit;
    return sortedRows.slice(start, start + limit);
  }, [sortedRows, safePage, limit]);

  const sort = useCallback(
    (column: string, direction?: SortDirection) => {
      if (direction) {
        setSortKey(column);
        setSortDirection(direction);
      } else if (sortKey === column) {
        setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortKey(column);
        setSortDirection('desc');
      }
      setPage(1);
    },
    [sortKey]
  );

  const filter = useCallback((column: string, value: string) => {
    setFilters((prev) => ({ ...prev, [column]: value }));
    setPage(1);
  }, []);

  const updateSearchQuery = useCallback((query: string) => {
    setSearchQuery(query);
    setPage(1);
  }, []);

  const paginate = useCallback((nextPage: number, nextLimit?: number) => {
    if (nextLimit && nextLimit > 0) {
      setLimit(nextLimit);
      setPage(1);
    } else {
      setPage(Math.max(1, nextPage));
    }
  }, []);

  const select = useCallback((rowId: string) => {
    setSelectedIds((prev) =>
      prev.includes(rowId)
        ? prev.filter((id) => id !== rowId)
        : [...prev, rowId]
    );
  }, []);

  const allVisibleSelected = useMemo(() => {
    if (paginatedRows.length === 0) return false;
    return paginatedRows.every((row) => selectedIds.includes(row.id));
  }, [paginatedRows, selectedIds]);

  const selectAll = useCallback(() => {
    if (allVisibleSelected) {
      const visibleSet = new Set(paginatedRows.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedIds,
        ...paginatedRows.map((r) => r.id),
      ]);
      setSelectedIds(Array.from(merged));
    }
  }, [allVisibleSelected, paginatedRows, selectedIds]);

  const clearSelection = useCallback(() => setSelectedIds([]), []);

  const selectedRows = useMemo(() => {
    const idSet = new Set(selectedIds);
    return sortedRows.filter((row) => idSet.has(row.id));
  }, [sortedRows, selectedIds]);

  const exportRows = useCallback(
    (
      format: ExportFormat,
      filename = 'trading-export',
      columns?: ExportColumn<T>[]
    ) => {
      const targetRows = selectedRows.length > 0 ? selectedRows : sortedRows;
      if (targetRows.length === 0 || typeof window === 'undefined') return;

      const resolvedCols: ExportColumn<T>[] =
        columns ??
        Object.keys(targetRows[0] as Record<string, unknown>).map((key) => ({
          header: key,
          accessor: (row: T) =>
            (row as Record<string, unknown>)[key] as string | number,
        }));

      const headerLine = resolvedCols
        .map((c) => escapeCsvCell(c.header))
        .join(',');
      const dataLines = targetRows.map((row) =>
        resolvedCols.map((c) => escapeCsvCell(c.accessor(row))).join(',')
      );

      const content = '\uFEFF' + [headerLine, ...dataLines].join('\n');
      const mimeType =
        format === 'excel'
          ? 'application/vnd.ms-excel;charset=utf-8;'
          : 'text/csv;charset=utf-8;';
      const extension = format === 'excel' ? 'xls' : 'csv';

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${filename}.${extension}`;
      anchor.click();
      URL.revokeObjectURL(url);
    },
    [selectedRows, sortedRows]
  );

  return {
    sortKey,
    sortDirection,
    filters,
    searchQuery,
    page: safePage,
    limit,
    totalPages,
    totalCount,
    selectedIds,
    selectedRows,
    allVisibleSelected,
    filteredRows,
    sortedRows,
    paginatedRows,

    sort,
    filter,
    setSearchQuery: updateSearchQuery,
    paginate,
    select,
    selectAll,
    clearSelection,
    export: exportRows,
  };
}
