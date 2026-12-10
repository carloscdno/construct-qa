import { LoaderCircle, X } from "lucide-react";

interface AssessmentLoadingPanelProps {
  enableAI: boolean;
  hasPreviousReport: boolean;
  onCancel: () => void;
}

export function AssessmentLoadingPanel({
  enableAI,
  hasPreviousReport,
  onCancel,
}: AssessmentLoadingPanelProps) {
  return (
    <div className="loading-panel" role="status" aria-live="polite">
      <div className="loading-panel-main">
        <LoaderCircle
          className="status-icon status-icon--spin"
          size={16}
          strokeWidth={2}
          aria-hidden="true"
        />
        <div className="loading-panel-text">
          <p className="loading-panel-title">
            {enableAI
              ? "Running deterministic validation and optional AI analysis..."
              : "Running deterministic validation..."}
          </p>
          <p className="loading-panel-subtitle">
            {hasPreviousReport
              ? "The previous report below remains visible until the updated assessment completes."
              : enableAI
                ? "AI-assisted semantic analysis may take several seconds."
                : "Checking completeness, project references, and document consistency."}
          </p>
        </div>
      </div>

      <button type="button" className="secondary-button" onClick={onCancel}>
        <X size={13} strokeWidth={2} aria-hidden="true" />
        <span>Cancel inspection</span>
      </button>
    </div>
  );
}
