import { AIProviderError } from "../ai/errors.js";

export interface ExecutionBudgetConfig {
  maxProviderCalls: number;
  maxTotalTokens: number;
  unknownUsageReservation: number;
  allowUnknownUsageReservation: boolean;
}

export interface MeasuredTokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export type BudgetDenialReason =
  | "PROVIDER_CALL_LIMIT_REACHED"
  | "TOKEN_LIMIT_REACHED"
  | "INSUFFICIENT_TOKEN_BUDGET"
  | "TOKEN_USAGE_UNAVAILABLE"
  | "ATTEMPT_IN_PROGRESS";

export type BudgetAuthorization =
  | {
      authorized: true;
    }
  | {
      authorized: false;
      reason: BudgetDenialReason;
    };

export interface ExecutionBudgetSnapshot {
  providerCalls: number;
  measuredCalls: number;
  unmeasuredCalls: number;
  reservedCalls: number;
  measuredTokens: number;
  reservedTokens: number;
  accountedTokens: number;
  remainingProviderCalls: number;
  remainingTokens: number;
  unresolvedUsage: boolean;
  attemptInProgress: boolean;
  budgetExceeded: boolean;
}

export type AttemptOutcome =
  | {
      status: "COMPLETED";
      usage?: MeasuredTokenUsage;
    }
  | {
      status: "FAILED";
      error: unknown;
      usage?: MeasuredTokenUsage;
    };

function validatePositiveInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer.`);
  }
}

function validateConfig(config: ExecutionBudgetConfig): void {
  validatePositiveInteger(config.maxProviderCalls, "maxProviderCalls");

  validatePositiveInteger(config.maxTotalTokens, "maxTotalTokens");

  validatePositiveInteger(
    config.unknownUsageReservation,
    "unknownUsageReservation",
  );

  if (typeof config.allowUnknownUsageReservation !== "boolean") {
    throw new Error("allowUnknownUsageReservation must be a boolean.");
  }
}

function hasValidUsage(
  usage: MeasuredTokenUsage | undefined,
): usage is MeasuredTokenUsage {
  return (
    usage !== undefined &&
    Number.isSafeInteger(usage.inputTokens) &&
    usage.inputTokens >= 0 &&
    Number.isSafeInteger(usage.outputTokens) &&
    usage.outputTokens >= 0 &&
    Number.isSafeInteger(usage.inputTokens + usage.outputTokens)
  );
}

function isReservableFailure(outcome: AttemptOutcome): boolean {
  return (
    outcome.status === "FAILED" &&
    outcome.error instanceof AIProviderError &&
    outcome.error.code === "SERVICE_UNAVAILABLE" &&
    outcome.error.httpStatus === 503
  );
}

export class ExecutionBudgetController {
  private readonly config: Readonly<ExecutionBudgetConfig>;

  private providerCalls = 0;
  private measuredCalls = 0;
  private unmeasuredCalls = 0;
  private reservedCalls = 0;

  private measuredTokens = 0;
  private reservedTokens = 0;

  private unresolvedUsage = false;
  private attemptInProgress = false;

  constructor(config: ExecutionBudgetConfig) {
    validateConfig(config);

    this.config = Object.freeze({ ...config });
  }

  private get accountedTokens(): number {
    return this.measuredTokens + this.reservedTokens;
  }

  canStartAttempt(): BudgetAuthorization {
    if (this.attemptInProgress) {
      return {
        authorized: false,
        reason: "ATTEMPT_IN_PROGRESS",
      };
    }

    if (this.unresolvedUsage) {
      return {
        authorized: false,
        reason: "TOKEN_USAGE_UNAVAILABLE",
      };
    }

    if (this.providerCalls >= this.config.maxProviderCalls) {
      return {
        authorized: false,
        reason: "PROVIDER_CALL_LIMIT_REACHED",
      };
    }

    if (this.accountedTokens >= this.config.maxTotalTokens) {
      return {
        authorized: false,
        reason: "TOKEN_LIMIT_REACHED",
      };
    }

    const remainingTokens = this.config.maxTotalTokens - this.accountedTokens;

    if (
      this.config.allowUnknownUsageReservation &&
      remainingTokens < this.config.unknownUsageReservation
    ) {
      return {
        authorized: false,
        reason: "INSUFFICIENT_TOKEN_BUDGET",
      };
    }

    return {
      authorized: true,
    };
  }

  startAttempt(): BudgetAuthorization {
    const authorization = this.canStartAttempt();

    if (!authorization.authorized) {
      return authorization;
    }

    this.providerCalls++;
    this.attemptInProgress = true;

    return authorization;
  }

  finishAttempt(outcome: AttemptOutcome): void {
    if (!this.attemptInProgress) {
      throw new Error("No provider attempt is in progress.");
    }

    this.attemptInProgress = false;

    if (hasValidUsage(outcome.usage)) {
      this.measuredCalls++;

      this.measuredTokens +=
        outcome.usage.inputTokens + outcome.usage.outputTokens;

      return;
    }

    this.unmeasuredCalls++;

    if (
      this.config.allowUnknownUsageReservation &&
      isReservableFailure(outcome)
    ) {
      this.reservedCalls++;

      this.reservedTokens += this.config.unknownUsageReservation;

      return;
    }

    this.unresolvedUsage = true;
  }

  getSnapshot(): ExecutionBudgetSnapshot {
    return {
      providerCalls: this.providerCalls,
      measuredCalls: this.measuredCalls,
      unmeasuredCalls: this.unmeasuredCalls,
      reservedCalls: this.reservedCalls,
      measuredTokens: this.measuredTokens,
      reservedTokens: this.reservedTokens,
      accountedTokens: this.accountedTokens,

      remainingProviderCalls: Math.max(
        0,
        this.config.maxProviderCalls - this.providerCalls,
      ),

      remainingTokens: Math.max(
        0,
        this.config.maxTotalTokens - this.accountedTokens,
      ),

      unresolvedUsage: this.unresolvedUsage,
      attemptInProgress: this.attemptInProgress,

      budgetExceeded: this.accountedTokens > this.config.maxTotalTokens,
    };
  }
}
