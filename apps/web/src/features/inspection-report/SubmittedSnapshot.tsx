import type {
  ConstructionProject,
  IssueDraft,
  ProjectLocation,
} from "@constructqa/shared";
import { formatLocationLabel, getDisciplineLabel } from "../issue-editor/types";

interface SubmittedSnapshotProps {
  draft: IssueDraft;
  projects: readonly ConstructionProject[];
  locations: readonly ProjectLocation[];
}

export function SubmittedSnapshot({
  draft,
  projects,
  locations,
}: SubmittedSnapshotProps) {
  const matchedProject = draft.projectId
    ? projects.find((project) => project.id === draft.projectId)
    : undefined;

  const matchedLocation = draft.locationId
    ? locations.find((location) => location.id === draft.locationId)
    : undefined;

  return (
    <section
      className="report-column report-snapshot"
      aria-labelledby="submitted-snapshot-heading"
    >
      <div className="report-column-header">
        <h3 className="mono-label" id="submitted-snapshot-heading">
          SUBMITTED ISSUE SNAPSHOT
        </h3>
      </div>

      <dl className="report-dl">
        <div className="report-dl-row">
          <dt className="mono-label">PROJECT</dt>
          <dd>
            {matchedProject
              ? `${matchedProject.id} — ${matchedProject.name}`
              : (draft.projectId ?? (
                  <span className="value-missing">Not provided</span>
                ))}
          </dd>
        </div>

        <div className="report-dl-row">
          <dt className="mono-label">LOCATION</dt>
          <dd>
            {matchedLocation
              ? formatLocationLabel(matchedLocation)
              : (draft.locationId ?? (
                  <span className="value-missing">Not provided</span>
                ))}
          </dd>
        </div>

        {draft.locationDetails && (
          <div className="report-dl-row">
            <dt className="mono-label">LOCATION DETAILS</dt>
            <dd>{draft.locationDetails}</dd>
          </div>
        )}

        <div className="report-dl-row">
          <dt className="mono-label">DISCIPLINE</dt>
          <dd>
            {draft.discipline ? (
              getDisciplineLabel(draft.discipline)
            ) : (
              <span className="value-missing">Not provided</span>
            )}
          </dd>
        </div>

        <div className="report-dl-row">
          <dt className="mono-label">TITLE</dt>
          <dd>
            {draft.title ?? <span className="value-missing">Not provided</span>}
          </dd>
        </div>

        <div className="report-dl-row">
          <dt className="mono-label">DESCRIPTION</dt>
          <dd className="snapshot-description">
            {draft.description ?? (
              <span className="value-missing">Not provided</span>
            )}
          </dd>
        </div>

        <div className="report-dl-row">
          <dt className="mono-label">DOCUMENT REFERENCE</dt>
          <dd>
            {draft.documentReference ? (
              <span className="mono-value">
                {draft.documentReference.documentNumber ?? "(missing number)"} /{" "}
                Rev {draft.documentReference.revision ?? "(missing revision)"}
              </span>
            ) : (
              <span className="value-missing">Omitted</span>
            )}
          </dd>
        </div>

        <div className="report-dl-row">
          <dt className="mono-label">EVIDENCE METADATA</dt>
          <dd>
            {draft.evidence.length === 0 ? (
              <span className="value-missing">None attached</span>
            ) : (
              <ul className="snapshot-evidence-list">
                {draft.evidence.map((item, index) => (
                  <li
                    key={`${item.fileName}-${index}`}
                    className="snapshot-evidence-item"
                  >
                    <span className="mono-label">{item.type}</span>
                    <span className="mono-value">{item.fileName}</span>
                    {item.description && (
                      <span className="snapshot-evidence-desc">
                        {item.description}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}
