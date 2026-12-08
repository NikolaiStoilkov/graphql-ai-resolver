import { describe, expect, it } from "vitest";
import { ClassifyTicketUseCase } from "../src/core/application/classify-ticket.js";
import { SummarizeTextUseCase } from "../src/core/application/summarize-text.js";
import { InvalidInputError, InvalidModelOutputError } from "../src/core/domain/errors.js";
import { ScriptedModel, validTicket } from "./helpers.js";

const longText = "The quarterly review covered revenue, hiring and the new data platform. ".repeat(5);

describe("ClassifyTicketUseCase", () => {
  it("returns validated data enriched with routing and call metadata", async () => {
    const model = new ScriptedModel([validTicket]);
    const result = await new ClassifyTicketUseCase(model).execute({ text: "I was charged twice!" });

    expect(result).toMatchObject({ category: "BILLING", team: "finance-support", needsHumanReview: false });
    expect(result.meta).toMatchObject({ attempts: 1, promptVersion: "classify-ticket@1.0.0", model: "claude-opus-5-5" });
    expect(result.meta.costUsd).toBeCloseTo(0.004);
    expect(model.requests[0]!.messages[0]!.content).toContain("<ticket>");
  });

  it("retries once with the validation errors, then succeeds", async () => {
    const model = new ScriptedModel([{ ...validTicket, category: "SALES" }, validTicket]);
    const result = await new ClassifyTicketUseCase(model).execute({ text: "I was charged twice!" });

    expect(result.meta.attempts).toBe(2);
    expect(result.meta.usage.inputTokens).toBe(1000);
    const retry = model.requests[1]!.messages;
    expect(retry.at(-1)!.content).toMatch(/category/);
  });

  it("fails with InvalidModelOutputError after two invalid outputs", async () => {
    const model = new ScriptedModel([{ nope: true }, { still: "wrong" }]);
    await expect(new ClassifyTicketUseCase(model).execute({ text: "help me please" })).rejects.toBeInstanceOf(
      InvalidModelOutputError,
    );
  });

  it("rejects empty tickets without calling the model", async () => {
    const model = new ScriptedModel([]);
    await expect(new ClassifyTicketUseCase(model).execute({ text: " " })).rejects.toBeInstanceOf(InvalidInputError);
    expect(model.requests).toHaveLength(0);
  });
});

describe("SummarizeTextUseCase", () => {
  it("returns the summary with a word count", async () => {
    const model = new ScriptedModel([{ summary: "Revenue, hiring and data platform were reviewed.", keyPoints: ["Revenue"], language: "en" }]);
    const result = await new SummarizeTextUseCase(model).execute({ text: longText, maxWords: 20, style: "TLDR" });
    expect(result.wordCount).toBe(7);
    expect(model.requests[0]!.messages[0]!.content).toMatch(/single punchy sentence/);
  });

  it("retries when the summary exceeds the word budget", async () => {
    const tooLong = { summary: "word ".repeat(40), keyPoints: [], language: "en" };
    const ok = { summary: "Short and sweet summary.", keyPoints: [], language: "en" };
    const result = await new SummarizeTextUseCase(new ScriptedModel([tooLong, ok])).execute({ text: longText, maxWords: 10 });
    expect(result.meta.attempts).toBe(2);
  });

  it("validates arguments", async () => {
    const uc = new SummarizeTextUseCase(new ScriptedModel([]));
    await expect(uc.execute({ text: "too short" })).rejects.toBeInstanceOf(InvalidInputError);
    await expect(uc.execute({ text: longText, maxWords: 5 })).rejects.toBeInstanceOf(InvalidInputError);
  });
});
