import { CircleCheck, Plus, Trash2 } from "lucide-react";
import type { EvidenceType } from "@constructqa/shared";
import {
  EVIDENCE_TYPE_OPTIONS,
  MAX_EVIDENCE_DESCRIPTION_LENGTH,
  MAX_EVIDENCE_FILENAME_LENGTH,
  MAX_EVIDENCE_ITEMS,
} from "./types";
import type {
  EvidenceComposerErrors,
  EvidenceComposerState,
  EvidenceDraftRow,
} from "./types";

interface EvidenceSectionProps {
  items: readonly EvidenceDraftRow[];
  composer: EvidenceComposerState;
  composerErrors: EvidenceComposerErrors;
  feedbackMessage: string | null;
  limitError?: string;
  unconfirmedError?: string;
  onComposerChange: (
    field: "type" | "fileName" | "description",
    value: string,
  ) => void;
  onConfirmAdd: () => void;
  onRemoveItem: (id: string) => void;
}

export function EvidenceSection({
  items,
  composer,
  composerErrors,
  feedbackMessage,
  limitError,
  unconfirmedError,
  onComposerChange,
  onConfirmAdd,
  onRemoveItem,
}: EvidenceSectionProps) {
  const canAddMore = items.length < MAX_EVIDENCE_ITEMS;

  return (
    <fieldset className="form-fieldset">
      <div className="fieldset-header">
        <div>
          <legend className="fieldset-legend">
            Evidence metadata (optional)
          </legend>
          <p className="field-hint">
            Metadata only — files are not uploaded, stored, or visually
            inspected.
          </p>
        </div>
        <span className="mono-label evidence-counter-badge">
          {items.length} / {MAX_EVIDENCE_ITEMS} ITEMS
        </span>
      </div>

      <div className="evidence-composer">
        <div className="evidence-fields">
          <div className="form-field">
            <label htmlFor="evidence-composer-type">Type</label>
            <select
              id="evidence-composer-type"
              value={composer.type}
              disabled={!canAddMore}
              onChange={(event) =>
                onComposerChange("type", event.target.value as EvidenceType)
              }
            >
              {EVIDENCE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="evidence-composer-filename">
              File name <span className="mono-label field-tag">REQUIRED</span>
            </label>
            <input
              id="evidence-composer-filename"
              type="text"
              value={composer.fileName}
              disabled={!canAddMore}
              maxLength={MAX_EVIDENCE_FILENAME_LENGTH}
              placeholder="e.g. unit-301-sink-leak.jpg"
              aria-invalid={Boolean(composerErrors.fileName)}
              aria-describedby={
                composerErrors.fileName
                  ? "evidence-composer-filename-error"
                  : undefined
              }
              onChange={(event) =>
                onComposerChange("fileName", event.target.value)
              }
            />
            {composerErrors.fileName && (
              <p
                id="evidence-composer-filename-error"
                className="field-error"
                role="alert"
              >
                {composerErrors.fileName}
              </p>
            )}
          </div>

          <div className="form-field evidence-description-field">
            <label htmlFor="evidence-composer-description">
              Description (optional)
            </label>
            <input
              id="evidence-composer-description"
              type="text"
              value={composer.description}
              disabled={!canAddMore}
              maxLength={MAX_EVIDENCE_DESCRIPTION_LENGTH}
              placeholder="Short note describing what the file records"
              aria-invalid={Boolean(composerErrors.description)}
              aria-describedby={
                composerErrors.description
                  ? "evidence-composer-description-error"
                  : undefined
              }
              onChange={(event) =>
                onComposerChange("description", event.target.value)
              }
            />
            {composerErrors.description && (
              <p
                id="evidence-composer-description-error"
                className="field-error"
                role="alert"
              >
                {composerErrors.description}
              </p>
            )}
          </div>
        </div>

        <div className="evidence-composer-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onConfirmAdd}
            disabled={!canAddMore}
          >
            <Plus size={14} strokeWidth={2} aria-hidden="true" />
            <span>Add evidence item</span>
          </button>
          {!canAddMore && (
            <span className="field-hint evidence-limit-note">
              Maximum of {MAX_EVIDENCE_ITEMS} items reached.
            </span>
          )}
        </div>

        {(composerErrors.limit || limitError) && (
          <p className="field-error" role="alert">
            {composerErrors.limit ?? limitError}
          </p>
        )}

        {unconfirmedError && (
          <p className="field-error" role="alert">
            {unconfirmedError}
          </p>
        )}

        {feedbackMessage && (
          <p className="evidence-feedback" role="status" aria-live="polite">
            <CircleCheck size={15} strokeWidth={2} aria-hidden="true" />
            <span>{feedbackMessage}</span>
          </p>
        )}
      </div>

      {items.length === 0 ? (
        <p className="evidence-empty">
          No evidence metadata attached yet. Leaving evidence empty is allowed
          and produces an informational finding during assessment.
        </p>
      ) : (
        <ol
          className="evidence-attached-list"
          aria-label="Attached evidence metadata"
        >
          {items.map((item, index) => (
            <li key={item.id} className="evidence-attached-item">
              <div className="evidence-attached-main">
                <div className="evidence-attached-meta">
                  <span className="mono-label evidence-row-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="mono-label evidence-type-tag">
                    {item.type}
                  </span>
                  <span className="evidence-file-name">{item.fileName}</span>
                </div>
                {item.description && (
                  <p className="evidence-attached-desc">{item.description}</p>
                )}
              </div>

              <button
                type="button"
                className="icon-text-button"
                onClick={() => onRemoveItem(item.id)}
                aria-label={`Remove evidence item ${index + 1}: ${item.fileName}`}
              >
                <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
                <span>Remove</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </fieldset>
  );
}
