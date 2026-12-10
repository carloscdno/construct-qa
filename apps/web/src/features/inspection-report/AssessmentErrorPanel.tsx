import { CircleAlert, RefreshCw, X } from "lucide-react";
import type { ApiErrorCode, ApiErrorDetail } from "@constructqa/shared";

export interface AssessmentRequestError {
  kind: "network" | "api" | "invalid_response";
  message: string;
  status?: number;
  code?: ApiErrorCode;
  details?: readonly ApiErrorDetail[];
}

interface AssessmentErrorPanelProps {
  error: AssessmentRequestError;
  isSubmitting: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}

function getErrorHeading(error: AssessmentRequestError): string {
  if (error.kind === "network") {
    return "API unreachable";
  }

  if (error.kind === "invalid_response") {
    return "Unexpected API response";
  }

  return error.status
    ? `Assessment request failed (HTTP ${error.status})`
    : "Assessment request failed";
}

export function AssessmentErrorPanel({
  error,
  isSubmitting,
  onRetry,
  onDismiss,
}: AssessmentErrorPanelProps) {
  return (
    <div className="error-panel" role="alert">
      <div className="error-panel-header">
        <div className="error-panel-title">
          <CircleAlert size={16} strokeWidth={2} aria-hidden="true" />
          <h3>{getErrorHeading(error)}</h3>
        </div>
        {error.code && (
          <span className="mono-label error-code-tag">{error.code}</span>
        )}
      </div>

      <p className="error-panel-message">{error.message}</p>

      {error.details && error.details.length > 0 && (
        <ul className="error-details-list">
          {error.details.map((detail, index) => (
            <li key={`${detail.path}-${index}`} className="error-detail-item">
              <span className="mono-label error-detail-path">
                {detail.path}
              </span>
              <span>{detail.message}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="error-panel-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={onRetry}
          disabled={isSubmitting}
        >
          <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
          <span>Retry inspection</span>
        </button>

        <button
          type="button"
          className="icon-text-button"
          onClick={onDismiss}
          disabled={isSubmitting}
        >
          <X size={13} strokeWidth={2} aria-hidden="true" />
          <span>Dismiss</span>
        </button>
      </div>
    </div>
  );
}
