import type { LanguageModel, StructuredRequest, StructuredResponse } from "../src/core/ports/language-model.js";

/** Returns queued outputs in order and records every request. */
export class ScriptedModel implements LanguageModel {
  readonly requests: StructuredRequest<unknown>[] = [];
  constructor(private readonly outputs: unknown[]) {}

  async generateStructured<T>(request: StructuredRequest<T>): Promise<StructuredResponse> {
    this.requests.push(request as StructuredRequest<unknown>);
    const output = this.outputs.shift();
    return {
      output,
      model: "claude-opus-5-5",
      usage: { inputTokens: 500, outputTokens: 100, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 },
    };
  }
}

export const validTicket = {
  category: "BILLING",
  priority: "HIGH",
  sentiment: "NEGATIVE",
  confidence: 0.92,
  summary: "Customer was charged twice for the March invoice.",
  reasoning: "Duplicate charge, wants a refund.",
};
