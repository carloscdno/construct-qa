import { AlertCircle, LoaderCircle, RefreshCw } from "lucide-react";
import type {
  ConstructionProject,
  ProjectDocument,
  ProjectLocation,
} from "@constructqa/shared";
import { getDisciplineLabel } from "./types";

export type ContextLoadStatus = "loading" | "ready" | "error";

interface ProjectContextPanelProps {
  status: ContextLoadStatus;
  selectedProject: ConstructionProject | undefined;
  projectLocations: readonly ProjectLocation[];
  projectDocuments: readonly ProjectDocument[];
  onRetry: () => void;
}

export function ProjectContextPanel({
  status,
  selectedProject,
  projectLocations,
  projectDocuments,
  onRetry,
}: ProjectContextPanelProps) {
  return (
    <section
      className="side-panel"
      aria-labelledby="project-context-panel-heading"
    >
      <div className="panel-header">
        <span className="mono-label" id="project-context-panel-heading">
          PROJECT CONTEXT
        </span>
        {selectedProject && (
          <span className="mono-label panel-meta">{selectedProject.id}</span>
        )}
      </div>

      <div className="panel-body">
        {status === "loading" && (
          <div className="panel-status" role="status" aria-live="polite">
            <LoaderCircle
              className="status-icon status-icon--spin"
              size={15}
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Loading project reference catalog...</span>
          </div>
        )}

        {status === "error" && (
          <div className="panel-error" role="alert">
            <div className="panel-error-message">
              <AlertCircle
                className="status-icon"
                size={15}
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>
                Unable to load project context from the API. You can still draft
                an issue and retry loading project records.
              </span>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={onRetry}
            >
              <RefreshCw size={13} strokeWidth={2} aria-hidden="true" />
              <span>Retry context</span>
            </button>
          </div>
        )}

        {status === "ready" && !selectedProject && (
          <p className="panel-empty">
            Select a project in the editor to view its registered locations and
            drawing references. Leaving project blank is permitted to test
            incomplete drafts.
          </p>
        )}

        {status === "ready" && selectedProject && (
          <div className="context-details">
            <div>
              <h2 className="context-project-name">{selectedProject.name}</h2>
              {selectedProject.description && (
                <p className="context-project-description">
                  {selectedProject.description}
                </p>
              )}
            </div>

            <dl className="context-summary-grid">
              <div className="context-summary-item">
                <dt className="mono-label">LOCATIONS</dt>
                <dd>{projectLocations.length}</dd>
              </div>
              <div className="context-summary-item">
                <dt className="mono-label">DOCUMENTS</dt>
                <dd>{projectDocuments.length}</dd>
              </div>
            </dl>

            <div className="context-documents">
              <h3 className="mono-label context-subheading">
                REGISTERED DOCUMENTS
              </h3>
              {projectDocuments.length === 0 ? (
                <p className="panel-empty">
                  No documents registered for this project.
                </p>
              ) : (
                <ul className="document-list">
                  {projectDocuments.map((doc) => (
                    <li key={doc.id} className="document-item">
                      <div className="document-item-top">
                        <span className="document-number">
                          {doc.documentNumber}
                        </span>
                        <span className="document-revision">
                          Rev {doc.currentRevision}
                        </span>
                      </div>
                      <p className="document-title">{doc.title}</p>
                      <span className="mono-label document-discipline">
                        {getDisciplineLabel(doc.discipline)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
