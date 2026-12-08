import { startStandaloneServer } from "@apollo/server/standalone";
import { createApolloServer } from "../adapters/inbound/graphql/server.js";
import { createContext } from "./container.js";

const context = createContext();
const { url } = await startStandaloneServer(createApolloServer(), {
  listen: { port: Number(process.env.PORT ?? 4000) },
  context: async () => context,
});
console.log(`GraphQL API ready at ${url} (provider: ${process.env.LLM_PROVIDER ?? "claude"})`);
