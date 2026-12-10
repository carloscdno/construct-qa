import { useEffect, useState } from "react";
import { getHealth } from "./api/health";
import type { HealthResponse } from "./api/health";
import { AppHeader } from "./components/layout/AppHeader";
import type { ApiConnectionStatus } from "./components/layout/SystemStatus";
import "./App.css";

interface WorkflowStage {
  index: string;
  name: string;
  summary: string;
  milestone: string;
}

const WORKFLOW_STAGES: readonly WorkflowStage[] = [
  {
    index: "01",
    name: "Describe",
    summary:
      "Capture issue title, description, project context, discipline, location, and optional document reference or evidence metadata.",
    milestone: "M5.3",
  },
  {
    index: "02",
    name: "Inspect",
    summary:
      "Run deterministic business-rule validation first, with optional opt-in AI analysis and explicit degradation handling.",
    milestone: "M5.5",
  },
  {
    index: "03",
    name: "Review",
    summary:
      "Examine numbered findings with source, severity, grounded evidence excerpts, and recommendations before human revision.",
    milestone: "M5.4",
  },
];

function App() {
  const [status, setStatus] = useState<ApiConnectionStatus>("checking");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      setStatus("checking");
      setHealth(null);

      try {
        const data = await getHealth(controller.signal);

        if (!controller.signal.aborted) {
          setHealth(data);
          setStatus("connected");
        }
      } catch {
        if (!controller.signal.aborted) {
          setStatus("unavailable");
        }
      }
    }

    void checkHealth();

    return () => controller.abort();
  }, [attempt]);

  function handleRefresh() {
    setAttempt((previous) => previous + 1);
  }

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <AppHeader
        status={status}
        serviceName={health?.service}
        onRefresh={handleRefresh}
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

        <section
          className="inspection-sheet"
          aria-labelledby="inspection-sheet-heading"
        >
          <div className="sheet-header">
            <span className="mono-label">INSPECTION SHEET</span>
            <span className="mono-label sheet-meta">
              FOUNDATION SHELL / M5.2
            </span>
          </div>

          <div className="sheet-body">
            <div className="sheet-intro">
              <h2 id="inspection-sheet-heading">Inspection workflow</h2>
              <p className="sheet-description">
                This workspace shell establishes the Technical Editorial layout
                for the digital inspection desk. Interactive issue entry, live
                assessment execution, and annotated findings will be introduced
                in upcoming milestones.
              </p>
            </div>

            <ol className="workflow-outline">
              {WORKFLOW_STAGES.map((stage) => (
                <li key={stage.index} className="workflow-stage">
                  <div className="workflow-stage-meta">
                    <span className="workflow-stage-index" aria-hidden="true">
                      {stage.index}
                    </span>
                    <span className="mono-label workflow-stage-milestone">
                      {stage.milestone}
                    </span>
                  </div>
                  <h3>{stage.name}</h3>
                  <p>{stage.summary}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="sheet-footer">
            <p className="sheet-note">
              No synthetic issue drafts or fabricated assessment results are
              rendered in this foundation view.
            </p>
          </div>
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
