import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  Permission,
  WIN_LOSS_TYPES,
  assertPermission,
  hexColorSchema,
  nonEmptyStringSchema,
  percentageStringSchema,
  slugSchema,
  toDecimal,
  type WinLossType,
} from "@bizpilot/shared";
import {
  Prisma,
  type BizPilotPrismaClient,
  type PipelineStage,
  type WinLossReason,
} from "@bizpilot/database";
import { z } from "zod";
import type { AuthContext } from "../../types/express.d.js";
import type { AuditLogService } from "../audit-recycle/audit-log.service.js";
import { isPrismaUniqueViolation, slugify, type RequestMeta } from "../common/request-meta.js";
import type { StageDealMigrationRegistry } from "./stage-deal-migration.registry.js";

const createStageSchema = z.object({
  name: nonEmptyStringSchema.max(100),
  slug: z.string().trim().optional(),
  winProbability: percentageStringSchema,
  color: hexColorSchema,
  isInitialQualified: z.boolean().default(false),
  isClosed: z.boolean().default(false),
  isWon: z.boolean().default(false),
  staleDaysOverride: z.number().int().min(1).max(365).nullable().optional(),
});

const updateStageSchema = z.object({
  name: nonEmptyStringSchema.max(100).optional(),
  slug: slugSchema.optional(),
  winProbability: percentageStringSchema.optional(),
  color: hexColorSchema.optional(),
  isInitialQualified: z.boolean().optional(),
  isClosed: z.boolean().optional(),
  isWon: z.boolean().optional(),
  staleDaysOverride: z.number().int().min(1).max(365).nullable().optional(),
});

const upsertWinLossReasonSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(WIN_LOSS_TYPES),
  label: nonEmptyStringSchema.max(160),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

function assertStageFlagsCoherent(flags: {
  isClosed: boolean;
  isWon: boolean;
  isInitialQualified: boolean;
}): void {
  if (flags.isWon && !flags.isClosed) {
    throw new BadRequestError("A won pipeline stage must also have isClosed = true");
  }
  if (flags.isInitialQualified && flags.isClosed) {
    throw new BadRequestError("An initial qualified stage cannot have isClosed = true");
  }
}

function assertStageSetInvariants(
  stages: ReadonlyArray<
    Pick<PipelineStage, "isActive" | "isClosed" | "isWon" | "isInitialQualified">
  >,
): void {
  const active = stages.filter((s) => s.isActive);
  if (!active.some((s) => !s.isClosed)) {
    throw new ConflictError("Organization must retain at least one active open pipeline stage");
  }
  if (!active.some((s) => !s.isClosed && s.isInitialQualified)) {
    throw new ConflictError(
      "Organization must retain at least one active initial-qualified open pipeline stage",
    );
  }
  if (!active.some((s) => s.isClosed && s.isWon)) {
    throw new ConflictError("Organization must retain at least one active WON pipeline stage");
  }
  if (!active.some((s) => s.isClosed && !s.isWon)) {
    throw new ConflictError("Organization must retain at least one active LOST pipeline stage");
  }
}

export interface DeactivateStageResult {
  stage: PipelineStage;
  migratedDealCount: number;
}

export class PipelineStageService {
  constructor(
    private readonly prisma: BizPilotPrismaClient,
    private readonly auditLog: AuditLogService,
    private readonly stageDealMigrationRegistry: StageDealMigrationRegistry,
  ) {}

  async listPipelineStages(
    organizationId: string,
    includeInactive = false,
  ): Promise<PipelineStage[]> {
    return this.prisma.pipelineStage.findMany({
      where: {
        organizationId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    });
  }

  async listWinLossReasons(
    organizationId: string,
    type?: WinLossType | null,
    includeInactive = false,
  ): Promise<WinLossReason[]> {
    return this.prisma.winLossReason.findMany({
      where: {
        organizationId,
        ...(type ? { type } : {}),
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
    });
  }

  async createPipelineStage(
    actor: AuthContext,
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<PipelineStage> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);
    const input = createStageSchema.parse(rawInput);
    const slug = slugSchema.parse(
      input.slug && input.slug.length > 0 ? input.slug : slugify(input.name),
    );
    assertStageFlagsCoherent({
      isClosed: input.isClosed,
      isWon: input.isWon,
      isInitialQualified: input.isInitialQualified,
    });

    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT id FROM "PipelineStage"
          WHERE "organizationId" = ${actor.organizationId}::uuid
          FOR UPDATE
        `;

        const existingStages = await tx.pipelineStage.findMany({
          where: { organizationId: actor.organizationId },
          orderBy: { order: "asc" },
        });

        if (existingStages.some((s) => s.slug === slug)) {
          throw new ConflictError("A pipeline stage with this slug already exists", { slug });
        }

        if (input.isInitialQualified) {
          await tx.pipelineStage.updateMany({
            where: { organizationId: actor.organizationId, isInitialQualified: true },
            data: { isInitialQualified: false },
          });
        }

        const maxOrder = existingStages.reduce((max, s) => Math.max(max, s.order), 0);
        const created = await tx.pipelineStage.create({
          data: {
            organizationId: actor.organizationId,
            name: input.name,
            slug,
            order: maxOrder + 1,
            winProbability: new Prisma.Decimal(toDecimal(input.winProbability).toFixed(2)),
            color: input.color,
            isInitialQualified: input.isInitialQualified,
            isClosed: input.isClosed,
            isWon: input.isWon,
            staleDaysOverride: input.staleDaysOverride ?? null,
            isActive: true,
          },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "PIPELINE_STAGE_CREATED",
          entityType: "PIPELINE_STAGE",
          entityId: created.id,
          afterJson: {
            name: created.name,
            slug: created.slug,
            order: created.order,
            winProbability: created.winProbability.toString(),
            color: created.color,
            isInitialQualified: created.isInitialQualified,
            isClosed: created.isClosed,
            isWon: created.isWon,
          },
          ...meta,
        });

        return created;
      });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        throw new ConflictError("A pipeline stage with this slug already exists", { slug });
      }
      throw error;
    }
  }

  async updatePipelineStage(
    actor: AuthContext,
    stageId: string,
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<PipelineStage> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);
    const input = updateStageSchema.parse(rawInput);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT id FROM "PipelineStage"
          WHERE "organizationId" = ${actor.organizationId}::uuid
          FOR UPDATE
        `;

        const allStages = await tx.pipelineStage.findMany({
          where: { organizationId: actor.organizationId },
        });
        const current = allStages.find((s) => s.id === stageId);
        if (!current) {
          throw new NotFoundError("Pipeline stage not found", { stageId });
        }

        const nextIsClosed = input.isClosed ?? current.isClosed;
        const nextIsWon = input.isWon ?? current.isWon;
        const nextIsInitialQualified = input.isInitialQualified ?? current.isInitialQualified;

        assertStageFlagsCoherent({
          isClosed: nextIsClosed,
          isWon: nextIsWon,
          isInitialQualified: nextIsInitialQualified,
        });

        if (input.slug && input.slug !== current.slug) {
          if (allStages.some((s) => s.slug === input.slug && s.id !== current.id)) {
            throw new ConflictError("A pipeline stage with this slug already exists", {
              slug: input.slug,
            });
          }
        }

        const simulatedStages = allStages.map((s) => {
          if (s.id === current.id) {
            return {
              ...s,
              isClosed: nextIsClosed,
              isWon: nextIsWon,
              isInitialQualified: nextIsInitialQualified,
            };
          }
          if (input.isInitialQualified === true) {
            return { ...s, isInitialQualified: false };
          }
          return s;
        });

        assertStageSetInvariants(simulatedStages);

        if (input.isInitialQualified === true) {
          await tx.pipelineStage.updateMany({
            where: {
              organizationId: actor.organizationId,
              isInitialQualified: true,
              id: { not: current.id },
            },
            data: { isInitialQualified: false },
          });
        }

        const updated = await tx.pipelineStage.update({
          where: { id: current.id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.slug !== undefined ? { slug: input.slug } : {}),
            ...(input.winProbability !== undefined
              ? { winProbability: new Prisma.Decimal(toDecimal(input.winProbability).toFixed(2)) }
              : {}),
            ...(input.color !== undefined ? { color: input.color } : {}),
            ...(input.isInitialQualified !== undefined
              ? { isInitialQualified: input.isInitialQualified }
              : {}),
            ...(input.isClosed !== undefined ? { isClosed: input.isClosed } : {}),
            ...(input.isWon !== undefined ? { isWon: input.isWon } : {}),
            ...(input.staleDaysOverride !== undefined
              ? { staleDaysOverride: input.staleDaysOverride }
              : {}),
          },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: "PIPELINE_STAGE_UPDATED",
          entityType: "PIPELINE_STAGE",
          entityId: updated.id,
          beforeJson: {
            name: current.name,
            slug: current.slug,
            winProbability: current.winProbability.toString(),
            color: current.color,
            isInitialQualified: current.isInitialQualified,
            isClosed: current.isClosed,
            isWon: current.isWon,
            staleDaysOverride: current.staleDaysOverride,
          },
          afterJson: {
            name: updated.name,
            slug: updated.slug,
            winProbability: updated.winProbability.toString(),
            color: updated.color,
            isInitialQualified: updated.isInitialQualified,
            isClosed: updated.isClosed,
            isWon: updated.isWon,
            staleDaysOverride: updated.staleDaysOverride,
          },
          ...meta,
        });

        return updated;
      });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        throw new ConflictError("A pipeline stage with this slug already exists");
      }
      throw error;
    }
  }

  async reorderPipelineStages(
    actor: AuthContext,
    stageIds: readonly string[],
    meta: RequestMeta = {},
  ): Promise<PipelineStage[]> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);
    const parsedIds = z.array(z.string().uuid()).min(1).parse(stageIds);
    const uniqueIds = new Set(parsedIds);
    if (uniqueIds.size !== parsedIds.length) {
      throw new BadRequestError("Duplicate stage IDs are not allowed when reordering");
    }

    return this.prisma.$transaction(async (tx) => {
      const stages = await tx.pipelineStage.findMany({
        where: { organizationId: actor.organizationId },
        orderBy: { order: "asc" },
      });
      const stageMap = new Map(stages.map((s) => [s.id, s]));

      for (const id of parsedIds) {
        if (!stageMap.has(id)) {
          throw new NotFoundError("Pipeline stage not found in organization", { stageId: id });
        }
      }

      const activeStages = stages.filter((s) => s.isActive);
      const allActiveIncluded = activeStages.every((s) => uniqueIds.has(s.id));
      if (!allActiveIncluded) {
        throw new BadRequestError("Reorder list must include all active pipeline stages");
      }

      let order = 1;
      for (const id of parsedIds) {
        await tx.pipelineStage.update({
          where: { id },
          data: { order },
        });
        order += 1;
      }

      // Keep any inactive stages ordered cleanly after active stages if omitted
      for (const stage of stages) {
        if (!uniqueIds.has(stage.id)) {
          await tx.pipelineStage.update({
            where: { id: stage.id },
            data: { order },
          });
          order += 1;
        }
      }

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "PIPELINE_STAGES_REORDERED",
        entityType: "ORGANIZATION",
        entityId: actor.organizationId,
        beforeJson: { stageOrder: stages.map((s) => s.id) },
        afterJson: { stageOrder: parsedIds },
        ...meta,
      });

      return tx.pipelineStage.findMany({
        where: { organizationId: actor.organizationId, isActive: true },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      });
    });
  }

  async deactivatePipelineStage(
    actor: AuthContext,
    stageId: string,
    migrateDealsToStageId?: string | null,
    meta: RequestMeta = {},
  ): Promise<DeactivateStageResult> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM "PipelineStage"
        WHERE "organizationId" = ${actor.organizationId}::uuid
        FOR UPDATE
      `;

      const stages = await tx.pipelineStage.findMany({
        where: { organizationId: actor.organizationId },
      });

      const target = stages.find((s) => s.id === stageId);
      if (!target) {
        throw new NotFoundError("Pipeline stage not found in organization", { stageId });
      }
      if (!target.isActive) {
        throw new ConflictError("Pipeline stage is already inactive");
      }

      const remainingSimulated = stages.map((s) =>
        s.id === target.id ? { ...s, isActive: false } : s,
      );
      assertStageSetInvariants(remainingSimulated);

      if (migrateDealsToStageId) {
        if (migrateDealsToStageId === stageId) {
          throw new BadRequestError("Migration target stage must differ from deactivated stage");
        }
        const migrateTarget = stages.find((s) => s.id === migrateDealsToStageId);
        if (!migrateTarget) {
          throw new NotFoundError("Migration target stage not found in organization", {
            migrateDealsToStageId,
          });
        }
        if (!migrateTarget.isActive) {
          throw new ConflictError("Migration target stage must be active");
        }
      }

      const hook = this.stageDealMigrationRegistry.getHook();
      const activeDealCount = await hook.countActiveDealsInStage(
        tx,
        actor.organizationId,
        target.id,
      );

      if (activeDealCount > 0 && !migrateDealsToStageId) {
        throw new ConflictError(
          "Cannot deactivate a pipeline stage with active deals without specifying migrateDealsToStageId",
          { activeDealCount },
        );
      }

      const migratedDealCount = migrateDealsToStageId
        ? await hook.migrateDealsToStage(tx, actor.organizationId, target.id, migrateDealsToStageId)
        : 0;

      const deactivated = await tx.pipelineStage.update({
        where: { id: target.id },
        data: { isActive: false },
      });

      await this.auditLog.record(tx, {
        organizationId: actor.organizationId,
        actorId: actor.userId,
        actorRole: actor.role,
        action: "PIPELINE_STAGE_DEACTIVATED",
        entityType: "PIPELINE_STAGE",
        entityId: target.id,
        beforeJson: { isActive: true, name: target.name, slug: target.slug },
        afterJson: {
          isActive: false,
          migrateDealsToStageId: migrateDealsToStageId ?? null,
          migratedDealCount,
        },
        ...meta,
      });

      return {
        stage: deactivated,
        migratedDealCount,
      };
    });
  }

  async upsertWinLossReason(
    actor: AuthContext,
    rawInput: unknown,
    meta: RequestMeta = {},
  ): Promise<WinLossReason> {
    assertPermission(actor.role, Permission.ORG_SETTINGS_MANAGE);
    const input = upsertWinLossReasonSchema.parse(rawInput);

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (input.id) {
          const existing = await tx.winLossReason.findFirst({
            where: { id: input.id, organizationId: actor.organizationId },
          });
          if (!existing) {
            throw new NotFoundError("Win/Loss reason not found in organization", { id: input.id });
          }

          const updated = await tx.winLossReason.update({
            where: { id: existing.id },
            data: {
              type: input.type,
              label: input.label,
              ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
              ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
            },
          });

          await this.auditLog.record(tx, {
            organizationId: actor.organizationId,
            actorId: actor.userId,
            actorRole: actor.role,
            action: "WIN_LOSS_REASON_UPDATED",
            entityType: "WIN_LOSS_REASON",
            entityId: updated.id,
            beforeJson: {
              type: existing.type,
              label: existing.label,
              isActive: existing.isActive,
              sortOrder: existing.sortOrder,
            },
            afterJson: {
              type: updated.type,
              label: updated.label,
              isActive: updated.isActive,
              sortOrder: updated.sortOrder,
            },
            ...meta,
          });

          return updated;
        }

        const existingByTuple = await tx.winLossReason.findUnique({
          where: {
            organizationId_type_label: {
              organizationId: actor.organizationId,
              type: input.type,
              label: input.label,
            },
          },
        });

        const nextSortOrder =
          input.sortOrder ??
          (await tx.winLossReason.count({
            where: { organizationId: actor.organizationId, type: input.type },
          })) + 1;

        const saved = await tx.winLossReason.upsert({
          where: {
            organizationId_type_label: {
              organizationId: actor.organizationId,
              type: input.type,
              label: input.label,
            },
          },
          create: {
            organizationId: actor.organizationId,
            type: input.type,
            label: input.label,
            isActive: input.isActive ?? true,
            sortOrder: nextSortOrder,
          },
          update: {
            isActive: input.isActive ?? true,
            ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
          },
        });

        await this.auditLog.record(tx, {
          organizationId: actor.organizationId,
          actorId: actor.userId,
          actorRole: actor.role,
          action: existingByTuple ? "WIN_LOSS_REASON_UPDATED" : "WIN_LOSS_REASON_CREATED",
          entityType: "WIN_LOSS_REASON",
          entityId: saved.id,
          beforeJson: existingByTuple
            ? {
                type: existingByTuple.type,
                label: existingByTuple.label,
                isActive: existingByTuple.isActive,
                sortOrder: existingByTuple.sortOrder,
              }
            : null,
          afterJson: {
            type: saved.type,
            label: saved.label,
            isActive: saved.isActive,
            sortOrder: saved.sortOrder,
          },
          ...meta,
        });

        return saved;
      });
    } catch (error) {
      if (isPrismaUniqueViolation(error)) {
        throw new ConflictError("A win/loss reason with this type and label already exists");
      }
      throw error;
    }
  }
}
