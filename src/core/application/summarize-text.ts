import { InvalidInputError } from "../domain/errors.js";
import { countWords, summarySchema, SUMMARY_STYLES, type SummaryStyle } from "../domain/summary.js";
import type { SummarizeCommand, SummarizeResult, SummarizeText } from "../ports/inbound.js";
import type { LanguageModel } from "../ports/language-model.js";
import { SUMMARIZE_PROMPT_VERSION, SUMMARIZE_SYSTEM, summarizeUserMessage } from "./prompts/summarize.js";
import { runStructured } from "./run-structured.js";

export const MAX_TEXT_CHARS = 200_000;

export class SummarizeTextUseCase implements SummarizeText {
  constructor(private readonly model: LanguageModel) {}

  async execute({ text, maxWords = 120, style = "PARAGRAPH" }: SummarizeCommand): Promise<SummarizeResult> {
    const input = text?.trim() ?? "";
    if (countWords(input) < 20) throw new InvalidInputError("Text must contain at least 20 words to summarize.");
    if (input.length > MAX_TEXT_CHARS) throw new InvalidInputError(`Text exceeds ${MAX_TEXT_CHARS} characters.`);
    if (!Number.isInteger(maxWords) || maxWords < 10 || maxWords > 500)
      throw new InvalidInputError("maxWords must be an integer between 10 and 500.");
    if (!SUMMARY_STYLES.includes(style as SummaryStyle)) throw new InvalidInputError(`Unknown style ${style}.`);

    const { data, meta } = await runStructured(
      this.model,
      {
        system: SUMMARIZE_SYSTEM,
        messages: [{ role: "user", content: summarizeUserMessage(input, maxWords, style) }],
        schema: summarySchema(maxWords),
        maxTokens: 4000,
        effort: "low",
      },
      SUMMARIZE_PROMPT_VERSION,
    );
    return { ...data, wordCount: countWords(data.summary), meta };
  }
}
