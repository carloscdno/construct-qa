import {
  ArrowUp,
  CircleAlert,
  CircleCheck,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import type {
  ConstructionProject,
  IssueDraft,
  ProjectLocation,
  ValidationResult,
} from "@constructqa/shared";
import { AIAnalysisPanel } from "./AIAnalysisPanel";
import { FindingList } from "./FindingList";
import { SubmittedSnapshot } from "./SubmittedSnapshot";
import { formatLocationLabel } from "../issue-editor/types";
import {
  ASSESSMENT_STATUS_META,
  formatAssessedTimestamp,
  summarizeFindings,
} from "./labels";

interface InspectionReportProps {
  draft: IssueDraft;
  result: ValidationResult;
  projects: readonly ConstructionProject[];
  locations: readonly ProjectLocation[];
  isStale: boolean;
  isSubmitting: boolean;
  canReinspect: boolean;
  onReinspect: () => void;
  onEditDraft: () => void;
}

export function InspectionReport({
  draft,
  result,
  projects,
  locations,
  isStale,
  isSubmitting,
  canReinspect,
  onReinspect,
  onEditDraft,
}: InspectionReportProps) {
  const statusMeta = ASSESSMENT_STATUS_META[result.status];
  const counts = summarizeFindings(result.findings);
  const matchedLocation = draft.locationId
    ? locations.find((location) => location.id === draft.locationId)
    : undefined;
  const selectedLocationLabel = matchedLocation
    ? formatLocationLabel(matchedLocation)
    : draft.locationId;

  return (
    <article
      className={`report-sheet${isStale ? " report-sheet--stale" : ""}`}
      aria-labelledby="report-status-heading"
    >
      <div className="sheet-header">
        <span className="mono-label">02 INSPECT &amp; 03 REVIEW / REPORT</span>
        <div className="report-header-actions">
          <div className="report-header-meta">
            <span className="mono-label sheet-meta">
              ID {result.assessmentId}
            </span>
            <span className="mono-label sheet-meta">
              {formatAssessedTimestamp(result.assessedAt)}
            </span>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={onEditDraft}
          >
            <ArrowUp size={13} strokeWidth={2} aria-hidden="true" />
            <span>Edit draft</span>
          </button>
        </div>
      </div>

      {isStale && (
        <div className="stale-banner" role="status" aria-live="polite">
          <div className="stale-banner-message">
            <TriangleAlert
              className="status-icon"
              size={15}
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>
              Draft changed since this inspection — findings below reflect the
              previously submitted snapshot.
            </span>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={onReinspect}
            disabled={!canReinspect || isSubmitting}
          >
            <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
            <span>Re-inspect now</span>
          </button>
        </div>
      )}

      <div
        className={`report-status-band report-status-band--${statusMeta.tone}`}
      >
        <div className="report-status-primary">
          <div
            className={`report-status-title report-status-title--${statusMeta.tone}`}
          >
            {result.status === "INCOMPLETE" && (
              <CircleAlert size={18} strokeWidth={2} aria-hidden="true" />
            )}
            {result.status === "NEEDS_REVIEW" && (
              <TriangleAlert size={18} strokeWidth={2} aria-hidden="true" />
            )}
            {result.status === "NO_BLOCKING_FINDINGS" && (
              <CircleCheck size={18} strokeWidth={2} aria-hidden="true" />
            )}
            <h2 id="report-status-heading">{statusMeta.label}</h2>
          </div>
          <p className="report-status-summary">{statusMeta.summary}</p>
        </div>

        <dl className="report-counts" aria-label="Finding summary counts">
          <div className="report-count-item">
            <dt className="mono-label">ERRORS</dt>
            <dd className={counts.errors > 0 ? "count-error" : undefined}>
              {counts.errors}
            </dd>
          </div>
          <div className="report-count-item">
            <dt className="mono-label">WARNINGS</dt>
            <dd className={counts.warnings > 0 ? "count-warning" : undefined}>
              {counts.warnings}
            </dd>
          </div>
          <div className="report-count-item">
            <dt className="mono-label">INFO</dt>
            <dd>{counts.info}</dd>
          </div>
          <div className="report-count-item">
            <dt className="mono-label">RULES / AI</dt>
            <dd>
              {counts.deterministic} / {counts.ai}
            </dd>
          </div>
        </dl>
      </div>

      <AIAnalysisPanel
        aiAnalysis={result.aiAnalysis}
        selectedLocationLabel={selectedLocationLabel}
      />

      <div className="report-body-grid">
        <SubmittedSnapshot
          draft={draft}
          projects={projects}
          locations={locations}
        />
        <FindingList findings={result.findings} />
      </div>

      <div className="report-disclaimer">
        <p>
          <strong>Human review required:</strong> This report is an advisory
          information-quality assessment generated by an experimental MVP.
          ConstructQA does not inspect physical evidence files, verify drawing
          authenticity, provide structural safety advice, or approve issues.
        </p>
      </div>
    </article>
  );
}
