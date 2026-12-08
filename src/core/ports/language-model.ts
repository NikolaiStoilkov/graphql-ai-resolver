import type { z } from "zod";
import type { TokenUsage } from "../domain/usage.js";

export interface StructuredRequest<T> {
  system: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  /** Used by the adapter to constrain decoding. The application re-validates the result. */
  schema: z.ZodType<T>;
  maxTokens?: number;
  effort?: "low" | "medium" | "high";
}

export interface StructuredResponse {
  /** Parsed JSON, deliberately untyped: callers must validate it. */
  output: unknown;
  model: string;
  usage: TokenUsage;
}

/** Outbound port: any LLM that can return JSON for a schema. */
export interface LanguageModel {
  generateStructured<T>(request: StructuredRequest<T>): Promise<StructuredResponse>;
}
