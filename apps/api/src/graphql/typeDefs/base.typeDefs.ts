export const baseTypeDefs = /* GraphQL */ `
  scalar UUID
  scalar DateTime
  scalar Date
  scalar Decimal
  scalar JSONObject

  type Query {
    health: String!
    serverTime: DateTime!
  }
`;
