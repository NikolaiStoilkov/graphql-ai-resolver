import { ClaudeLanguageModel } from "../adapters/outbound/claude-language-model.js";
import { HeuristicLanguageModel } from "../adapters/outbound/heuristic-language-model.js";
import type { GraphQLContext } from "../adapters/inbound/graphql/resolvers.js";
import { ClassifyTicketUseCase } from "../core/application/classify-ticket.js";
import { SummarizeTextUseCase } from "../core/application/summarize-text.js";
import type { LanguageModel } from "../core/ports/language-model.js";

/** Composition root. */
export function createContext(env = process.env): GraphQLContext {
  const model: LanguageModel =
    env.LLM_PROVIDER === "fake" ? new HeuristicLanguageModel() : new ClaudeLanguageModel(env.CLAUDE_MODEL || undefined);
  return {
    summarize: new SummarizeTextUseCase(model),
    classifyTicket: new ClassifyTicketUseCase(model),
  };
}
