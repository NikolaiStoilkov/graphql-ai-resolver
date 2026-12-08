import { readFileSync } from "node:fs";
import { ApolloServer } from "@apollo/server";
import { resolvers, type GraphQLContext } from "./resolvers.js";

export const typeDefs = readFileSync(new URL("./schema.graphql", import.meta.url), "utf8");

export function createApolloServer() {
  return new ApolloServer<GraphQLContext>({ typeDefs, resolvers });
}
