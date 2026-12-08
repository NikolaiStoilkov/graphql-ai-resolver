export abstract class DomainError extends Error {
  abstract readonly code: string;
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Bad arguments from the client. GraphQL code: BAD_USER_INPUT */
export class InvalidInputError extends DomainError {
  readonly code = "BAD_USER_INPUT";
}

/** The model output failed schema validation even after a retry. GraphQL code: MODEL_OUTPUT_INVALID */
export class InvalidModelOutputError extends DomainError {
  readonly code = "MODEL_OUTPUT_INVALID";
  constructor(
    message: string,
    readonly issues: string[] = [],
  ) {
    super(message);
  }
}

/** The model declined the request. GraphQL code: MODEL_REFUSED */
export class ModelRefusedError extends DomainError {
  readonly code = "MODEL_REFUSED";
}

/** Provider unavailable, rate limited or misconfigured. GraphQL code: MODEL_UNAVAILABLE */
export class ModelUnavailableError extends DomainError {
  readonly code = "MODEL_UNAVAILABLE";
  constructor(
    message: string,
    readonly retryable = true,
  ) {
    super(message);
  }
}
