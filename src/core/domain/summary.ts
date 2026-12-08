import { z } from "zod";

export const SUMMARY_STYLES = ["PARAGRAPH", "BULLETS", "TLDR"] as const;
export type SummaryStyle = (typeof SUMMARY_STYLES)[number];

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** The schema depends on the request: the word budget is enforced after generation. */
export function summarySchema(maxWords: number) {
  return z.object({
    summary: z
      .string()
      .min(1)
      .refine((s) => countWords(s) <= Math.ceil(maxWords * 1.15), {
        message: `summary must be at most ${maxWords} words`,
      }),
    keyPoints: z.array(z.string().min(1)).max(7),
    language: z.string().describe("ISO 639-1 code of the input language, e.g. 'en'"),
  });
}

export type Summary = z.infer<ReturnType<typeof summarySchema>>;
