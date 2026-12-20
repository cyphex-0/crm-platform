import { z } from "zod";

export const globalSearchArgsSchema = z.object({
  query: z.string().trim().max(200),
  limitPerType: z.coerce.number().int().min(1).max(50).optional(),
});

export type GlobalSearchArgs = z.infer<typeof globalSearchArgsSchema>;
