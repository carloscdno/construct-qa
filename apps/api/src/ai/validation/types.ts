import type {
  AIExtractedDetails,
  ValidationFinding,
} from "@constructqa/shared";

export type AIOutputViolationCode =
  | "INVALID_RESPONSE_SCHEMA"
  | "UNGROUNDED_EXTRACTION"
  | "UNGROUNDED_EVIDENCE"
  | "UNKNOWN_RELATED_ISSUE"
  | "MISSING_CURRENT_ISSUE_EVIDENCE"
  | "MISSING_HISTORICAL_ISSUE_EVIDENCE";

export interface AIOutputViolation {
  code: AIOutputViolationCode;
  path: string;
  message: string;
}

export type AIOutputValidationResult =
  | {
      status: "VALID";
      extractedDetails: AIExtractedDetails;
      findings: ValidationFinding[];
    }
  | {
      status: "INVALID";
      violations: AIOutputViolation[];
    };
