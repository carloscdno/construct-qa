import {
  CircleAlert,
  CircleCheck,
  Info,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import type { AIAnalysis } from "@constructqa/shared";
import { AI_STATUS_META } from "./labels";

interface AIAnalysisPanelProps {
  aiAnalysis: AIAnalysis;
  selectedLocationLabel?: string;
}

export function AIAnalysisPanel({
  aiAnalysis,
  selectedLocationLabel,
}: AIAnalysisPanelProps) {
  const statusMeta = AI_STATUS_META[aiAnalysis.status];

  return (
    <section
      className={`ai-panel ai-panel--${statusMeta.tone}`}
      aria-labelledby="ai-analysis-heading"
    >
      <div className="ai-panel-header">
        <div className="ai-panel-title-group">
          <Sparkles size={15} strokeWidth={2} aria-hidden="true" />
          <h3 className="mono-label" id="ai-analysis-heading">
            AI ANALYSIS (ADVISORY)
          </h3>
        </div>

        <div className="ai-panel-status-group">
          <span className={`status-pill status-pill--${statusMeta.tone}`}>
            {aiAnalysis.status === "COMPLETED" && (
              <CircleCheck size={14} strokeWidth={2} aria-hidden="true" />
            )}
            {aiAnalysis.status === "SKIPPED" && (
              <TriangleAlert size={14} strokeWidth={2} aria-hidden="true" />
            )}
            {aiAnalysis.status === "FAILED" && (
              <CircleAlert size={14} strokeWidth={2} aria-hidden="true" />
            )}
            {aiAnalysis.status === "NOT_REQUESTED" && (
              <Info size={14} strokeWidth={2} aria-hidden="true" />
            )}
            <span>{statusMeta.label}</span>
          </span>

          {aiAnalysis.model && (
            <span className="mono-label ai-model-tag">{aiAnalysis.model}</span>
          )}
        </div>
      </div>

      {aiAnalysis.status === "NOT_REQUESTED" && (
        <p className="ai-panel-message">
          AI-assisted analysis was not requested for this run. Deterministic
          business rules were executed only.
        </p>
      )}

      {aiAnalysis.status === "SKIPPED" && (
        <p className="ai-panel-message">
          <strong>AI analysis skipped:</strong>{" "}
          {aiAnalysis.reason ??
            "Prerequisites for AI analysis were not satisfied."}{" "}
          Deterministic findings remain valid below.
        </p>
      )}

      {aiAnalysis.status === "FAILED" && (
        <p className="ai-panel-message ai-panel-message--error" role="alert">
          <strong>Degraded result — AI analysis failed:</strong>{" "}
          {aiAnalysis.reason ??
            "The AI provider could not return a validated analysis."}{" "}
          Deterministic findings below remain valid, but semantic clarity and
          duplicate checks were not completed. Do not treat this as a clean AI
          pass.
        </p>
      )}

      {aiAnalysis.status === "COMPLETED" && aiAnalysis.extractedDetails && (
        <div className="extracted-details">
          <p className="mono-label extracted-details-heading">
            EXTRACTED DETAILS (GROUNDED IN ISSUE TEXT)
          </p>
          <dl className="extracted-grid">
            <div className="extracted-item">
              <dt className="mono-label">AFFECTED COMPONENT</dt>
              <dd>
                {aiAnalysis.extractedDetails.affectedComponent ?? (
                  <span className="value-missing">Not identified</span>
                )}
              </dd>
            </div>

            <div className="extracted-item">
              <dt className="mono-label">OBSERVED CONDITION</dt>
              <dd>
                {aiAnalysis.extractedDetails.observedCondition ?? (
                  <span className="value-missing">Not identified</span>
                )}
              </dd>
            </div>

            <div className="extracted-item">
              <dt className="mono-label">REPORTED LOCATION</dt>
              <dd>
                {aiAnalysis.extractedDetails.reportedLocation ?? (
                  <span className="value-missing">Not identified</span>
                )}
                {selectedLocationLabel && (
                  <p className="extracted-reference">
                    Selected: {selectedLocationLabel}
                  </p>
                )}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
