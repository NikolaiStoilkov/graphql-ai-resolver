import { describe, expect, it } from "vitest";
import { summarySchema } from "../src/core/domain/summary.js";
import { routeTicket, TicketClassificationSchema } from "../src/core/domain/ticket.js";
import { estimateCostUsd } from "../src/core/domain/usage.js";

describe("domain", () => {
  it("routes tickets and flags low-confidence or urgent ones for review", () => {
    expect(routeTicket({ category: "BILLING", priority: "LOW", confidence: 0.9 })).toEqual({
      team: "finance-support",
      needsHumanReview: false,
    });
    expect(routeTicket({ category: "BUG", priority: "URGENT", confidence: 0.95 }).needsHumanReview).toBe(true);
    expect(routeTicket({ category: "OTHER", priority: "LOW", confidence: 0.3 }).needsHumanReview).toBe(true);
  });

  it("rejects out-of-enum categories and out-of-range confidence", () => {
    const base = { priority: "LOW", sentiment: "NEUTRAL", summary: "s", reasoning: "r" };
    expect(TicketClassificationSchema.safeParse({ ...base, category: "SALES", confidence: 0.5 }).success).toBe(false);
    expect(TicketClassificationSchema.safeParse({ ...base, category: "BUG", confidence: 1.4 }).success).toBe(false);
  });

  it("enforces the summary word budget with 15% slack", () => {
    const schema = summarySchema(10);
    const ok = { summary: "one two three four five six seven eight nine ten eleven", keyPoints: [], language: "en" };
    expect(schema.safeParse(ok).success).toBe(true);
    expect(schema.safeParse({ ...ok, summary: "word ".repeat(13) }).success).toBe(false);
  });

  it("estimates cost including cache pricing", () => {
    const cost = estimateCostUsd("claude-opus-5-5", {
      inputTokens: 1_000_000,
      outputTokens: 100_000,
      cacheReadInputTokens: 0,
      cacheCreationInputTokens: 0,
    });
    expect(cost).toBe(6);
    expect(estimateCostUsd("unknown", { inputTokens: 1, outputTokens: 1, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 })).toBeNull();
  });
});
