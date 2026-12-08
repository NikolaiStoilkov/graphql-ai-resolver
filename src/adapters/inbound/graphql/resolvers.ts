import { GraphQLError } from "graphql";
import {
  DomainError,
  InvalidModelOutputError,
  ModelUnavailableError,
} from "../../../core/domain/errors.js";
import type { SummaryStyle } from "../../../core/domain/summary.js";
import type { ClassifyTicket, SummarizeText } from "../../../core/ports/inbound.js";

export interface GraphQLContext {
  summarize: SummarizeText;
  classifyTicket: ClassifyTicket;
}

/** Driving adapter: thin resolvers that delegate to inbound ports and translate errors. */
export const resolvers = {
  Query: {
    health: () => "ok",

    summarize: (_: unknown, args: { text: string; maxWords: number; style: SummaryStyle }, ctx: GraphQLContext) =>
      withErrors(() => ctx.summarize.execute(args)),

    classifyTicket: (_: unknown, args: { text: string }, ctx: GraphQLContext) =>
      withErrors(() => ctx.classifyTicket.execute(args)),
  },
};

async function withErrors<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof DomainError) {
      throw new GraphQLError(error.message, {
        extensions: {
          code: error.code,
          retryable: error instanceof ModelUnavailableError ? error.retryable : error instanceof InvalidModelOutputError,
          ...(error instanceof InvalidModelOutputError ? { issues: error.issues } : {}),
        },
      });
    }
    throw error;
  }
}
