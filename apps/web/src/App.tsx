import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import type { EvidenceType, ProjectContext } from "@constructqa/shared";
import { getHealth } from "./api/health";
import type { HealthResponse } from "./api/health";
import { getProjectContext } from "./api/context";
import { AppHeader } from "./components/layout/AppHeader";
import type { ApiConnectionStatus } from "./components/layout/SystemStatus";
import { IssueEditorForm } from "./features/issue-editor/IssueEditorForm";
import { ProjectContextPanel } from "./features/issue-editor/ProjectContextPanel";
import type { ContextLoadStatus } from "./features/issue-editor/ProjectContextPanel";
import {
  buildIssueDraft,
  hasEditorValidationErrors,
  validateEditorForm,
} from "./features/issue-editor/draft-builder";
import {
  MAX_EVIDENCE_ITEMS,
  createInitialEditorState,
  getDisciplineLabel,
} from "./features/issue-editor/types";
import type {
  EditorValidationErrors,
  IssueEditorState,
  PreparedDraftSnapshot,
} from "./features/issue-editor/types";
import "./App.css";

const EMPTY_ERRORS: EditorValidationErrors = {
  evidenceFileNames: {},
  evidenceDescriptions: {},
};

function App() {
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthAttempt, setHealthAttempt] = useState(0);

  const [contextStatus, setContextStatus] =
    useState<ContextLoadStatus>("loading");
  const [contextData, setContextData] = useState<ProjectContext | null>(null);
  const [contextAttempt, setContextAttempt] = useState(0);

  const [editorState, setEditorState] = useState<IssueEditorState>(
    createInitialEditorState,
  );
  const [editorErrors, setEditorErrors] =
    useState<EditorValidationErrors>(EMPTY_ERRORS);
  const [preparedSnapshot, setPreparedSnapshot] =
    useState<PreparedDraftSnapshot | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const evidenceCounterRef = useRef(0);
  const submitControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      submitControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      setApiStatus("checking");
      setHealth(null);

      try {
        const data = await getHealth(controller.signal);

        if (!controller.signal.aborted) {
          setHealth(data);
          setApiStatus("connected");
          setSubmitError(null);
        }
      } catch {
        if (!controller.signal.aborted) {
          setApiStatus("unavailable");
        }
      }
    }

    void checkHealth();

    return () => controller.abort();
  }, [healthAttempt]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadContext() {
      setContextStatus("loading");

      try {
        const data = await getProjectContext(controller.signal);

        if (!controller.signal.aborted) {
          setContextData(data);
          setContextStatus("ready");
        }
      } catch {
        if (!controller.signal.aborted) {
          setContextData(null);
          setContextStatus("error");
        }
      }
    }

    void loadContext();

    return () => controller.abort();
  }, [contextAttempt]);

  const projects = useMemo(() => contextData?.projects ?? [], [contextData]);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === editorState.projectId),
    [projects, editorState.projectId],
  );

  const availableLocations = useMemo(() => {
    if (!contextData || !editorState.projectId) {
      return [];
    }

    return contextData.locations.filter(
      (location) => location.projectId === editorState.projectId,
    );
  }, [contextData, editorState.projectId]);

  const availableDocuments = useMemo(() => {
    if (!contextData || !editorState.projectId) {
      return [];
    }

    return contextData.documents.filter(
      (document) => document.projectId === editorState.projectId,
    );
  }, [contextData, editorState.projectId]);

  function handleHeaderRefresh() {
    setSubmitError(null);
    setHealthAttempt((previous) => previous + 1);
    setContextAttempt((previous) => previous + 1);
  }

  function handleRetryContext() {
    setSubmitError(null);
    setContextAttempt((previous) => previous + 1);
    setHealthAttempt((previous) => previous + 1);
  }

  function handleProjectChange(nextProjectId: string) {
    setEditorState((previous) => {
      const nextLocationValid =
        Boolean(nextProjectId) &&
        Boolean(previous.locationId) &&
        Boolean(
          contextData?.locations.some(
            (location) =>
              location.id === previous.locationId &&
              location.projectId === nextProjectId,
          ),
        );

      return {
        ...previous,
        projectId: nextProjectId,
        locationId: nextLocationValid ? previous.locationId : "",
      };
    });

    if (nextProjectId) {
      setEditorErrors((previous) =>
        previous.emptyDraft ? { ...previous, emptyDraft: undefined } : previous,
      );
    }
  }

  function handleFieldChange<
    K extends keyof Omit<
      IssueEditorState,
      "projectId" | "evidence" | "enableAI"
    >,
  >(field: K, value: IssueEditorState[K]) {
    setEditorState((previous) => ({
      ...previous,
      [field]: value,
    }));

    setEditorErrors((previous) => {
      if (field in previous || previous.emptyDraft) {
        return {
          ...previous,
          emptyDraft: undefined,
          [field]: undefined,
        };
      }

      return previous;
    });
  }

  function handleToggleAI(enabled: boolean) {
    setEditorState((previous) => ({
      ...previous,
      enableAI: enabled,
    }));
  }

  function handleAddEvidence() {
    setEditorState((previous) => {
      if (previous.evidence.length >= MAX_EVIDENCE_ITEMS) {
        return previous;
      }

      evidenceCounterRef.current += 1;

      return {
        ...previous,
        evidence: [
          ...previous.evidence,
          {
            id: `ev-${evidenceCounterRef.current}`,
            type: "PHOTO",
            fileName: "",
            description: "",
          },
        ],
      };
    });

    setEditorErrors((previous) =>
      previous.emptyDraft ? { ...previous, emptyDraft: undefined } : previous,
    );
  }

  function handleRemoveEvidence(id: string) {
    setEditorState((previous) => ({
      ...previous,
      evidence: previous.evidence.filter((item) => item.id !== id),
    }));

    setEditorErrors((previous) => {
      const nextFileNames = { ...previous.evidenceFileNames };
      const nextDescriptions = { ...previous.evidenceDescriptions };
      delete nextFileNames[id];
      delete nextDescriptions[id];

      return {
        ...previous,
        evidenceLimit: undefined,
        evidenceFileNames: nextFileNames,
        evidenceDescriptions: nextDescriptions,
      };
    });
  }

  function handleChangeEvidence(
    id: string,
    field: "type" | "fileName" | "description",
    value: string,
  ) {
    setEditorState((previous) => ({
      ...previous,
      evidence: previous.evidence.map((item) => {
        if (item.id !== id) {
          return item;
        }

        if (field === "type") {
          return { ...item, type: value as EvidenceType };
        }

        return { ...item, [field]: value };
      }),
    }));

    if (field === "fileName" || field === "description") {
      setEditorErrors((previous) => {
        if (field === "fileName" && previous.evidenceFileNames[id]) {
          const nextFileNames = { ...previous.evidenceFileNames };
          delete nextFileNames[id];
          return { ...previous, evidenceFileNames: nextFileNames };
        }

        if (field === "description" && previous.evidenceDescriptions[id]) {
          const nextDescriptions = { ...previous.evidenceDescriptions };
          delete nextDescriptions[id];
          return { ...previous, evidenceDescriptions: nextDescriptions };
        }

        return previous;
      });
    }
  }

  async function handleSubmitDraft() {
    const validationErrors = validateEditorForm(editorState);
    setEditorErrors(validationErrors);

    if (hasEditorValidationErrors(validationErrors)) {
      setPreparedSnapshot(null);
      return;
    }

    submitControllerRef.current?.abort();
    const controller = new AbortController();
    submitControllerRef.current = controller;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const data = await getHealth(controller.signal);

      if (controller.signal.aborted) {
        return;
      }

      setHealth(data);
      setApiStatus("connected");

      const draft = buildIssueDraft(editorState);

      setPreparedSnapshot({
        draft,
        enableAI: editorState.enableAI,
        preparedAt: new Date().toISOString(),
      });
    } catch {
      if (controller.signal.aborted) {
        return;
      }

      setHealth(null);
      setApiStatus("unavailable");
      setContextData(null);
      setContextStatus("error");
      setPreparedSnapshot(null);
      setSubmitError(
        "Unable to reach the backend API. Your draft has been preserved locally — reconnect and retry.",
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsSubmitting(false);
      }
    }
  }

  function handleResetDraft() {
    submitControllerRef.current?.abort();
    setIsSubmitting(false);
    setSubmitError(null);
    setEditorState(createInitialEditorState());
    setEditorErrors(EMPTY_ERRORS);
    setPreparedSnapshot(null);
  }

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <AppHeader
        status={apiStatus}
        serviceName={health?.service}
        onRefresh={handleHeaderRefresh}
      />

      <main id="main-content" className="workspace">
        <section className="workspace-intro" aria-labelledby="inspector-title">
          <p className="mono-label workspace-eyebrow">
            MODULE 01 / ISSUE QUALITY REVIEW
          </p>
          <h1 id="inspector-title">Issue Inspector</h1>
          <p className="workspace-lead">
            Review construction issue reports for completeness, reference
            consistency, and clarity before submission.
          </p>
          <p className="workspace-tagline">
            Better construction workflows start with reliable information.
          </p>
        </section>

        <div className="desk-layout">
          <section
            className="inspection-sheet"
            aria-labelledby="editor-sheet-heading"
          >
            <div className="sheet-header">
              <span className="mono-label" id="editor-sheet-heading">
                01 DESCRIBE / ISSUE DRAFT
              </span>
              <span className="mono-label sheet-meta">
                INCOMPLETE DRAFTS PERMITTED
              </span>
            </div>

            <div className="sheet-body">
              <IssueEditorForm
                state={editorState}
                errors={editorErrors}
                apiStatus={apiStatus}
                isSubmitting={isSubmitting}
                contextStatus={contextStatus}
                projects={projects}
                availableLocations={availableLocations}
                availableDocuments={availableDocuments}
                onProjectChange={handleProjectChange}
                onFieldChange={handleFieldChange}
                onToggleAI={handleToggleAI}
                onAddEvidence={handleAddEvidence}
                onRemoveEvidence={handleRemoveEvidence}
                onChangeEvidence={handleChangeEvidence}
                onSubmit={() => {
                  void handleSubmitDraft();
                }}
                onReset={handleResetDraft}
              />
            </div>
          </section>

          <aside className="desk-sidebar" aria-label="Context and review">
            <ProjectContextPanel
              status={contextStatus}
              selectedProject={selectedProject}
              projectLocations={availableLocations}
              projectDocuments={availableDocuments}
              onRetry={handleRetryContext}
            />

            <section
              className="side-panel"
              aria-labelledby="review-panel-heading"
            >
              <div className="panel-header">
                <span className="mono-label" id="review-panel-heading">
                  02 INSPECT &amp; 03 REVIEW
                </span>
                <span className="mono-label panel-meta">M5.4–M5.5</span>
              </div>

              <div className="panel-body">
                {submitError ? (
                  <div className="panel-error" role="alert">
                    <div className="panel-error-message">
                      <AlertCircle
                        className="status-icon"
                        size={15}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span>{submitError}</span>
                    </div>
                  </div>
                ) : !preparedSnapshot ? (
                  <p className="panel-empty">
                    Complete any subset of fields and select{" "}
                    <strong>Inspect issue</strong> to prepare a schema-valid
                    issue draft snapshot. Live assessment execution and
                    annotated findings will be connected in M5.4–M5.5.
                  </p>
                ) : (
                  <div
                    className="snapshot-preview"
                    role="status"
                    aria-live="polite"
                  >
                    <p className="snapshot-notice">
                      Draft validated against <code>IssueDraftSchema</code>.
                      Live assessment execution and findings report will be
                      connected in M5.4–M5.5; no findings have been generated
                      yet.
                    </p>

                    <dl className="snapshot-list">
                      <div className="snapshot-row">
                        <dt className="mono-label">PROJECT</dt>
                        <dd>{preparedSnapshot.draft.projectId ?? "Not set"}</dd>
                      </div>
                      <div className="snapshot-row">
                        <dt className="mono-label">LOCATION</dt>
                        <dd>
                          {preparedSnapshot.draft.locationId ?? "Not set"}
                        </dd>
                      </div>
                      <div className="snapshot-row">
                        <dt className="mono-label">DISCIPLINE</dt>
                        <dd>
                          {preparedSnapshot.draft.discipline
                            ? getDisciplineLabel(
                                preparedSnapshot.draft.discipline,
                              )
                            : "Not set"}
                        </dd>
                      </div>
                      <div className="snapshot-row">
                        <dt className="mono-label">TITLE</dt>
                        <dd>{preparedSnapshot.draft.title ?? "Not set"}</dd>
                      </div>
                      <div className="snapshot-row">
                        <dt className="mono-label">DOCUMENT REF</dt>
                        <dd>
                          {preparedSnapshot.draft.documentReference
                            ? `${preparedSnapshot.draft.documentReference.documentNumber ?? "(missing number)"} / Rev ${preparedSnapshot.draft.documentReference.revision ?? "(missing revision)"}`
                            : "Omitted"}
                        </dd>
                      </div>
                      <div className="snapshot-row">
                        <dt className="mono-label">EVIDENCE ITEMS</dt>
                        <dd>{preparedSnapshot.draft.evidence.length}</dd>
                      </div>
                      <div className="snapshot-row">
                        <dt className="mono-label">AI ANALYSIS</dt>
                        <dd>
                          {preparedSnapshot.enableAI
                            ? "Requested (opt-in)"
                            : "Off (deterministic only)"}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <ul className="footer-notices" aria-label="Application scope notices">
            <li>Experimental MVP</li>
            <li>Advisory assessment</li>
            <li>Human review required</li>
          </ul>
        </div>
      </footer>
    </>
  );
}

export default App;
