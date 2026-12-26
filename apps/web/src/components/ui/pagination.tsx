"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId } from "react";
import { Button } from "./button";
import { SelectField } from "./input";
import { cn } from "./utils";

export interface PaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  pageSizeOptions?: readonly number[];
  itemLabel?: string;
  loading?: boolean;
  className?: string;
}

type PageToken = number | "ellipsis-left" | "ellipsis-right";

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

function buildPageTokens(currentPage: number, totalPages: number): PageToken[] {
  if (totalPages <= 1) {
    return [1];
  }
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push("ellipsis-left");
  }
  for (let p = windowStart; p <= windowEnd; p += 1) {
    tokens.push(p);
  }
  if (windowEnd < totalPages - 1) {
    tokens.push("ellipsis-right");
  }
  tokens.push(totalPages);
  return tokens;
}

export function Pagination({
  page,
  pageSize,
  totalCount,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  itemLabel = "items",
  loading = false,
  className,
}: PaginationProps) {
  const pageSizeSelectId = useId();

  if (totalCount <= 0 && page <= 1) {
    return null;
  }

  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const startItem = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = totalCount === 0 ? 0 : Math.min(totalCount, safePage * pageSize);
  const tokens = buildPageTokens(safePage, safeTotalPages);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 pt-1 text-sm text-muted-foreground",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          Showing <span className="font-medium text-foreground">{startItem}</span>–
          <span className="font-medium text-foreground">{endItem}</span> of{" "}
          <span className="font-medium text-foreground">{totalCount}</span> {itemLabel}
        </span>

        {onPageSizeChange ? (
          <div className="flex items-center gap-2">
            <label htmlFor={pageSizeSelectId} className="whitespace-nowrap text-xs">
              Per page
            </label>
            <SelectField
              id={pageSizeSelectId}
              className="h-8 w-20 px-2 text-xs"
              disabled={loading}
              value={String(pageSize)}
              onChange={(event) => {
                const nextSize = Number(event.target.value);
                if (Number.isFinite(nextSize) && nextSize > 0) {
                  onPageSizeChange(nextSize);
                }
              }}
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </SelectField>
          </div>
        ) : null}
      </div>

      <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1">
        <Button
          variant="secondary"
          size="sm"
          disabled={loading || safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Previous</span>
        </Button>

        <div className="hidden items-center gap-1 sm:flex">
          {tokens.map((token) =>
            typeof token === "number" ? (
              <Button
                key={token}
                variant={token === safePage ? "primary" : "secondary"}
                size="sm"
                className="min-w-8 px-2.5 tabular-nums"
                disabled={loading}
                aria-label={`Page ${token}`}
                aria-current={token === safePage ? "page" : undefined}
                onClick={() => {
                  if (token !== safePage) {
                    onPageChange(token);
                  }
                }}
              >
                {token}
              </Button>
            ) : (
              <span
                key={token}
                aria-hidden="true"
                className="px-1.5 text-xs text-muted-foreground select-none"
              >
                …
              </span>
            ),
          )}
        </div>

        <span className="px-2 text-xs tabular-nums sm:hidden">
          Page {safePage} of {safeTotalPages}
        </span>

        <Button
          variant="secondary"
          size="sm"
          disabled={loading || safePage >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </nav>
    </div>
  );
}
