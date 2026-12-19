import { describe, expect, it } from "vitest";
import {
  type AppError,
  BadRequestError,
  ConflictError,
  ErrorCode,
  ExternalServiceError,
  ForbiddenError,
  MAX_PAGE_SIZE,
  NotFoundError,
  Permission,
  RateLimitedError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
  VersionConflictError,
  assertPermission,
  calcLineAmounts,
  calcWeightedValue,
  clampPageSize,
  convertToBaseCurrency,
  currencyCodeSchema,
  decimalStringSchema,
  emailSchema,
  escapeHtml,
  formatCurrency,
  hasPermission,
  isAppError,
  isSafeHttpUrl,
  isoDateStringSchema,
  normalizeEmail,
  normalizeOptionalEmail,
  normalizePhone,
  normalizePhoneOrThrow,
  offsetPaginationSchema,
  orgDealRoom,
  orgPipelineRoom,
  orgUserRoom,
  renderSafeTemplate,
  roundMoney,
  sanitizeCsvCell,
  sumDecimals,
  uuidSchema,
  validateSafeHttpUrl,
} from "../index.js";

describe("packages/shared — contracts & socket rooms", () => {
  it("clamps page sizes into [1, MAX_PAGE_SIZE]", () => {
    expect(clampPageSize(undefined)).toBe(25);
    expect(clampPageSize(0)).toBe(1);
    expect(clampPageSize(-10)).toBe(1);
    expect(clampPageSize(50)).toBe(50);
    expect(clampPageSize(500)).toBe(MAX_PAGE_SIZE);
  });

  it("constructs tenant-scoped Socket.IO room names deterministically", () => {
    expect(orgPipelineRoom("org-1")).toBe("org:org-1:pipeline");
    expect(orgUserRoom("org-1", "user-2")).toBe("org:org-1:user:user-2");
    expect(orgDealRoom("org-1", "deal-3")).toBe("org:org-1:deal:deal-3");
  });
});

describe("packages/shared — errors", () => {
  it("instantiates all operational AppError subclasses with expected HTTP statuses", () => {
    const cases: Array<[AppError, number, string]> = [
      [new BadRequestError("bad"), 400, ErrorCode.BAD_REQUEST],
      [new ValidationError("invalid"), 400, ErrorCode.VALIDATION_ERROR],
      [new UnauthorizedError(), 401, ErrorCode.UNAUTHENTICATED],
      [new ForbiddenError(), 403, ErrorCode.FORBIDDEN],
      [new NotFoundError(), 404, ErrorCode.NOT_FOUND],
      [new ConflictError(), 409, ErrorCode.CONFLICT],
      [new VersionConflictError(2, 3), 409, ErrorCode.VERSION_CONFLICT],
      [new RateLimitedError("slow down", 30), 429, ErrorCode.RATE_LIMITED],
      [new ExternalServiceError("resend down"), 502, ErrorCode.EXTERNAL_SERVICE_ERROR],
      [new ServiceUnavailableError("busy", 5), 503, ErrorCode.SERVICE_UNAVAILABLE],
    ];

    for (const [err, expectedStatus, expectedCode] of cases) {
      expect(isAppError(err)).toBe(true);
      expect(err).toBeInstanceOf(Error);
      expect(err.statusCode).toBe(expectedStatus);
      expect(err.code).toBe(expectedCode);
      expect(err.isOperational).toBe(true);
    }

    const versionErr = new VersionConflictError(4, 5);
    expect(versionErr.expectedVersion).toBe(4);
    expect(versionErr.currentVersion).toBe(5);
    expect(versionErr.details).toEqual({ expectedVersion: 4, currentVersion: 5 });
    expect(isAppError(new Error("plain"))).toBe(false);
  });
});

describe("packages/shared — decimal money math", () => {
  it("avoids IEEE 754 floating-point drift and uses ROUND_HALF_UP", () => {
    expect(sumDecimals(["0.1", "0.2"]).toFixed(2)).toBe("0.30");
    expect(roundMoney("10.005").toFixed(2)).toBe("10.01");
    expect(roundMoney("10.004").toFixed(2)).toBe("10.00");
  });

  it("computes line subtotal, discount, tax, and total accurately", () => {
    const res = calcLineAmounts({
      quantity: "3",
      unitPrice: "199.99",
      discountPercent: "10",
      taxRate: "15",
    });

    // subtotal = 599.97; discount = 60.00 (59.997 -> ROUND_HALF_UP -> 60.00)
    // taxable = 539.97; tax = 81.00 (80.9955 -> 81.00); total = 620.97
    expect(res.lineSubtotal.toFixed(2)).toBe("599.97");
    expect(res.lineDiscount.toFixed(2)).toBe("60.00");
    expect(res.lineTax.toFixed(2)).toBe("81.00");
    expect(res.lineTotal.toFixed(2)).toBe("620.97");
  });

  it("rejects out-of-range discounts or negative quantities", () => {
    expect(() => calcLineAmounts({ quantity: -1, unitPrice: 100 })).toThrow(BadRequestError);
    expect(() => calcLineAmounts({ quantity: 1, unitPrice: 100, discountPercent: 105 })).toThrow(
      BadRequestError,
    );
  });

  it("computes weighted values, base currency conversion, and formatted strings", () => {
    expect(calcWeightedValue("25000.00", "45").toFixed(2)).toBe("11250.00");
    expect(convertToBaseCurrency("1000.00", "121.500000").toFixed(2)).toBe("121500.00");
    expect(formatCurrency("1234.5", "USD", "en-US")).toBe("$1,234.50");
  });
});

describe("packages/shared — email & E.164 phone normalization", () => {
  it("normalizes emails case-insensitively and handles blank optionals", () => {
    expect(normalizeEmail("  Alice.Smith@Example.COM  ")).toBe("alice.smith@example.com");
    expect(normalizeOptionalEmail("   ")).toBeNull();
    expect(normalizeOptionalEmail(undefined)).toBeNull();
    expect(normalizeOptionalEmail("Bob@Corp.IO")).toBe("bob@corp.io");
  });

  it("normalizes local and international numbers to canonical E.164", () => {
    expect(normalizePhone("01712-345678", "BD")).toBe("+8801712345678");
    expect(normalizePhone("+880 1712 345 678", "BD")).toBe("+8801712345678");
    expect(normalizePhone("(415) 555-2671", "US")).toBe("+14155552671");
    expect(normalizePhone("not-a-phone", "BD")).toBeNull();
    expect(normalizePhone("", "BD")).toBeNull();
    expect(() => normalizePhoneOrThrow("invalid", "BD")).toThrow(BadRequestError);
  });
});

describe("packages/shared — security (RBAC, CSV sanitize, merge tags, URL validation)", () => {
  it("enforces deterministic RBAC permissions per role", () => {
    expect(hasPermission("ADMIN", Permission.RECYCLE_BIN_PURGE)).toBe(true);
    expect(hasPermission("MANAGER", Permission.RECYCLE_BIN_PURGE)).toBe(false);
    expect(hasPermission("MANAGER", Permission.ROUTING_MANAGE)).toBe(true);
    expect(hasPermission("MANAGER", Permission.QUOTATIONS_OVERRIDE_DISCOUNT)).toBe(true);
    expect(hasPermission("REP", Permission.DEALS_MOVE)).toBe(true);
    expect(hasPermission("REP", Permission.ACTIVITIES_READ)).toBe(true);
    expect(hasPermission("MANAGER", Permission.ACTIVITIES_READ)).toBe(true);
    expect(hasPermission("ADMIN", Permission.ACTIVITIES_READ)).toBe(true);
    expect(hasPermission("REP", Permission.DEALS_REOPEN)).toBe(false);
    expect(hasPermission("REP", Permission.LEADS_EXPORT)).toBe(false);
    expect(() => assertPermission("REP", Permission.USERS_MANAGE)).toThrow(ForbiddenError);
  });

  it("neutralizes spreadsheet formula injection in CSV cells", () => {
    expect(sanitizeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(sanitizeCsvCell("+1+2")).toBe("'+1+2");
    expect(sanitizeCsvCell("-100")).toBe("'-100");
    expect(sanitizeCsvCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(sanitizeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(sanitizeCsvCell("\r=1+1")).toBe("'\r=1+1");
    expect(sanitizeCsvCell("  =HYPERLINK()")).toBe("'  =HYPERLINK()");
    expect(sanitizeCsvCell("Acme Corp")).toBe("Acme Corp");
    expect(sanitizeCsvCell(null)).toBe("");
  });

  it("renders allowlisted {{key}} merge tags with HTML escaping and blocks prototype access", () => {
    expect(escapeHtml(`<script>alert("x")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;&#x2F;script&gt;",
    );

    const rendered = renderSafeTemplate(
      "Hello {{contact_name}} from {{company_name}} ({{toString}} / {{unknown_tag}})",
      {
        contact_name: "<script>alert(1)</script>",
        company_name: "ABC & Garments",
        unknown_tag: "should_not_render",
      },
    );

    expect(rendered).toBe(
      "Hello &lt;script&gt;alert(1)&lt;&#x2F;script&gt; from ABC &amp; Garments ( / )",
    );
  });

  it("validates http/https URLs and blocks dangerous schemes and credentials", () => {
    expect(validateSafeHttpUrl("https://app.bizpilot.io/proposals/123").hostname).toBe(
      "app.bizpilot.io",
    );
    expect(isSafeHttpUrl("http://localhost:3000/forms/abc")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeHttpUrl("https://user:pass@example.com")).toBe(false);
    expect(() => validateSafeHttpUrl("javascript:void(0)")).toThrow(BadRequestError);
  });
});

describe("packages/shared — validation schemas", () => {
  it("validates common Zod building blocks", () => {
    expect(uuidSchema.safeParse("550e8400-e29b-41d4-a716-446655440000").success).toBe(true);
    expect(uuidSchema.safeParse("not-a-uuid").success).toBe(false);
    expect(emailSchema.parse("  Sales@BizPilot.IO ")).toBe("sales@bizpilot.io");
    expect(currencyCodeSchema.parse(" bdt ")).toBe("BDT");
    expect(decimalStringSchema.safeParse("1250.50").success).toBe(true);
    expect(isoDateStringSchema.safeParse("2026-12-31").success).toBe(true);
    expect(offsetPaginationSchema.parse({})).toEqual({ page: 1, pageSize: 25 });
  });
});
