import type { LeadSource, LeadStatus, OffsetPageResult, CursorPageResult } from "@bizpilot/shared";
import type { DealDto } from "../deals/deal.interface.js";

export interface LeadDto {
  id: string;
  organizationId: string;
  firstName: string;
  lastName: string;
  fullName: string | null;
  jobTitle: string | null;
  companyName: string | null;
  customSourceLabel: string | null;
  email: string | null;
  normalizedEmail: string | null;
  phone: string | null;
  normalizedPhone: string | null;
  status: LeadStatus;
  source: LeadSource;
  score: number;
  scoreTier: "HOT" | "WARM" | "COLD";
  scoreBreakdownJson: Record<string, unknown> | null;
  estimatedValue: string | null;
  notes: string | null;
  notesSummary: string | null;
  tags: string[];
  ownerId: string | null;
  convertedAt: Date | null;
  convertedContactId: string | null;
  convertedCompanyId: string | null;
  convertedDealId: string | null;
  version: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateLeadInput {
  firstName: string;
  lastName: string;
  jobTitle?: string | null;
  companyName?: string | null;
  customSourceLabel?: string | null;
  email?: string | null;
  phone?: string | null;
  status: LeadStatus;
  source: LeadSource;
  score?: number;
  estimatedValue?: string | null;
  notes?: string | null;
  notesSummary?: string | null;
  tags?: string[];
  ownerId?: string | null;
  dedupPolicy?: LeadDedupPolicy;
  autoAssign?: boolean;
  routingRuleId?: string | null;
}

export type LeadDedupPolicy = "SKIP" | "MERGE" | "ERROR";
export type LeadDedupAction = "CREATED" | "SKIPPED" | "MERGED";
export type LeadDuplicateMatchType = "EMAIL" | "PHONE" | "EMAIL_AND_PHONE";

export interface LeadDuplicateMatch {
  leadId: string;
  matchType: LeadDuplicateMatchType;
  matchedNormalizedEmail: string | null;
  matchedNormalizedPhone: string | null;
}

export interface CrossEntityLeadDuplicateMatch {
  entityType: "LEAD" | "CONTACT";
  entityId: string;
  matchType: LeadDuplicateMatchType;
  matchedNormalizedEmail: string | null;
  matchedNormalizedPhone: string | null;
  createdAt: Date;
}

export interface BulkLeadItemResult {
  leadId: string;
  success: boolean;
  error?: string;
}

export interface BulkLeadOperationResult {
  total: number;
  succeeded: number;
  failed: number;
  items: BulkLeadItemResult[];
}

export interface LeadDedupResult {
  action: LeadDedupAction;
  matchedLeadId: string | null;
  match: LeadDuplicateMatch | null;
  lead: LeadDto;
}

export interface UpdateLeadInput {
  version: number;
  firstName?: string;
  lastName?: string;
  jobTitle?: string | null;
  companyName?: string | null;
  customSourceLabel?: string | null;
  email?: string | null;
  phone?: string | null;
  status?: LeadStatus;
  source?: LeadSource;
  score?: number;
  estimatedValue?: string | null;
  notes?: string | null;
  notesSummary?: string | null;
  tags?: string[];
  ownerId?: string | null;
}

export interface LeadListFilters {
  status?: LeadStatus;
  source?: LeadSource;
  ownerId?: string;
  search?: string;
  createdAfter?: Date;
  createdBefore?: Date;
  updatedAfter?: Date;
  updatedBefore?: Date;
  minScore?: number;
  maxScore?: number;
  sortBy?: LeadSortField;
  sortDirection?: SortDirection;
}

export type LeadSortField =
  "createdAt" | "updatedAt" | "firstName" | "lastName" | "companyName" | "score" | "status";

export type SortDirection = "asc" | "desc";

export interface LeadOffsetPagination {
  page: number;
  pageSize: number;
}

export interface LeadCursorPagination {
  cursor?: string;
  limit: number;
}

export type LeadOffsetPage = OffsetPageResult<LeadDto>;
export type LeadCursorPage = CursorPageResult<LeadDto>;

export interface LeadCreateResult {
  lead: LeadDto;
  dedupAction: LeadDedupAction;
  matchedLeadId: string | null;
  duplicateMatch: LeadDuplicateMatch | null;
  dedup: LeadDedupResult;
}

export interface LeadUpdateResult {
  lead: LeadDto;
}

export interface ConvertLeadInput {
  stageId?: string;
  version?: number;
  title?: string;
  value?: string;
  currency?: string;
  expectedCloseDate?: Date;
  ownerId?: string | null;
  existingCompanyId?: string | null;
  existingContactId?: string | null;
}

export interface LeadConversionResult {
  lead: LeadDto;
  companyId: string | null;
  contactId: string | null;
  deal: DealDto;
}

export interface LeadDeleteResult {
  id: string;
  deletedAt: Date;
  version: number;
}
