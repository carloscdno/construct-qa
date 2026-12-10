import { Plus, Trash2 } from "lucide-react";
import type { EvidenceType } from "@constructqa/shared";
import {
  EVIDENCE_TYPE_OPTIONS,
  MAX_EVIDENCE_DESCRIPTION_LENGTH,
  MAX_EVIDENCE_FILENAME_LENGTH,
  MAX_EVIDENCE_ITEMS,
} from "./types";
import type { EvidenceDraftRow } from "./types";

interface EvidenceSectionProps {
  items: readonly EvidenceDraftRow[];
  fileNameErrors: Record<string, string>;
  descriptionErrors: Record<string, string>;
  limitError?: string;
  onAddItem: () => void;
  onRemoveItem: (id: string) => void;
  onChangeItem: (
    id: string,
    field: "type" | "fileName" | "description",
    value: string,
  ) => void;
}

export function EvidenceSection({
  items,
  fileNameErrors,
  descriptionErrors,
  limitError,
  onAddItem,
  onRemoveItem,
  onChangeItem,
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

        <button
          type="button"
          className="secondary-button"
          onClick={onAddItem}
          disabled={!canAddMore}
        >
          <Plus size={14} strokeWidth={2} aria-hidden="true" />
          <span>Add evidence</span>
        </button>
      </div>

      {limitError && (
        <p className="field-error" role="alert">
          {limitError}
        </p>
      )}

      {items.length === 0 ? (
        <p className="evidence-empty">
          No evidence metadata attached. Leaving evidence empty is allowed and
          produces an informational finding during assessment.
        </p>
      ) : (
        <ol className="evidence-list">
          {items.map((item, index) => {
            const typeId = `evidence-type-${item.id}`;
            const fileNameId = `evidence-file-${item.id}`;
            const descriptionId = `evidence-desc-${item.id}`;
            const fileNameError = fileNameErrors[item.id];
            const descriptionError = descriptionErrors[item.id];
            const fileNameErrorId = `${fileNameId}-error`;
            const descriptionErrorId = `${descriptionId}-error`;

            return (
              <li key={item.id} className="evidence-row">
                <div className="evidence-row-header">
                  <span className="mono-label evidence-row-index">
                    ITEM {String(index + 1).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    className="icon-text-button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remove evidence item ${index + 1}`}
                  >
                    <Trash2 size={13} strokeWidth={2} aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>

                <div className="evidence-fields">
                  <div className="form-field">
                    <label htmlFor={typeId}>Type</label>
                    <select
                      id={typeId}
                      value={item.type}
                      onChange={(event) =>
                        onChangeItem(
                          item.id,
                          "type",
                          event.target.value as EvidenceType,
                        )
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
                    <label htmlFor={fileNameId}>
                      File name{" "}
                      <span className="mono-label field-tag">REQUIRED</span>
                    </label>
                    <input
                      id={fileNameId}
                      type="text"
                      value={item.fileName}
                      maxLength={MAX_EVIDENCE_FILENAME_LENGTH}
                      placeholder="e.g. unit-301-sink-leak.jpg"
                      aria-invalid={Boolean(fileNameError)}
                      aria-describedby={
                        fileNameError ? fileNameErrorId : undefined
                      }
                      onChange={(event) =>
                        onChangeItem(item.id, "fileName", event.target.value)
                      }
                    />
                    {fileNameError && (
                      <p
                        id={fileNameErrorId}
                        className="field-error"
                        role="alert"
                      >
                        {fileNameError}
                      </p>
                    )}
                  </div>

                  <div className="form-field evidence-description-field">
                    <label htmlFor={descriptionId}>
                      Description (optional)
                    </label>
                    <input
                      id={descriptionId}
                      type="text"
                      value={item.description}
                      maxLength={MAX_EVIDENCE_DESCRIPTION_LENGTH}
                      placeholder="Short note describing what the file records"
                      aria-invalid={Boolean(descriptionError)}
                      aria-describedby={
                        descriptionError ? descriptionErrorId : undefined
                      }
                      onChange={(event) =>
                        onChangeItem(item.id, "description", event.target.value)
                      }
                    />
                    {descriptionError && (
                      <p
                        id={descriptionErrorId}
                        className="field-error"
                        role="alert"
                      >
                        {descriptionError}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mono-label evidence-counter">
        {items.length} / {MAX_EVIDENCE_ITEMS} ITEMS
      </p>
    </fieldset>
  );
}
