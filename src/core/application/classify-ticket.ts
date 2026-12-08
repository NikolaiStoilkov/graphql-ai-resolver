import { InvalidInputError } from "../domain/errors.js";
import { routeTicket, TicketClassificationSchema } from "../domain/ticket.js";
import type { ClassifyTicket, ClassifyTicketResult } from "../ports/inbound.js";
import type { LanguageModel } from "../ports/language-model.js";
import {
  CLASSIFY_TICKET_PROMPT_VERSION,
  CLASSIFY_TICKET_SYSTEM,
  classifyTicketUserMessage,
} from "./prompts/classify-ticket.js";
import { runStructured } from "./run-structured.js";

export const MAX_TICKET_CHARS = 20_000;

export class ClassifyTicketUseCase implements ClassifyTicket {
  constructor(private readonly model: LanguageModel) {}

  async execute({ text }: { text: string }): Promise<ClassifyTicketResult> {
    const ticket = text?.trim() ?? "";
    if (ticket.length < 3) throw new InvalidInputError("Ticket text is too short to classify.");
    if (ticket.length > MAX_TICKET_CHARS) throw new InvalidInputError(`Ticket text exceeds ${MAX_TICKET_CHARS} characters.`);

    const { data, meta } = await runStructured(
      this.model,
      {
        system: CLASSIFY_TICKET_SYSTEM,
        messages: [{ role: "user", content: classifyTicketUserMessage(ticket) }],
        schema: TicketClassificationSchema,
        maxTokens: 2000,
        effort: "low",
      },
      CLASSIFY_TICKET_PROMPT_VERSION,
    );
    return { ...data, ...routeTicket(data), meta };
  }
}
