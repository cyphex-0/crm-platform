import { Permission, hasPermission } from "@bizpilot/shared";
import type { BizPilotPrismaClient } from "@bizpilot/database";
import type { AppEnv } from "../../config/env.js";
import type { AuthContext } from "../../types/express.d.js";
import { getRepVisibilityWhere } from "../common/rep-visibility.js";

export type SearchEntityType = "LEAD" | "CONTACT" | "COMPANY" | "DEAL";

export interface GlobalSearchItem {
  id: string;
  entityType: SearchEntityType;
  title: string;
  subtitle: string | null;
  href: string;
  score: number;
}

export interface GlobalSearchResult {
  query: string;
  leads: GlobalSearchItem[];
  contacts: GlobalSearchItem[];
  companies: GlobalSearchItem[];
  deals: GlobalSearchItem[];
}

interface RawSearchRow {
  id: string;
  title: string | null;
  subtitle: string | null;
  score: number | null;
}

export class GlobalSearchService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly env: Pick<
      AppEnv,
      "GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE" | "GLOBAL_SEARCH_MIN_SIMILARITY"
    >,
  ) {}

  async search(
    actor: AuthContext,
    rawQuery: string,
    limitPerType?: number,
  ): Promise<GlobalSearchResult> {
    const query = rawQuery.trim();
    if (query.length === 0) {
      return { query, leads: [], contacts: [], companies: [], deals: [] };
    }

    const limit = Math.min(
      Math.max(1, Math.trunc(limitPerType ?? this.env.GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE)),
      this.env.GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE,
    );
    const minSimilarity = this.env.GLOBAL_SEARCH_MIN_SIMILARITY;
    const likePattern = `%${query}%`;
    const visibility = await getRepVisibilityWhere(this.prisma, actor);
    const ownerId = visibility.ownerId ?? null;
    const orgId = actor.organizationId;

    const canReadLeads = hasPermission(actor.role, Permission.LEADS_READ);
    const canReadContacts = hasPermission(actor.role, Permission.CONTACTS_READ);
    const canReadCompanies = hasPermission(actor.role, Permission.COMPANIES_READ);
    const canReadDeals = hasPermission(actor.role, Permission.DEALS_READ);

    const [leadRows, contactRows, companyRows, dealRows] = await Promise.all([
      canReadLeads
        ? this.prisma.$queryRaw<RawSearchRow[]>`
            SELECT
              "id",
              COALESCE(NULLIF(TRIM("fullName"), ''), CONCAT_WS(' ', "firstName", "lastName")) AS "title",
              COALESCE(NULLIF("companyName", ''), NULLIF("email", ''), "status"::text) AS "subtitle",
              GREATEST(
                similarity(COALESCE("fullName", ''), ${query}),
                similarity(COALESCE("email", ''), ${query}),
                similarity(COALESCE("companyName", ''), ${query})
              )::float8 AS "score"
            FROM "Lead"
            WHERE "organizationId" = ${orgId}::uuid
              AND "deletedAt" IS NULL
              AND (${ownerId}::uuid IS NULL OR "ownerId" = ${ownerId}::uuid)
              AND (
                COALESCE("fullName", '') ILIKE ${likePattern}
                OR COALESCE("email", '') ILIKE ${likePattern}
                OR COALESCE("companyName", '') ILIKE ${likePattern}
                OR GREATEST(
                  similarity(COALESCE("fullName", ''), ${query}),
                  similarity(COALESCE("email", ''), ${query}),
                  similarity(COALESCE("companyName", ''), ${query})
                ) >= ${minSimilarity}
              )
            ORDER BY "score" DESC, "updatedAt" DESC
            LIMIT ${limit}
          `
        : Promise.resolve<RawSearchRow[]>([]),

      canReadContacts
        ? this.prisma.$queryRaw<RawSearchRow[]>`
            SELECT
              "id",
              COALESCE(NULLIF(TRIM("fullName"), ''), CONCAT_WS(' ', "firstName", "lastName")) AS "title",
              COALESCE(NULLIF("email", ''), NULLIF("jobTitle", '')) AS "subtitle",
              GREATEST(
                similarity(COALESCE("fullName", ''), ${query}),
                similarity(COALESCE("email", ''), ${query})
              )::float8 AS "score"
            FROM "Contact"
            WHERE "organizationId" = ${orgId}::uuid
              AND "deletedAt" IS NULL
              AND (${ownerId}::uuid IS NULL OR "ownerId" = ${ownerId}::uuid)
              AND (
                COALESCE("fullName", '') ILIKE ${likePattern}
                OR COALESCE("firstName", '') ILIKE ${likePattern}
                OR COALESCE("lastName", '') ILIKE ${likePattern}
                OR COALESCE("email", '') ILIKE ${likePattern}
                OR GREATEST(
                  similarity(COALESCE("fullName", ''), ${query}),
                  similarity(COALESCE("email", ''), ${query})
                ) >= ${minSimilarity}
              )
            ORDER BY "score" DESC, "updatedAt" DESC
            LIMIT ${limit}
          `
        : Promise.resolve<RawSearchRow[]>([]),

      canReadCompanies
        ? this.prisma.$queryRaw<RawSearchRow[]>`
            SELECT
              "id",
              "name" AS "title",
              COALESCE(NULLIF("domain", ''), NULLIF("industry", '')) AS "subtitle",
              GREATEST(
                similarity("name", ${query}),
                similarity(COALESCE("domain", ''), ${query})
              )::float8 AS "score"
            FROM "Company"
            WHERE "organizationId" = ${orgId}::uuid
              AND "deletedAt" IS NULL
              AND (${ownerId}::uuid IS NULL OR "ownerId" = ${ownerId}::uuid)
              AND (
                "name" ILIKE ${likePattern}
                OR COALESCE("domain", '') ILIKE ${likePattern}
                OR GREATEST(
                  similarity("name", ${query}),
                  similarity(COALESCE("domain", ''), ${query})
                ) >= ${minSimilarity}
              )
            ORDER BY "score" DESC, "updatedAt" DESC
            LIMIT ${limit}
          `
        : Promise.resolve<RawSearchRow[]>([]),

      canReadDeals
        ? this.prisma.$queryRaw<RawSearchRow[]>`
            SELECT
              "id",
              "title",
              CONCAT("currency", ' ', COALESCE("amount", "value")::text) AS "subtitle",
              similarity("title", ${query})::float8 AS "score"
            FROM "Deal"
            WHERE "organizationId" = ${orgId}::uuid
              AND "deletedAt" IS NULL
              AND (${ownerId}::uuid IS NULL OR "ownerId" = ${ownerId}::uuid)
              AND (
                "title" ILIKE ${likePattern}
                OR similarity("title", ${query}) >= ${minSimilarity}
              )
            ORDER BY "score" DESC, "updatedAt" DESC
            LIMIT ${limit}
          `
        : Promise.resolve<RawSearchRow[]>([]),
    ]);

    const toItems = (
      rows: RawSearchRow[],
      entityType: SearchEntityType,
      pathPrefix: string,
    ): GlobalSearchItem[] =>
      rows.map((row) => ({
        id: row.id,
        entityType,
        title: row.title ?? "Untitled",
        subtitle: row.subtitle,
        href: `${pathPrefix}/${row.id}`,
        score: Number(row.score ?? 0),
      }));

    return {
      query,
      leads: toItems(leadRows, "LEAD", "/leads"),
      contacts: toItems(contactRows, "CONTACT", "/contacts"),
      companies: toItems(companyRows, "COMPANY", "/companies"),
      deals: toItems(dealRows, "DEAL", "/deals"),
    };
  }
}
