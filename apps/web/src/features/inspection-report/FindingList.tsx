import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ValidationFinding } from "@constructqa/shared";
import {
  FINDING_CATEGORY_LABELS,
  FINDING_SEVERITY_LABELS,
  FINDING_SOURCE_LABELS,
  formatFindingField,
} from "./labels";

interface FindingListProps {
  findings: readonly ValidationFinding[];
}

export function FindingList({ findings }: FindingListProps) {
  return (
    <section
      className="report-column report-findings"
      aria-labelledby="findings-list-heading"
    >
      <div className="report-column-header">
        <h3 className="mono-label" id="findings-list-heading">
          FINDINGS &amp; ANNOTATIONS ({findings.length})
        </h3>
      </div>

      {findings.length === 0 ? (
        <div className="findings-empty">
          <CircleCheck size={16} strokeWidth={2} aria-hidden="true" />
          <p>
            No findings were reported for this draft. Confirm factual accuracy
            and site context with human review — ConstructQA does not certify
            documents or approve issues.
          </p>
        </div>
      ) : (
        <ol className="finding-list">
          {findings.map((finding, index) => {
            const severityKey = finding.severity.toLowerCase();
            const sourceKey = finding.source.toLowerCase();

            return (
              <li
                key={`${finding.code}-${finding.field ?? "general"}-${index}`}
                className={`finding-item finding-item--${severityKey}`}
                data-finding-code={finding.code}
              >
                <div className="finding-meta-bar">
                  <span className="finding-index" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span
                    className={`finding-severity finding-severity--${severityKey}`}
                  >
                    {finding.severity === "ERROR" && (
                      <CircleAlert
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                    {finding.severity === "WARNING" && (
                      <TriangleAlert
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                    {finding.severity === "INFO" && (
                      <Info size={14} strokeWidth={2} aria-hidden="true" />
                    )}
                    <span>{FINDING_SEVERITY_LABELS[finding.severity]}</span>
                  </span>

                  <span
                    className={`mono-label finding-source finding-source--${sourceKey}`}
                  >
                    {FINDING_SOURCE_LABELS[finding.source]}
                  </span>

                  <span className="mono-label finding-category">
                    {FINDING_CATEGORY_LABELS[finding.category]}
                  </span>
                </div>

                {finding.field && (
                  <p className="finding-field">
                    Field: {formatFindingField(finding.field)}
                  </p>
                )}

                <p className="finding-message">{finding.message}</p>

                {finding.evidence.length > 0 && (
                  <div className="finding-evidence">
                    <p className="mono-label finding-sub-label">
                      GROUNDED EVIDENCE
                    </p>
                    <ul className="finding-evidence-list">
                      {finding.evidence.map((excerpt, excerptIndex) => (
                        <li
                          key={`${excerptIndex}-${excerpt.slice(0, 24)}`}
                          className="finding-evidence-item"
                        >
                          {excerpt}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {finding.relatedIssueIds.length > 0 && (
                  <div className="finding-related">
                    <span className="mono-label finding-sub-label">
                      RELATED HISTORICAL ISSUES
                    </span>
                    <ul className="related-issue-list">
                      {finding.relatedIssueIds.map((issueId) => (
                        <li key={issueId} className="related-issue-tag">
                          {issueId}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="finding-recommendation">
                  <span className="mono-label finding-sub-label">
                    RECOMMENDATION
                  </span>
                  <p>{finding.recommendation}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
