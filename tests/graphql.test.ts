import { describe, expect, it } from "vitest";
import { createApolloServer } from "../src/adapters/inbound/graphql/server.js";
import { ClassifyTicketUseCase } from "../src/core/application/classify-ticket.js";
import { SummarizeTextUseCase } from "../src/core/application/summarize-text.js";
import { ScriptedModel, validTicket } from "./helpers.js";

async function run(query: string, variables: Record<string, unknown>, outputs: unknown[]) {
  const model = new ScriptedModel(outputs);
  const server = createApolloServer();
  const res = await server.executeOperation(
    { query, variables },
    { contextValue: { summarize: new SummarizeTextUseCase(model), classifyTicket: new ClassifyTicketUseCase(model) } },
  );
  if (res.body.kind !== "single") throw new Error("expected single result");
  return res.body.singleResult;
}

const CLASSIFY = `query ($text: String!) {
  classifyTicket(text: $text) {
    category priority sentiment confidence team needsHumanReview
    meta { promptVersion attempts costUsd usage { inputTokens outputTokens } }
  }
}`;

describe("GraphQL API", () => {
  it("resolves classifyTicket with typed enums and metadata", async () => {
    const result = await run(CLASSIFY, { text: "Charged twice for March" }, [validTicket]);
    expect(result.errors).toBeUndefined();
    expect(result.data?.classifyTicket).toMatchObject({
      category: "BILLING",
      team: "finance-support",
      meta: { promptVersion: "classify-ticket@1.0.0", attempts: 1, usage: { inputTokens: 500 } },
    });
  });

  it("returns MODEL_OUTPUT_INVALID with issues when validation keeps failing", async () => {
    const result = await run(CLASSIFY, { text: "Charged twice for March" }, [{}, {}]);
    expect(result.errors?.[0]?.extensions).toMatchObject({ code: "MODEL_OUTPUT_INVALID", retryable: true });
    expect((result.errors?.[0]?.extensions?.issues as string[]).length).toBeGreaterThan(0);
  });

  it("returns BAD_USER_INPUT for invalid arguments", async () => {
    const result = await run(`{ summarize(text: "too short", maxWords: 50) { summary } }`, {}, []);
    expect(result.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });
});
