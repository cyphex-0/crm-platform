import { countryCodeSchema, NotFoundError, normalizePhone } from "@bizpilot/shared";
import type { DbExecutor } from "./request-meta.js";

type DefaultPhoneCountry = NonNullable<Parameters<typeof normalizePhone>[1]>;

export function parseDefaultPhoneCountry(value: string): DefaultPhoneCountry {
  return countryCodeSchema.parse(value) as DefaultPhoneCountry;
}

export async function getDefaultPhoneCountry(
  db: DbExecutor,
  organizationId: string,
): Promise<DefaultPhoneCountry> {
  const settings = await db.organizationSettings.findUnique({
    where: { organizationId },
    select: { defaultPhoneCountry: true },
  });
  if (!settings) {
    throw new NotFoundError("Organization settings not found");
  }
  return parseDefaultPhoneCountry(settings.defaultPhoneCountry);
}

export function normalizeOrganizationPhone(
  raw: string | null | undefined,
  defaultPhoneCountry?: DefaultPhoneCountry,
): string | null {
  return normalizePhone(raw, defaultPhoneCountry);
}
