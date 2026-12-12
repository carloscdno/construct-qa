import type { FormEvent } from "react";
import { X } from "lucide-react";
import type {
  ConstructionProject,
  Discipline,
  ProjectDocument,
  ProjectLocation,
} from "@constructqa/shared";
import { EvidenceSection } from "./EvidenceSection";
import {
  DISCIPLINE_OPTIONS,
  MAX_DESCRIPTION_LENGTH,
  MAX_DOCUMENT_NUMBER_LENGTH,
  MAX_DOCUMENT_REVISION_LENGTH,
  MAX_LOCATION_DETAILS_LENGTH,
  MAX_TITLE_LENGTH,
  formatLocationLabel,
} from "./types";
import type {
  EditorValidationErrors,
  EvidenceComposerErrors,
  EvidenceComposerState,
  IssueEditorState,
} from "./types";
import type { ContextLoadStatus } from "./ProjectContextPanel";
import type { ApiConnectionStatus } from "../../components/layout/SystemStatus";

interface IssueEditorFormProps {
  state: IssueEditorState;
  errors: EditorValidationErrors;
  apiStatus: ApiConnectionStatus;
  isSubmitting: boolean;
  isResultStale: boolean;
  contextStatus: ContextLoadStatus;
  projects: readonly ConstructionProject[];
  availableLocations: readonly ProjectLocation[];
  availableDocuments: readonly ProjectDocument[];
  onProjectChange: (projectId: string) => void;
  onFieldChange: <
    K extends keyof Omit<
      IssueEditorState,
      "projectId" | "evidence" | "enableAI"
    >,
  >(
    field: K,
    value: IssueEditorState[K],
  ) => void;
  onToggleAI: (enabled: boolean) => void;
  demoAccessCode: string;
  isDemoCodeFromLink: boolean;
  onDemoAccessCodeChange: (value: string) => void;
  evidenceComposer: EvidenceComposerState;
  evidenceComposerErrors: EvidenceComposerErrors;
  evidenceFeedback: string | null;
  onEvidenceComposerChange: (
    field: "type" | "fileName" | "description",
    value: string,
  ) => void;
  onConfirmAddEvidence: () => void;
  onRemoveEvidence: (id: string) => void;
  onSubmit: () => void;
  onCancelSubmit: () => void;
  onReset: () => void;
}

export function IssueEditorForm({
  state,
  errors,
  apiStatus,
  isSubmitting,
  isResultStale,
  contextStatus,
  projects,
  availableLocations,
  availableDocuments,
  onProjectChange,
  onFieldChange,
  onToggleAI,
  demoAccessCode,
  isDemoCodeFromLink,
  onDemoAccessCodeChange,
  evidenceComposer,
  evidenceComposerErrors,
  evidenceFeedback,
  onEvidenceComposerChange,
  onConfirmAddEvidence,
  onRemoveEvidence,
  onSubmit,
  onCancelSubmit,
  onReset,
}: IssueEditorFormProps) {
  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  const locationDisabled =
    contextStatus !== "ready" ||
    !state.projectId ||
    availableLocations.length === 0;

  const submitDisabled = apiStatus !== "connected" || isSubmitting;

  return (
    <form className="editor-form" noValidate onSubmit={handleFormSubmit}>
      <fieldset className="form-fieldset">
        <legend className="fieldset-legend">Project &amp; location</legend>
        <p className="field-hint">
          Incomplete drafts are allowed so the validation engine can flag
          missing mandatory information individually.
        </p>

        <div className="form-grid form-grid--two">
          <div className="form-field">
            <label htmlFor="issue-project">Project</label>
            <select
              id="issue-project"
              value={state.projectId}
              disabled={contextStatus !== "ready"}
              onChange={(event) => onProjectChange(event.target.value)}
            >
              <option value="">
                {contextStatus === "loading"
                  ? "Loading projects..."
                  : contextStatus === "error"
                    ? "Project catalog unavailable"
                    : "None selected (incomplete draft)"}
              </option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.id} — {project.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="issue-location">Location</label>
            <select
              id="issue-location"
              value={state.locationId}
              disabled={locationDisabled}
              onChange={(event) =>
                onFieldChange("locationId", event.target.value)
              }
            >
              <option value="">
                {!state.projectId
                  ? "Select a project first"
                  : availableLocations.length === 0
                    ? "No locations registered"
                    : "None selected (incomplete draft)"}
              </option>
              {availableLocations.map((location) => (
                <option key={location.id} value={location.id}>
                  {formatLocationLabel(location)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="issue-discipline">Discipline</label>
            <select
              id="issue-discipline"
              value={state.discipline}
              onChange={(event) =>
                onFieldChange(
                  "discipline",
                  event.target.value as Discipline | "",
                )
              }
            >
              <option value="">None selected (incomplete draft)</option>
              {DISCIPLINE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="issue-location-details">
              Location details (optional)
            </label>
            <input
              id="issue-location-details"
              type="text"
              value={state.locationDetails}
              maxLength={MAX_LOCATION_DETAILS_LENGTH}
              placeholder="e.g. Below bathroom sink, east wall"
              aria-invalid={Boolean(errors.locationDetails)}
              aria-describedby={
                errors.locationDetails
                  ? "issue-location-details-error"
                  : undefined
              }
              onChange={(event) =>
                onFieldChange("locationDetails", event.target.value)
              }
            />
            {errors.locationDetails && (
              <p
                id="issue-location-details-error"
                className="field-error"
                role="alert"
              >
                {errors.locationDetails}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="form-fieldset">
        <legend className="fieldset-legend">Issue description</legend>

        <div className="form-stack">
          <div className="form-field">
            <div className="field-label-row">
              <label htmlFor="issue-title">Title</label>
              <span className="mono-label field-counter">
                {state.title.length} / {MAX_TITLE_LENGTH}
              </span>
            </div>
            <input
              id="issue-title"
              type="text"
              value={state.title}
              maxLength={MAX_TITLE_LENGTH}
              placeholder="Concise summary of the observed issue"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "issue-title-error" : undefined}
              onChange={(event) => onFieldChange("title", event.target.value)}
            />
            {errors.title && (
              <p id="issue-title-error" className="field-error" role="alert">
                {errors.title}
              </p>
            )}
          </div>

          <div className="form-field">
            <div className="field-label-row">
              <label htmlFor="issue-description">Description</label>
              <span className="mono-label field-counter">
                {state.description.length} / {MAX_DESCRIPTION_LENGTH}
              </span>
            </div>
            <textarea
              id="issue-description"
              rows={5}
              value={state.description}
              maxLength={MAX_DESCRIPTION_LENGTH}
              placeholder="Describe the affected component, observed condition, and site context..."
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? "issue-description-error" : undefined
              }
              onChange={(event) =>
                onFieldChange("description", event.target.value)
              }
            />
            {errors.description && (
              <p
                id="issue-description-error"
                className="field-error"
                role="alert"
              >
                {errors.description}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="form-fieldset">
        <legend className="fieldset-legend">
          Document reference (optional)
        </legend>
        <p className="field-hint">
          Leave both fields blank to omit a document reference. Enter exact
          case-sensitive values to check project scope and current revision.
        </p>

        <div className="form-grid form-grid--two">
          <div className="form-field">
            <label htmlFor="issue-doc-number">Document number</label>
            <input
              id="issue-doc-number"
              type="text"
              list={
                availableDocuments.length > 0
                  ? "project-document-suggestions"
                  : undefined
              }
              value={state.documentNumber}
              maxLength={MAX_DOCUMENT_NUMBER_LENGTH}
              placeholder="e.g. PL-103"
              aria-invalid={Boolean(errors.documentNumber)}
              aria-describedby={
                errors.documentNumber ? "issue-doc-number-error" : undefined
              }
              onChange={(event) =>
                onFieldChange("documentNumber", event.target.value)
              }
            />
            {availableDocuments.length > 0 && (
              <datalist id="project-document-suggestions">
                {availableDocuments.map((doc) => (
                  <option
                    key={doc.id}
                    value={doc.documentNumber}
                    label={`${doc.title} (Rev ${doc.currentRevision})`}
                  />
                ))}
              </datalist>
            )}
            {errors.documentNumber && (
              <p
                id="issue-doc-number-error"
                className="field-error"
                role="alert"
              >
                {errors.documentNumber}
              </p>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="issue-doc-revision">Revision</label>
            <input
              id="issue-doc-revision"
              type="text"
              value={state.documentRevision}
              maxLength={MAX_DOCUMENT_REVISION_LENGTH}
              placeholder="e.g. C"
              aria-invalid={Boolean(errors.documentRevision)}
              aria-describedby={
                errors.documentRevision ? "issue-doc-revision-error" : undefined
              }
              onChange={(event) =>
                onFieldChange("documentRevision", event.target.value)
              }
            />
            {errors.documentRevision && (
              <p
                id="issue-doc-revision-error"
                className="field-error"
                role="alert"
              >
                {errors.documentRevision}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <EvidenceSection
        items={state.evidence}
        composer={evidenceComposer}
        composerErrors={evidenceComposerErrors}
        feedbackMessage={evidenceFeedback}
        limitError={errors.evidenceLimit}
        unconfirmedError={errors.unconfirmedEvidence}
        onComposerChange={onEvidenceComposerChange}
        onConfirmAdd={onConfirmAddEvidence}
        onRemoveItem={onRemoveEvidence}
      />

      <div className="editor-controls">
        <div className="ai-toggle-block">
          <label className="checkbox-label" htmlFor="issue-enable-ai">
            <input
              id="issue-enable-ai"
              type="checkbox"
              checked={state.enableAI}
              onChange={(event) => onToggleAI(event.target.checked)}
            />
            <span>Include AI-assisted analysis (optional, advisory only)</span>
          </label>
          <p className="field-hint">
            Disabled by default. Deterministic rules always run first; AI
            observations are advisory warnings and never approve issues.
          </p>
          {state.enableAI && !isDemoCodeFromLink && (
            <div className="form-field demo-code-field">
              <label htmlFor="issue-demo-access-code">
                Demo access code (optional)
              </label>
              <input
                id="issue-demo-access-code"
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={demoAccessCode}
                maxLength={128}
                placeholder="Required when live AI is access-restricted"
                onChange={(event) => onDemoAccessCodeChange(event.target.value)}
              />
              <p className="field-hint">
                Kept in memory for this session only and never stored in browser
                storage.
              </p>
            </div>
          )}
        </div>

        <div className="editor-actions-block">
          <div className="editor-actions">
            <button
              type="submit"
              className="primary-button"
              disabled={submitDisabled}
            >
              {isSubmitting
                ? "Inspecting..."
                : isResultStale
                  ? "Re-inspect issue"
                  : "Inspect issue"}
            </button>
            {isSubmitting && (
              <button
                type="button"
                className="secondary-button"
                onClick={onCancelSubmit}
              >
                <X size={13} strokeWidth={2} aria-hidden="true" />
                <span>Cancel</span>
              </button>
            )}
            <button
              type="button"
              className="secondary-button"
              onClick={onReset}
              disabled={isSubmitting}
            >
              Reset draft
            </button>
          </div>

          {errors.emptyDraft && (
            <p className="field-error" role="alert">
              {errors.emptyDraft}
            </p>
          )}

          {apiStatus === "unavailable" && (
            <p className="offline-action-note" role="status">
              Backend API is unavailable. Reconnect before inspecting an issue.
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
