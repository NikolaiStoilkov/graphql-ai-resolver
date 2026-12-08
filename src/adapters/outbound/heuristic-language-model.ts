import type { LanguageModel, StructuredRequest, StructuredResponse } from "../../core/ports/language-model.js";

const RULES: Array<[RegExp, string]> = [
  [/\b(invoice|charged?|refund|billing|payment|credit card|subscription|price|plan)\b/i, "BILLING"],
  [/\b(password|log ?in|sign ?in|2fa|sso|locked|invite|permission|access)\b/i, "ACCOUNT_ACCESS"],
  [/\b(error|crash|bug|broken|500|doesn'?t work|not working|fails?|stopped)\b/i, "BUG"],
  [/\b(would be (great|nice)|feature|please add|could you add|wish|support for)\b/i, "FEATURE_REQUEST"],
  [/\b(how (do|can|to)|where (is|can)|is it possible)\b/i, "HOW_TO"],
];

/**
 * Offline stand-in for an LLM (LLM_PROVIDER=fake). Keyword rules for tickets and
 * lead sentences for summaries. Deliberately naive — a useful baseline for evals.
 */
export class HeuristicLanguageModel implements LanguageModel {
  async generateStructured<T>(request: StructuredRequest<T>): Promise<StructuredResponse> {
    const content = request.messages.at(-1)?.content ?? "";
    const output = content.includes("<ticket>") ? this.classify(content) : this.summarize(content);
    return {
      output,
      model: "heuristic-v1",
      usage: { inputTokens: Math.ceil(content.length / 4), outputTokens: 60, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 },
    };
  }

  private classify(text: string) {
    const category = RULES.find(([re]) => re.test(text))?.[1] ?? "OTHER";
    const urgent = /\b(down|outage|all users|data loss|breach|asap|urgent)\b/i.test(text);
    const angry = /(!{2,}|\bunacceptable\b|\bfurious\b|\bterrible\b|\bworst\b)/i.test(text);
    const happy = /\b(thanks|love|great|awesome)\b/i.test(text);
    const firstLine = text.replace(/<\/?ticket>/g, "").trim().split("\n")[0]!.slice(0, 120);
    return {
      category,
      priority: urgent ? "URGENT" : category === "BUG" || category === "BILLING" ? "HIGH" : "LOW",
      sentiment: angry ? "NEGATIVE" : happy ? "POSITIVE" : "NEUTRAL",
      confidence: category === "OTHER" ? 0.4 : 0.7,
      summary: firstLine || "Ticket",
      reasoning: `Keyword match for ${category}.`,
    };
  }

  private summarize(content: string) {
    const max = Number(/at most (\d+) words/.exec(content)?.[1] ?? 60);
    const body = /<text>\n([\s\S]*)\n<\/text>/.exec(content)?.[1] ?? content;
    const sentences = body.match(/[^.!?]+[.!?]/g) ?? [body];
    const words = sentences.join(" ").split(/\s+/).filter(Boolean).slice(0, max);
    return { summary: words.join(" "), keyPoints: sentences.slice(0, 3).map((s) => s.trim()), language: "en" };
  }
}
