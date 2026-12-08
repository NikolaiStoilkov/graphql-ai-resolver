export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
}

/** USD per million tokens. */
const PRICING: Record<string, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-fable-5-2": { input: 8, output: 40 },
};

/** Estimated request cost; cache reads bill at 0.1x input, cache writes at 1.25x. */
export function estimateCostUsd(model: string, u: TokenUsage): number | null {
  const p = PRICING[model];
  if (!p) return null;
  const input = u.inputTokens + u.cacheReadInputTokens * 0.1 + u.cacheCreationInputTokens * 1.25;
  return Number(((input * p.input + u.outputTokens * p.output) / 1_000_000).toFixed(6));
}

export interface CallMetadata {
  model: string;
  promptVersion: string;
  latencyMs: number;
  attempts: number;
  usage: TokenUsage;
  costUsd: number | null;
}
