import Anthropic, { CredentialsError } from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { InvalidModelOutputError, ModelRefusedError, ModelUnavailableError } from "../../core/domain/errors.js";
import type { LanguageModel, StructuredRequest, StructuredResponse } from "../../core/ports/language-model.js";

/**
 * Claude adapter for the LanguageModel port.
 * Structured outputs constrain decoding to the JSON schema derived from the Zod
 * schema; validation still happens in the application layer (defence in depth).
 */
export class ClaudeLanguageModel implements LanguageModel {
  private readonly client: Anthropic;

  constructor(
    private readonly model = "claude-opus-5-5",
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic();
  }

  async generateStructured<T>(request: StructuredRequest<T>): Promise<StructuredResponse> {
    let response: Anthropic.Beta.BetaMessage;
    try {
      response = await this.client.beta.messages.create({
        model: this.model,
        max_tokens: request.maxTokens ?? 4000,
        output_config: { effort: request.effort ?? "low", format: betaZodOutputFormat(request.schema) },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: request.system, cache_control: { type: "ephemeral" } }],
        messages: request.messages,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (response.stop_reason === "refusal") throw new ModelRefusedError("The model declined this request.");
    if (response.stop_reason === "max_tokens") throw new InvalidModelOutputError("The model hit max_tokens before finishing.");

    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    let output: unknown;
    try {
      output = JSON.parse(text);
    } catch {
      output = text; // let schema validation report it (and trigger the retry)
    }

    return {
      output,
      model: response.model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheReadInputTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheCreationInputTokens: response.usage.cache_creation_input_tokens ?? 0,
      },
    };
  }
}

function mapError(error: unknown): Error {
  console.error("[ClaudeLanguageModel]", error);
  if (error instanceof CredentialsError) return new ModelUnavailableError("No Claude credentials found. Run `ant auth login` or set ANTHROPIC_API_KEY, then restart the server.", false);
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError)
    return new ModelUnavailableError("Claude credentials are missing or invalid.", false);
  if (error instanceof Anthropic.RateLimitError) return new ModelUnavailableError("Rate limited by the model provider.");
  if (error instanceof Anthropic.BadRequestError) return new ModelUnavailableError(`Bad request: ${error.message}`, false);
  if (error instanceof Anthropic.APIError) return new ModelUnavailableError(`Model provider error (${error.status ?? "network"}).`);
  return new ModelUnavailableError("Could not reach the model provider.");
}
