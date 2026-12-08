import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { ClaudeLanguageModel } from "../src/adapters/outbound/claude-language-model.js";
import { summarySchema } from "../src/core/domain/summary.js";
import { TicketClassificationSchema } from "../src/core/domain/ticket.js";
import { ModelRefusedError } from "../src/core/domain/errors.js";
import { validTicket } from "./helpers.js";

const usage = { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 80, cache_creation_input_tokens: 0 };

function fakeClient(response: object) {
  const create = vi.fn().mockResolvedValue(response);
  return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

describe("ClaudeLanguageModel", () => {
  it("sends a JSON-schema output format and parses the text block", async () => {
    const { client, create } = fakeClient({
      model: "claude-opus-5-5",
      stop_reason: "end_turn",
      usage,
      content: [{ type: "text", text: JSON.stringify(validTicket) }],
    });
    const res = await new ClaudeLanguageModel("claude-opus-5-5", client).generateStructured({
      system: "sys",
      messages: [{ role: "user", content: "hi" }],
      schema: TicketClassificationSchema,
    });

    expect(res.output).toEqual(validTicket);
    expect(res.usage).toEqual({ inputTokens: 100, outputTokens: 20, cacheReadInputTokens: 80, cacheCreationInputTokens: 0 });
    const params = create.mock.calls[0]![0];
    expect(params.output_config.format.type).toBe("json_schema");
    expect(params.output_config.format.schema.properties.category.enum).toContain("BUG");
  });

  it("builds an output format for a refined (word-budget) schema", async () => {
    const { client, create } = fakeClient({
      model: "m",
      stop_reason: "end_turn",
      usage,
      content: [{ type: "text", text: '{"summary":"ok","keyPoints":[],"language":"en"}' }],
    });
    await new ClaudeLanguageModel("m", client).generateStructured({ system: "s", messages: [], schema: summarySchema(50) });
    expect(create.mock.calls[0]![0].output_config.format.schema.properties.summary.type).toBe("string");
  });

  it("maps refusals to ModelRefusedError", async () => {
    const { client } = fakeClient({ model: "m", stop_reason: "refusal", usage, content: [] });
    await expect(
      new ClaudeLanguageModel("m", client).generateStructured({ system: "s", messages: [], schema: TicketClassificationSchema }),
    ).rejects.toBeInstanceOf(ModelRefusedError);
  });
});
