import {
  deriveAssessmentStatus,
  ValidationResultSchema,
  type ValidationResult,
} from "@constructqa/shared";
import type { AIProvider, AIProviderResult } from "../ai/types.js";
import { buildAIContext } from "../ai/context.js";
import { validateAIOutput } from "../ai/validation/output-validator.js";
import type {
  AISafeguardAdmissionInput,
  AISafeguardController,
} from "../security/ai-safeguards.js";
import { assessIssue } from "./engine.js";
import type { ValidationContext } from "./types.js";

export interface HybridAssessmentOptions {
  enableAI?: boolean;
  provider?: AIProvider;
  maxCandidates?: number;
  signal?: AbortSignal;
  aiSafeguards?: AISafeguardController;
  safeguardInput?: AISafeguardAdmissionInput;
  assessmentDependencies?: Parameters<typeof assessIssue>[1];
}

function withAIAnalysis(
  result: ValidationResult,
  aiAnalysis: ValidationResult["aiAnalysis"],
): ValidationResult {
  return ValidationResultSchema.parse({
    ...result,
    aiAnalysis,
  });
}

function skippedAnalysis(
  result: ValidationResult,
  reason: string,
): ValidationResult {
  return withAIAnalysis(result, {
    status: "SKIPPED",
    reason,
  });
}

function failedAnalysis(
  result: ValidationResult,
  reason: string,
  model?: string,
): ValidationResult {
  return withAIAnalysis(result, {
    status: "FAILED",
    reason,
    ...(model ? { model } : {}),
  });
}

export async function assessIssueHybrid(
  context: ValidationContext,
  options: HybridAssessmentOptions = {},
): Promise<ValidationResult> {
  const deterministicResult = assessIssue(
    context,
    options.assessmentDependencies,
  );

  if (!options.enableAI) {
    return deterministicResult;
  }

  const contextResult = buildAIContext(context, options.maxCandidates);

  if (contextResult.status === "SKIPPED") {
    return skippedAnalysis(deterministicResult, contextResult.reason);
  }

  if (!options.provider) {
    return skippedAnalysis(
      deterministicResult,
      "AI provider is not configured.",
    );
  }

  if (options.signal?.aborted) {
    return failedAnalysis(deterministicResult, "AI analysis was cancelled.");
  }

  let activeProvider: AIProvider = options.provider;

  if (options.aiSafeguards && options.safeguardInput) {
    const admission = options.aiSafeguards.admitRequest(options.safeguardInput);

    if (!admission.allowed) {
      return skippedAnalysis(deterministicResult, admission.reason);
    }

    activeProvider = options.aiSafeguards.wrapPhysicalProvider(
      options.provider,
      admission.initialLease,
    );
  }

  let providerResult: AIProviderResult;

  try {
    providerResult = await activeProvider.analyze({
      context: contextResult.context,
      signal: options.signal,
    });
  } catch {
    return failedAnalysis(
      deterministicResult,
      options.signal?.aborted
        ? "AI analysis was cancelled."
        : "AI provider request failed.",
    );
  }

  if (options.signal?.aborted) {
    return failedAnalysis(deterministicResult, "AI analysis was cancelled.");
  }

  const validation = validateAIOutput(
    providerResult.output,
    contextResult.context,
  );

  if (validation.status === "INVALID") {
    return failedAnalysis(
      deterministicResult,
      "AI response failed output validation.",
      providerResult.model,
    );
  }

  const findings = [...deterministicResult.findings, ...validation.findings];

  return ValidationResultSchema.parse({
    ...deterministicResult,
    findings,
    status: deriveAssessmentStatus(findings),
    aiAnalysis: {
      status: "COMPLETED",
      model: providerResult.model,
      extractedDetails: validation.extractedDetails,
    },
  });
}
