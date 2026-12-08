import { z } from "zod";

export const TICKET_CATEGORIES = ["BILLING", "BUG", "ACCOUNT_ACCESS", "FEATURE_REQUEST", "HOW_TO", "OTHER"] as const;
export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const SENTIMENTS = ["NEGATIVE", "NEUTRAL", "POSITIVE"] as const;

/** Contract for what the model must return when classifying a ticket. */
export const TicketClassificationSchema = z.object({
  category: z.enum(TICKET_CATEGORIES),
  priority: z.enum(TICKET_PRIORITIES),
  sentiment: z.enum(SENTIMENTS),
  confidence: z.number().min(0).max(1).describe("0..1, how sure you are about the category"),
  summary: z.string().min(1).max(200).describe("One-line summary of the customer's problem"),
  reasoning: z.string().min(1).describe("One or two sentences explaining the category and priority"),
});

export type TicketCategory = (typeof TICKET_CATEGORIES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export type TicketClassification = z.infer<typeof TicketClassificationSchema>;

/** Routing is business logic, so it lives in the domain — not in the prompt. */
const ROUTING: Record<TicketCategory, string> = {
  BILLING: "finance-support",
  BUG: "engineering-triage",
  ACCOUNT_ACCESS: "identity-support",
  FEATURE_REQUEST: "product",
  HOW_TO: "customer-success",
  OTHER: "general-support",
};

export function routeTicket(c: Pick<TicketClassification, "category" | "priority" | "confidence">): {
  team: string;
  needsHumanReview: boolean;
} {
  return {
    team: ROUTING[c.category],
    needsHumanReview: c.confidence < 0.6 || c.priority === "URGENT",
  };
}
