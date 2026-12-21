"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAGE_SIZE_OPTIONS } from "@/constants/categories";
import { getVisiblePageNumbers } from "@/lib/marketplace/pagination";

export interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  startIndex: number;
  endIndex: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function PaginationBar({
  currentPage,
  totalPages,
  pageSize,
  startIndex,
  endIndex,
  totalItems,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  if (totalItems <= 0) return null;

  const visiblePages = getVisiblePageNumbers(currentPage, totalPages);

  return (
    <nav className="mkt-pagination" aria-label="Pagination">
      <p className="mkt-page-summary">
        Showing <span className="num">{startIndex}</span> to{" "}
        <span className="num">{endIndex}</span> of{" "}
        <span className="num">{totalItems}</span>{" "}
        {totalItems === 1 ? "listing" : "listings"}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="catalog-page-size" className="mkt-page-summary">
            Per page
          </label>
          <select
            id="catalog-page-size"
            className="mkt-select w-auto num"
            value={pageSize}
            onChange={(event) =>
              onPageSizeChange(Number.parseInt(event.target.value, 10))
            }
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <ul className="mkt-page-list">
          <li>
            <button
              type="button"
              className="mkt-page-btn"
              disabled={currentPage <= 1}
              aria-label="Previous page"
              onClick={() => onPageChange(currentPage - 1)}
            >
              <ChevronLeft size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Previous</span>
            </button>
          </li>

          {visiblePages.map((entry, idx) =>
            entry === "ellipsis" ? (
              <li key={`ellipsis-${idx}`} aria-hidden="true">
                <span className="mkt-page-ellipsis">&hellip;</span>
              </li>
            ) : (
              <li key={entry}>
                <button
                  type="button"
                  className="mkt-page-btn num"
                  data-active={entry === currentPage ? "true" : undefined}
                  aria-current={entry === currentPage ? "page" : undefined}
                  aria-label={`Page ${entry}`}
                  onClick={() => onPageChange(entry)}
                >
                  {entry}
                </button>
              </li>
            ),
          )}

          <li>
            <button
              type="button"
              className="mkt-page-btn"
              disabled={currentPage >= totalPages}
              aria-label="Next page"
              onClick={() => onPageChange(currentPage + 1)}
            >
              <span>Next</span>
              <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </li>
        </ul>
      </div>
    </nav>
  );
}
