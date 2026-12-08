import type { Summary, SummaryStyle } from "../domain/summary.js";
import type { TicketClassification } from "../domain/ticket.js";
import type { CallMetadata } from "../domain/usage.js";

export interface SummarizeCommand {
  text: string;
  maxWords?: number;
  style?: SummaryStyle;
}
export interface SummarizeResult extends Summary {
  wordCount: number;
  meta: CallMetadata;
}

export interface ClassifyTicketResult extends TicketClassification {
  team: string;
  needsHumanReview: boolean;
  meta: CallMetadata;
}

export interface SummarizeText {
  execute(command: SummarizeCommand): Promise<SummarizeResult>;
}

export interface ClassifyTicket {
  execute(command: { text: string }): Promise<ClassifyTicketResult>;
}
