import { nonEmptyStringSchema, uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

export const taskTypeSchema = z.enum(["CALL", "MEETING", "DEMO", "EMAIL", "FOLLOW_UP"]);
export const taskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
export const taskStatusSchema = z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);
export const taskBucketSchema = z.enum(["OVERDUE", "DUE_TODAY", "UPCOMING", "COMPLETED"]);

export const createTaskSchema = z.object({
  title: nonEmptyStringSchema.max(200),
  description: z.string().trim().max(5000).nullish(),
  type: taskTypeSchema,
  priority: taskPrioritySchema.optional().default("MEDIUM"),
  dueAt: z.coerce.date(),
  reminderMinutesBefore: z.number().int().min(1).max(10080).nullish(),
  assigneeId: uuidSchema.nullish(),
  leadId: uuidSchema.nullish(),
  contactId: uuidSchema.nullish(),
  companyId: uuidSchema.nullish(),
  dealId: uuidSchema.nullish(),
});

export const updateTaskSchema = z
  .object({
    title: nonEmptyStringSchema.max(200).optional(),
    description: z.string().trim().max(5000).nullish(),
    type: taskTypeSchema.optional(),
    priority: taskPrioritySchema.optional(),
    status: taskStatusSchema.optional(),
    dueAt: z.coerce.date().optional(),
    reminderMinutesBefore: z.number().int().min(1).max(10080).nullish(),
    assigneeId: uuidSchema.optional(),
    leadId: uuidSchema.nullish(),
    contactId: uuidSchema.nullish(),
    companyId: uuidSchema.nullish(),
    dealId: uuidSchema.nullish(),
    version: z.number().int().min(1),
  })
  .refine((value) => Object.keys(value).some((key) => key !== "version"), {
    message: "At least one task field must be provided",
  });

export const completeTaskSchema = z.object({
  id: uuidSchema,
  completionNote: z.string().trim().max(2000).nullish(),
});

export const taskIdSchema = z.object({ id: uuidSchema });
export const deleteTaskSchema = z.object({
  id: uuidSchema,
  version: z.number().int().min(1),
});

export const listTasksSchema = z.object({
  bucket: taskBucketSchema.optional(),
  assigneeId: uuidSchema.optional(),
  entityType: z.enum(["LEAD", "CONTACT", "COMPANY", "DEAL"]).optional(),
  entityId: uuidSchema.optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});
