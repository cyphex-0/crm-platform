export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;

export interface OffsetPageInput {
  page: number;
  pageSize: number;
}

export interface OffsetPageResult<TItem> {
  items: TItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CursorPageInput {
  cursor?: string;
  limit: number;
}

export interface CursorPageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export interface CursorPageResult<TItem> {
  items: TItem[];
  totalCount: number;
  pageInfo: CursorPageInfo;
}

/**
 * Clamps a requested page size into `[1, maxPageSize]` to enforce bounded query memory.
 */
export function clampPageSize(requested?: number, maxPageSize = MAX_PAGE_SIZE): number {
  if (requested === undefined || !Number.isFinite(requested)) {
    return Math.min(DEFAULT_PAGE_SIZE, maxPageSize);
  }
  const normalized = Math.trunc(requested);
  if (normalized < 1) {
    return 1;
  }
  return Math.min(normalized, maxPageSize);
}
