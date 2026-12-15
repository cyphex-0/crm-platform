import { Decimal } from "decimal.js";
import { BadRequestError } from "../errors/app-error.js";

const MoneyDecimal = Decimal.clone({
  precision: 34,
  rounding: Decimal.ROUND_HALF_UP,
});

export type DecimalInput = Decimal.Value;

export interface LineAmountInput {
  quantity: DecimalInput;
  unitPrice: DecimalInput;
  discountPercent?: DecimalInput;
  taxRate?: DecimalInput;
}

export interface LineAmountResult {
  lineSubtotal: Decimal;
  lineDiscount: Decimal;
  lineTax: Decimal;
  lineTotal: Decimal;
}

/**
 * Converts any valid numeric/string input into an arbitrary-precision Decimal.
 */
export function toDecimal(value: DecimalInput): Decimal {
  try {
    const parsed = new MoneyDecimal(value);
    if (!parsed.isFinite()) {
      throw new BadRequestError("Monetary value must be finite");
    }
    return parsed;
  } catch (error) {
    if (error instanceof BadRequestError) {
      throw error;
    }
    throw new BadRequestError("Invalid decimal value", { value: String(value) }, error);
  }
}

/**
 * Rounds a Decimal to the specified scale (default 2dp) using deterministic ROUND_HALF_UP.
 */
export function roundMoney(value: DecimalInput, decimalPlaces = 2): Decimal {
  return toDecimal(value).toDecimalPlaces(decimalPlaces, Decimal.ROUND_HALF_UP);
}

/**
 * Computes line subtotal, discount, tax, and total with deterministic ROUND_HALF_UP precision.
 */
export function calcLineAmounts(input: LineAmountInput): LineAmountResult {
  const quantity = toDecimal(input.quantity);
  const unitPrice = toDecimal(input.unitPrice);
  const discountPercent = toDecimal(input.discountPercent ?? 0);
  const taxRate = toDecimal(input.taxRate ?? 0);

  if (quantity.isNegative() || unitPrice.isNegative()) {
    throw new BadRequestError("Quantity and unitPrice cannot be negative");
  }
  if (discountPercent.isNegative() || discountPercent.greaterThan(100)) {
    throw new BadRequestError("discountPercent must be between 0 and 100");
  }
  if (taxRate.isNegative() || taxRate.greaterThan(100)) {
    throw new BadRequestError("taxRate must be between 0 and 100");
  }

  const hundred = new MoneyDecimal(100);
  const lineSubtotal = roundMoney(quantity.mul(unitPrice));
  const lineDiscount = roundMoney(lineSubtotal.mul(discountPercent).div(hundred));
  const taxableAmount = lineSubtotal.sub(lineDiscount);
  const lineTax = roundMoney(taxableAmount.mul(taxRate).div(hundred));
  const lineTotal = roundMoney(taxableAmount.add(lineTax));

  return {
    lineSubtotal,
    lineDiscount,
    lineTax,
    lineTotal,
  };
}

/**
 * Sums a sequence of monetary values without IEEE 754 floating-point drift.
 */
export function sumDecimals(values: readonly DecimalInput[], decimalPlaces = 2): Decimal {
  let acc = new MoneyDecimal(0);
  for (const val of values) {
    acc = acc.add(toDecimal(val));
  }
  return roundMoney(acc, decimalPlaces);
}

/**
 * Computes probability-weighted deal value (`amount * (winProbabilityPercent / 100)`).
 */
export function calcWeightedValue(
  amount: DecimalInput,
  winProbabilityPercent: DecimalInput,
): Decimal {
  const amt = toDecimal(amount);
  const prob = toDecimal(winProbabilityPercent);
  if (prob.isNegative() || prob.greaterThan(100)) {
    throw new BadRequestError("winProbabilityPercent must be between 0 and 100");
  }
  return roundMoney(amt.mul(prob).div(100));
}

/**
 * Converts a native currency amount into the organization's base currency.
 */
export function convertToBaseCurrency(
  amount: DecimalInput,
  exchangeRateToBase: DecimalInput,
): Decimal {
  const rate = toDecimal(exchangeRateToBase);
  if (rate.lessThanOrEqualTo(0)) {
    throw new BadRequestError("exchangeRateToBase must be greater than 0");
  }
  return roundMoney(toDecimal(amount).mul(rate));
}

/**
 * Formats a Decimal amount for display using `Intl.NumberFormat` while preserving 2dp rounding.
 */
export function formatCurrency(
  amount: DecimalInput,
  currencyCode: string,
  locale = "en-US",
): string {
  const rounded = roundMoney(amount);
  const normalizedCode = currencyCode.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalizedCode)) {
    throw new BadRequestError("Currency code must be a 3-letter ISO-4217 code", {
      currencyCode,
    });
  }

  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: normalizedCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(rounded.toFixed(2)));
  } catch {
    return `${normalizedCode} ${rounded.toFixed(2)}`;
  }
}
