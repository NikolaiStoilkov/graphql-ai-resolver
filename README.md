# GraphQL AI Resolver

A GraphQL API (Apollo Server 5 + TypeScript) where two fields are backed by Claude:

```graphql
summarize(text: String!, maxWords: Int = 120, style: SummaryStyle = PARAGRAPH): Summary!
classifyTicket(text: String!): TicketClassification!
```

The point: show how an LLM fits into an API you already know **without leaking free-form
text into a typed schema**.

1. The resolver calls a use case through an inbound port.
2. The use case asks the `LanguageModel` port for JSON matching a **Zod schema**
   (the Claude adapter turns it into a JSON-schema structured output).
3. The result is **validated with Zod again**. If it fails, the model gets one retry with the exact
   validation issues; if that fails too, the client gets a typed `MODEL_OUTPUT_INVALID` error.
4. Business rules (team routing, "needs human review") are applied in the domain, not in the prompt.
5. Every response carries `meta`: model, prompt version, latency, attempts, tokens and estimated cost —
   which is what [`llm-eval-harness`](https://github.com/NikolaiStoilkov/llm-eval-harness) consumes.

## Architecture (hexagonal)

```
src/
├── core/
│   ├── domain/        ticket.ts (schema + routing), summary.ts (word-budget schema), usage.ts (cost), errors
│   ├── ports/         inbound.ts (SummarizeText, ClassifyTicket), language-model.ts (outbound)
│   └── application/   use cases, runStructured (validate + retry), versioned prompts/
├── adapters/
│   ├── inbound/graphql   schema.graphql, resolvers, Apollo server factory
│   └── outbound          ClaudeLanguageModel, HeuristicLanguageModel (offline baseline)
└── main/              composition root + standalone server
```

## Run

```bash
npm install
cp .env.example .env
ant auth login   # or set ANTHROPIC_API_KEY in .env
npm run dev      # http://localhost:4000 (Apollo Sandbox)
```

Offline, with the keyword baseline instead of Claude:

```bash
LLM_PROVIDER=fake npm run dev
```

## Example

```graphql
query {
  classifyTicket(text: "We were charged twice for the March invoice. Please refund one of them.") {
    category priority sentiment confidence team needsHumanReview reasoning
    meta { model promptVersion latencyMs attempts costUsd usage { inputTokens outputTokens } }
  }
}
```

```json
{
  "category": "BILLING", "priority": "HIGH", "sentiment": "NEGATIVE", "confidence": 0.96,
  "team": "finance-support", "needsHumanReview": false,
  "meta": { "model": "claude-opus-5-5", "promptVersion": "classify-ticket@1.0.0", "attempts": 1, "...": "..." }
}
```

### Errors

| `extensions.code` | Meaning |
| --- | --- |
| `BAD_USER_INPUT` | invalid arguments (too short, `maxWords` out of range, …) |
| `MODEL_OUTPUT_INVALID` | output failed Zod validation twice; `extensions.issues` lists why |
| `MODEL_REFUSED` | the model declined the request |
| `MODEL_UNAVAILABLE` | provider error / rate limit / missing credentials (`retryable` tells you which) |

## Tests

```bash
npm test        # domain, use cases (retry logic), Claude adapter, GraphQL execution — no network
npm run typecheck
```
