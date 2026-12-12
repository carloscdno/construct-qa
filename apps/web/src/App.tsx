import { useEffect, useMemo, useRef, useState } from "react";
import type {
  EvidenceType,
  IssueDraft,
  ProjectContext,
  ValidationResult,
} from "@constructqa/shared";
import { getHealth } from "./api/health";
import type { HealthResponse } from "./api/health";
import { getProjectContext } from "./api/context";
import { AssessmentApiError, assessIssueDraft } from "./api/assessments";
import { AppHeader } from "./components/layout/AppHeader";
import type { ApiConnectionStatus } from "./components/layout/SystemStatus";
import { IssueEditorForm } from "./features/issue-editor/IssueEditorForm";
import { ProjectContextPanel } from "./features/issue-editor/ProjectContextPanel";
import type { ContextLoadStatus } from "./features/issue-editor/ProjectContextPanel";
import {
  buildIssueDraft,
  hasEditorValidationErrors,
  hasEvidenceComposerErrors,
  hasUnconfirmedEvidenceInput,
  serializeEditorComparisonKey,
  validateEditorForm,
  validateEvidenceComposer,
} from "./features/issue-editor/draft-builder";
import {
  clearStoredDraft,
  loadStoredDraft,
  saveStoredDraft,
} from "./features/issue-editor/draft-storage";
import {
  MAX_EVIDENCE_ITEMS,
  createInitialEditorState,
  createInitialEvidenceComposer,
} from "./features/issue-editor/types";
import type {
  EditorValidationErrors,
  EvidenceComposerErrors,
  EvidenceComposerState,
  IssueEditorState,
} from "./features/issue-editor/types";
import { AssessmentErrorPanel } from "./features/inspection-report/AssessmentErrorPanel";
import type { AssessmentRequestError } from "./features/inspection-report/AssessmentErrorPanel";
import { AssessmentLoadingPanel } from "./features/inspection-report/AssessmentLoadingPanel";
import { InspectionReport } from "./features/inspection-report/InspectionReport";
import "./App.css";

interface AssessmentRecord {
  draft: IssueDraft;
  result: ValidationResult;
  submittedKey: string;
}

const EMPTY_ERRORS: EditorValidationErrors = {};
const EMPTY_COMPOSER_ERRORS: EvidenceComposerErrors = {};

function getScrollBehavior(): ScrollBehavior {
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return "auto";
  }

  return "smooth";
}

function readDemoCodeFromHash(): string {
  if (typeof window === "undefined" || !window.location.hash) {
    return "";
  }

  const rawHash = window.location.hash.slice(1);
  const params = new URLSearchParams(rawHash);
  const code = params.get("demo-code")?.trim() ?? "";

  return code ? code.slice(0, 128) : "";
}

function stripDemoCodeFromHash(): void {
  if (typeof window === "undefined" || !window.location.hash) {
    return;
  }

  const rawHash = window.location.hash.slice(1);
  const params = new URLSearchParams(rawHash);

  if (!params.has("demo-code")) {
    return;
  }

  params.delete("demo-code");
  const remaining = params.toString();
  const nextUrl = `${window.location.pathname}${window.location.search}${remaining ? `#${remaining}` : ""}`;
  window.history.replaceState(null, "", nextUrl);
}

function App() {
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthAttempt, setHealthAttempt] = useState(0);

  const [contextStatus, setContextStatus] =
    useState<ContextLoadStatus>("loading");
  const [contextData, setContextData] = useState<ProjectContext | null>(null);
  const [contextAttempt, setContextAttempt] = useState(0);

  const [initialDraft] = useState(loadStoredDraft);

  const [editorState, setEditorState] = useState<IssueEditorState>(
    initialDraft.editorState,
  );
  const [editorErrors, setEditorErrors] =
    useState<EditorValidationErrors>(EMPTY_ERRORS);
  const [evidenceComposer, setEvidenceComposer] =
    useState<EvidenceComposerState>(initialDraft.evidenceComposer);
  const [evidenceComposerErrors, setEvidenceComposerErrors] =
    useState<EvidenceComposerErrors>(EMPTY_COMPOSER_ERRORS);
  const [evidenceFeedback, setEvidenceFeedback] = useState<string | null>(null);
  const [initialLinkDemoCode] = useState(readDemoCodeFromHash);
  const [demoAccessCode, setDemoAccessCode] = useState(initialLinkDemoCode);
  const [isDemoCodeFromLink, setIsDemoCodeFromLink] = useState(
    Boolean(initialLinkDemoCode),
  );

  const [assessmentRecord, setAssessmentRecord] =
    useState<AssessmentRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingWithAI, setSubmittingWithAI] = useState(false);
  const [submitError, setSubmitError] = useState<AssessmentRequestError | null>(
    null,
  );
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);

  const evidenceCounterRef = useRef(initialDraft.editorState.evidence.length);
  const submitControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const editorSectionRef = useRef<HTMLElement | null>(null);
  const reportSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    saveStoredDraft(editorState, evidenceComposer);
  }, [editorState, evidenceComposer]);

  useEffect(() => {
    function syncDemoCodeFromHash() {
      const codeFromHash = readDemoCodeFromHash();
      if (codeFromHash) {
        setDemoAccessCode(codeFromHash);
        setIsDemoCodeFromLink(true);
      }

      stripDemoCodeFromHash();
    }

    syncDemoCodeFromHash();
    window.addEventListener("hashchange", syncDemoCodeFromHash);

    return () => {
      window.removeEventListener("hashchange", syncDemoCodeFromHash);
    };
  }, []);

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
          setSubmitError((previous) =>
            previous?.kind === "network" ? null : previous,
          );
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
  const allLocations = useMemo(
    () => contextData?.locations ?? [],
    [contextData],
  );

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

  const currentComparisonKey = useMemo(
    () =>
      `${serializeEditorComparisonKey(editorState)}|${
        editorState.enableAI ? demoAccessCode.trim() : ""
      }`,
    [editorState, demoAccessCode],
  );

  const isResultStale = useMemo(() => {
    if (!assessmentRecord) {
      return false;
    }

    return (
      currentComparisonKey !== assessmentRecord.submittedKey ||
      hasUnconfirmedEvidenceInput(evidenceComposer)
    );
  }, [assessmentRecord, currentComparisonKey, evidenceComposer]);

  function handleHeaderRefresh() {
    setCancelNotice(null);
    setSubmitError((previous) =>
      previous?.kind === "network" ? null : previous,
    );
    setHealthAttempt((previous) => previous + 1);
    setContextAttempt((previous) => previous + 1);
  }

  function handleRetryContext() {
    setCancelNotice(null);
    setSubmitError((previous) =>
      previous?.kind === "network" ? null : previous,
    );
    setContextAttempt((previous) => previous + 1);
    setHealthAttempt((previous) => previous + 1);
  }

  function handleProjectChange(nextProjectId: string) {
    setCancelNotice(null);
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
    setCancelNotice(null);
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
    setCancelNotice(null);
    setEditorState((previous) => ({
      ...previous,
      enableAI: enabled,
    }));
  }

  function handleDemoAccessCodeChange(value: string) {
    setCancelNotice(null);
    setDemoAccessCode(value);
  }

  function handleEvidenceComposerChange(
    field: "type" | "fileName" | "description",
    value: string,
  ) {
    setCancelNotice(null);
    setEvidenceComposer((previous) => {
      if (field === "type") {
        return { ...previous, type: value as EvidenceType };
      }

      return { ...previous, [field]: value };
    });

    setEvidenceFeedback(null);

    if (field === "fileName" || field === "description") {
      setEvidenceComposerErrors((previous) => ({
        ...previous,
        [field]: undefined,
      }));
    }

    setEditorErrors((previous) =>
      previous.unconfirmedEvidence
        ? { ...previous, unconfirmedEvidence: undefined }
        : previous,
    );
  }

  function handleConfirmAddEvidence() {
    setCancelNotice(null);
    const errors = validateEvidenceComposer(
      evidenceComposer,
      editorState.evidence.length,
    );
    setEvidenceComposerErrors(errors);

    if (hasEvidenceComposerErrors(errors)) {
      setEvidenceFeedback(null);
      return;
    }

    evidenceCounterRef.current += 1;

    const trimmedFileName = evidenceComposer.fileName.trim();
    const trimmedDescription = evidenceComposer.description.trim();
    const nextCount = editorState.evidence.length + 1;

    setEditorState((previous) => ({
      ...previous,
      evidence: [
        ...previous.evidence,
        {
          id: `ev-${evidenceCounterRef.current}`,
          type: evidenceComposer.type,
          fileName: trimmedFileName,
          description: trimmedDescription,
        },
      ],
    }));

    setEvidenceComposer(createInitialEvidenceComposer());
    setEvidenceComposerErrors(EMPTY_COMPOSER_ERRORS);
    setEvidenceFeedback(
      `Evidence metadata added: "${trimmedFileName}" (${nextCount} of ${MAX_EVIDENCE_ITEMS}).`,
    );

    setEditorErrors((previous) =>
      previous.emptyDraft || previous.unconfirmedEvidence
        ? {
            ...previous,
            emptyDraft: undefined,
            unconfirmedEvidence: undefined,
          }
        : previous,
    );
  }

  function handleRemoveEvidence(id: string) {
    setCancelNotice(null);
    setEditorState((previous) => ({
      ...previous,
      evidence: previous.evidence.filter((item) => item.id !== id),
    }));

    setEvidenceFeedback(null);
    setEvidenceComposerErrors((previous) => ({
      ...previous,
      limit: undefined,
    }));
    setEditorErrors((previous) => ({
      ...previous,
      evidenceLimit: undefined,
    }));
  }

  async function handleSubmitDraft() {
    const validationErrors = validateEditorForm(editorState, evidenceComposer);
    setEditorErrors(validationErrors);

    if (hasEditorValidationErrors(validationErrors)) {
      return;
    }

    const draft = buildIssueDraft(editorState);
    const submittedKey = currentComparisonKey;
    const enableAI = editorState.enableAI;
    const accessCodeForRequest = enableAI ? demoAccessCode : undefined;

    submitControllerRef.current?.abort();
    const controller = new AbortController();
    submitControllerRef.current = controller;

    requestIdRef.current += 1;
    const currentRequestId = requestIdRef.current;

    setIsSubmitting(true);
    setSubmittingWithAI(enableAI);
    setSubmitError(null);
    setCancelNotice(null);

    try {
      const result = await assessIssueDraft(draft, {
        enableAI,
        demoAccessCode: accessCodeForRequest,
        signal: controller.signal,
      });

      if (
        controller.signal.aborted ||
        currentRequestId !== requestIdRef.current
      ) {
        return;
      }

      setAssessmentRecord({ draft, result, submittedKey });
      setApiStatus("connected");

      if (contextStatus === "error") {
        setContextAttempt((previous) => previous + 1);
      }

      reportSectionRef.current?.scrollIntoView({
        behavior: getScrollBehavior(),
        block: "start",
      });
    } catch (error) {
      if (
        controller.signal.aborted ||
        currentRequestId !== requestIdRef.current
      ) {
        return;
      }

      if (error instanceof AssessmentApiError) {
        setSubmitError({
          kind: error.code ? "api" : "invalid_response",
          message: error.message,
          status: error.status,
          code: error.code,
          details: error.details,
        });
      } else {
        setHealth(null);
        setApiStatus("unavailable");
        setContextData(null);
        setContextStatus("error");
        setSubmitError({
          kind: "network",
          message:
            "Unable to reach the backend API. Your draft has been preserved locally — reconnect and retry.",
        });
      }
    } finally {
      if (
        !controller.signal.aborted &&
        currentRequestId === requestIdRef.current
      ) {
        setIsSubmitting(false);
      }
    }
  }

  function handleCancelInspection() {
    if (!isSubmitting) {
      return;
    }

    submitControllerRef.current?.abort();
    submitControllerRef.current = null;
    requestIdRef.current += 1;
    setIsSubmitting(false);
    setCancelNotice(
      "Inspection cancelled. Your draft remains ready to edit or re-inspect.",
    );
  }

  function handleRetryInspection() {
    if (submitError?.kind === "network") {
      setHealthAttempt((previous) => previous + 1);
      setContextAttempt((previous) => previous + 1);
    }

    void handleSubmitDraft();
  }

  function handleDismissError() {
    setSubmitError(null);
  }

  function handleEditDraft() {
    editorSectionRef.current?.scrollIntoView({
      behavior: getScrollBehavior(),
      block: "start",
    });

    const focusTarget = document.getElementById("issue-title");
    if (focusTarget instanceof HTMLElement) {
      focusTarget.focus({ preventScroll: true });
    }
  }

  function handleResetDraft() {
    submitControllerRef.current?.abort();
    submitControllerRef.current = null;
    requestIdRef.current += 1;
    clearStoredDraft();
    setIsSubmitting(false);
    setSubmitError(null);
    setCancelNotice(null);
    setEditorState(createInitialEditorState());
    setEditorErrors(EMPTY_ERRORS);
    setEvidenceComposer(createInitialEvidenceComposer());
    setEvidenceComposerErrors(EMPTY_COMPOSER_ERRORS);
    setEvidenceFeedback(null);
    if (!isDemoCodeFromLink) {
      setDemoAccessCode("");
    }
    setAssessmentRecord(null);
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
            ref={editorSectionRef}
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
                isResultStale={isResultStale}
                contextStatus={contextStatus}
                projects={projects}
                availableLocations={availableLocations}
                availableDocuments={availableDocuments}
                onProjectChange={handleProjectChange}
                onFieldChange={handleFieldChange}
                onToggleAI={handleToggleAI}
                demoAccessCode={demoAccessCode}
                isDemoCodeFromLink={isDemoCodeFromLink}
                onDemoAccessCodeChange={handleDemoAccessCodeChange}
                evidenceComposer={evidenceComposer}
                evidenceComposerErrors={evidenceComposerErrors}
                evidenceFeedback={evidenceFeedback}
                onEvidenceComposerChange={handleEvidenceComposerChange}
                onConfirmAddEvidence={handleConfirmAddEvidence}
                onRemoveEvidence={handleRemoveEvidence}
                onSubmit={() => {
                  void handleSubmitDraft();
                }}
                onCancelSubmit={handleCancelInspection}
                onReset={handleResetDraft}
              />
            </div>
          </section>

          <aside className="desk-sidebar" aria-label="Project reference">
            <ProjectContextPanel
              status={contextStatus}
              selectedProject={selectedProject}
              projectLocations={availableLocations}
              projectDocuments={availableDocuments}
              onRetry={handleRetryContext}
            />
          </aside>
        </div>

        <section
          ref={reportSectionRef}
          className="report-section"
          aria-label="Inspection report"
        >
          {isSubmitting && (
            <AssessmentLoadingPanel
              enableAI={submittingWithAI}
              hasPreviousReport={Boolean(assessmentRecord)}
              onCancel={handleCancelInspection}
            />
          )}

          {cancelNotice && !isSubmitting && (
            <p className="cancel-notice" role="status" aria-live="polite">
              {cancelNotice}
            </p>
          )}

          {submitError && (
            <AssessmentErrorPanel
              error={submitError}
              isSubmitting={isSubmitting}
              onRetry={handleRetryInspection}
              onDismiss={handleDismissError}
            />
          )}

          {assessmentRecord ? (
            <InspectionReport
              draft={assessmentRecord.draft}
              result={assessmentRecord.result}
              projects={projects}
              locations={allLocations}
              isStale={isResultStale}
              isSubmitting={isSubmitting}
              canReinspect={apiStatus === "connected"}
              onReinspect={() => {
                void handleSubmitDraft();
              }}
              onEditDraft={handleEditDraft}
            />
          ) : (
            !isSubmitting &&
            !submitError && (
              <div className="report-placeholder">
                <div className="sheet-header">
                  <span className="mono-label">
                    02 INSPECT &amp; 03 REVIEW / REPORT
                  </span>
                  <span className="mono-label sheet-meta">AWAITING DRAFT</span>
                </div>
                <div className="panel-body">
                  <p className="panel-empty">
                    Enter at least one issue field above and select{" "}
                    <strong>Inspect issue</strong> to generate an annotated
                    inspection report.
                  </p>
                </div>
              </div>
            )
          )}
        </section>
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
