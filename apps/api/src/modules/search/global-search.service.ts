import { Permission, hasPermission } from "@bizpilot/shared";
import { Prisma, type BizPilotPrismaClient } from "@bizpilot/database";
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

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function buildCompanySearchSql(params: {
  orgId: string;
  ownerId: string | null;
  query: string;
  likePattern: string;
  limit: number;
}): Prisma.Sql {
  const { orgId, ownerId, query, likePattern, limit } = params;
  return Prisma.sql`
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
        "name" % ${query}
        OR "domain" % ${query}
        OR "name" ILIKE ${likePattern} ESCAPE '\'
        OR "domain" ILIKE ${likePattern} ESCAPE '\'
      )
    ORDER BY "score" DESC, "updatedAt" DESC
    LIMIT ${limit}
  `;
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
    const likePattern = `%${escapeLikePattern(query)}%`;
    const visibility = await getRepVisibilityWhere(this.prisma, actor);
    const ownerId = visibility.ownerId ?? null;
    const orgId = actor.organizationId;

    const canReadLeads = hasPermission(actor.role, Permission.LEADS_READ);
    const canReadContacts = hasPermission(actor.role, Permission.CONTACTS_READ);
    const canReadCompanies = hasPermission(actor.role, Permission.COMPANIES_READ);
    const canReadDeals = hasPermission(actor.role, Permission.DEALS_READ);

    const [leadRows, contactRows, companyRows, dealRows] = await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET TRANSACTION READ ONLY`;
        await tx.$executeRaw`SELECT set_config('pg_trgm.similarity_threshold', ${String(minSimilarity)}, true)`;

        const leadsPromise = canReadLeads
          ? tx.$queryRaw<RawSearchRow[]>`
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
                  "fullName" % ${query}
                  OR "email" % ${query}
                  OR "companyName" % ${query}
                  OR "fullName" ILIKE ${likePattern} ESCAPE '\'
                  OR "email" ILIKE ${likePattern} ESCAPE '\'
                  OR "companyName" ILIKE ${likePattern} ESCAPE '\'
                )
              ORDER BY "score" DESC, "updatedAt" DESC
              LIMIT ${limit}
            `
          : Promise.resolve<RawSearchRow[]>([]);

        const contactsPromise = canReadContacts
          ? tx.$queryRaw<RawSearchRow[]>`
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
                  "fullName" % ${query}
                  OR "firstName" % ${query}
                  OR "lastName" % ${query}
                  OR "email" % ${query}
                  OR "fullName" ILIKE ${likePattern} ESCAPE '\'
                  OR "firstName" ILIKE ${likePattern} ESCAPE '\'
                  OR "lastName" ILIKE ${likePattern} ESCAPE '\'
                  OR "email" ILIKE ${likePattern} ESCAPE '\'
                )
              ORDER BY "score" DESC, "updatedAt" DESC
              LIMIT ${limit}
            `
          : Promise.resolve<RawSearchRow[]>([]);

        const companiesPromise = canReadCompanies
          ? tx.$queryRaw<RawSearchRow[]>(
              buildCompanySearchSql({ orgId, ownerId, query, likePattern, limit }),
            )
          : Promise.resolve<RawSearchRow[]>([]);

        const dealsPromise = canReadDeals
          ? tx.$queryRaw<RawSearchRow[]>`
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
                  "title" % ${query}
                  OR "title" ILIKE ${likePattern} ESCAPE '\'
                )
              ORDER BY "score" DESC, "updatedAt" DESC
              LIMIT ${limit}
            `
          : Promise.resolve<RawSearchRow[]>([]);

        return Promise.all([leadsPromise, contactsPromise, companiesPromise, dealsPromise]);
      },
    );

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
