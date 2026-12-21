import { DEFAULT_PAGE_SIZE } from "@/constants/categories";
import type { PaginatedResult } from "@/types/marketplace";

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number = DEFAULT_PAGE_SIZE,
): PaginatedResult<T> {
  const safePageSize =
    Number.isFinite(pageSize) && pageSize >= 1
      ? Math.floor(pageSize)
      : DEFAULT_PAGE_SIZE;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const requestedPage = Number.isFinite(page) ? Math.floor(page) : 1;
  const currentPage = Math.min(totalPages, Math.max(1, requestedPage));

  const offset = (currentPage - 1) * safePageSize;
  const sliced = items.slice(offset, offset + safePageSize);
  const startIndex = totalItems === 0 ? 0 : offset + 1;
  const endIndex = totalItems === 0 ? 0 : offset + sliced.length;

  return {
    items: sliced,
    totalItems,
    totalPages,
    currentPage,
    pageSize: safePageSize,
    startIndex,
    endIndex,
  };
}

export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
): Array<number | "ellipsis"> {
  if (!Number.isFinite(totalPages) || totalPages < 1) return [];
  const safeTotal = Math.floor(totalPages);
  const safeCurrent = Math.min(
    safeTotal,
    Math.max(1, Number.isFinite(currentPage) ? Math.floor(currentPage) : 1),
  );

  if (safeTotal <= 7) {
    return Array.from({ length: safeTotal }, (_, index) => index + 1);
  }

  if (safeCurrent <= 4) {
    return [1, 2, 3, 4, 5, "ellipsis", safeTotal];
  }

  if (safeCurrent >= safeTotal - 3) {
    return [
      1,
      "ellipsis",
      safeTotal - 4,
      safeTotal - 3,
      safeTotal - 2,
      safeTotal - 1,
      safeTotal,
    ];
  }

  return [
    1,
    "ellipsis",
    safeCurrent - 1,
    safeCurrent,
    safeCurrent + 1,
    "ellipsis",
    safeTotal,
  ];
}
