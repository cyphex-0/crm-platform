import { toDecimal } from "@bizpilot/shared";
import { GraphQLScalarType, Kind } from "graphql";
import { DateResolver, DateTimeResolver, JSONObjectResolver, UUIDResolver } from "graphql-scalars";

export const DecimalScalar = new GraphQLScalarType({
  name: "Decimal",
  description: "Exact arbitrary-precision decimal serialized as a string",
  serialize(value: unknown): string {
    if (typeof value === "string" || typeof value === "number" || typeof value === "bigint") {
      return toDecimal(value).toString();
    }
    if (value !== null && typeof value === "object" && "toString" in value) {
      return toDecimal(String(value)).toString();
    }
    throw new TypeError("Decimal cannot represent non-numeric value");
  },
  parseValue(value: unknown): string {
    if (typeof value !== "string" && typeof value !== "number") {
      throw new TypeError("Decimal input must be a string or number");
    }
    return toDecimal(value).toString();
  },
  parseLiteral(ast): string {
    if (ast.kind !== Kind.STRING && ast.kind !== Kind.INT && ast.kind !== Kind.FLOAT) {
      throw new TypeError("Decimal literal must be a string, int, or float");
    }
    return toDecimal(ast.value).toString();
  },
});

export const baseScalarResolvers = {
  UUID: UUIDResolver,
  DateTime: DateTimeResolver,
  Date: DateResolver,
  Decimal: DecimalScalar,
  JSONObject: JSONObjectResolver,
};
