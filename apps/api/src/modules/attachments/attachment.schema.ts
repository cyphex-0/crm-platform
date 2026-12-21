import { uuidSchema } from "@bizpilot/shared";
import { z } from "zod";

export const attachmentIdSchema = z.object({
  id: uuidSchema,
});

export const uploadAttachmentBodySchema = z
  .object({
    leadId: uuidSchema.optional(),
    contactId: uuidSchema.optional(),
    companyId: uuidSchema.optional(),
    dealId: uuidSchema.optional(),
    activityId: uuidSchema.optional(),
  })
  .refine(
    (data) =>
      Boolean(data.leadId || data.contactId || data.companyId || data.dealId || data.activityId),
    {
      message:
        "At least one target entity ID (leadId, contactId, companyId, dealId, or activityId) is required",
    },
  );

export type UploadAttachmentBody = z.infer<typeof uploadAttachmentBodySchema>;
