import type { z } from "zod";
import { InvalidModelOutputError } from "../domain/errors.js";
import { estimateCostUsd, type CallMetadata, type TokenUsage } from "../domain/usage.js";
import type { LanguageModel, StructuredRequest } from "../ports/language-model.js";

export interface StructuredTaskResult<T> {
  data: T;
  meta: CallMetadata;
}

const addUsage = (a: TokenUsage, b: TokenUsage): TokenUsage => ({
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
  cacheReadInputTokens: a.cacheReadInputTokens + b.cacheReadInputTokens,
  cacheCreationInputTokens: a.cacheCreationInputTokens + b.cacheCreationInputTokens,
});

/**
 * Calls the model, validates the JSON with Zod, and on failure retries once,
 * telling the model exactly which validation rules it broke.
 */
export async function runStructured<T>(
  model: LanguageModel,
  request: StructuredRequest<T>,
  promptVersion: string,
  { maxAttempts = 2, now = () => performance.now() } = {},
): Promise<StructuredTaskResult<T>> {
  const started = now();
  let usage: TokenUsage = { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 };
  let messages = request.messages;
  let issues: string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await model.generateStructured({ ...request, messages });
    usage = addUsage(usage, response.usage);

    const parsed = (request.schema as z.ZodType<T>).safeParse(response.output);
    if (parsed.success) {
      return {
        data: parsed.data,
        meta: {
          model: response.model,
          promptVersion,
          latencyMs: Math.round(now() - started),
          attempts: attempt,
          usage,
          costUsd: estimateCostUsd(response.model, usage),
        },
      };
    }

    issues = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    messages = [
      ...request.messages,
      { role: "assistant", content: JSON.stringify(response.output) },
      {
        role: "user",
        content: `That JSON failed validation:\n${issues.map((i) => `- ${i}`).join("\n")}\nReturn corrected JSON.`,
      },
    ];
  }

  throw new InvalidModelOutputError("Model output failed schema validation.", issues);
}
