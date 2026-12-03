
import { useEffect, useState } from "react";
import { getHealth } from "./api/health";
import type { HealthResponse } from "./api/health";
import "./App.css";

type ConnectionState = "loading" | "online" | "offline";

function App() {
  const [connection, setConnection] =
    useState<ConnectionState>("loading");

  const [health, setHealth] =
    useState<HealthResponse | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      setConnection("loading");
      setHealth(null);

      try {
        const data = await getHealth(controller.signal);

        if (!controller.signal.aborted) {
          setHealth(data);
          setConnection("online");
        }
      } catch {
        if (!controller.signal.aborted) {
          setConnection("offline");
        }
      }
    }

    void checkHealth();

    return () => controller.abort();
  }, [attempt]);

  return (
    <>
      <header className="header">
        <div className="header-content">
          <h1>
            Construct<span>QA</span>
          </h1>
          <span className="version">v0.1.0</span>
        </div>
      </header>

      <main className="container">
        <section className="welcome">
          <p className="eyebrow">WORKSPACE / OVERVIEW</p>
          <h2>Welcome to ConstructQA</h2>
          <p>
            AI-assisted quality assurance for construction
            workflows.
          </p>
        </section>

        <section className="card">
          <div className="card-header">
            <h3>System status</h3>

            <span
              className={`status ${connection}`}
              role="status"
            >
              {connection === "loading" && "Checking"}
              {connection === "online" && "Operational"}
              {connection === "offline" && "Unavailable"}
            </span>
          </div>

          <p className="muted">Backend service</p>
          <strong>
            {health?.service ?? "constructqa-api"}
          </strong>

          <p className="message">
            {connection === "loading" &&
              "Checking backend availability..."}

            {connection === "online" &&
              "Successfully connected to the backend API."}

            {connection === "offline" &&
              "Unable to connect to the backend API."}
          </p>

          <button
            disabled={connection === "loading"}
            onClick={() => setAttempt((previous) => previous + 1)}
          >
            Check connection
          </button>
        </section>

        <section className="placeholder">
          <h3>Issue Inspector</h3>
          <p>Coming in a future milestone.</p>
        </section>
      </main>
    </>
  );
}

export default App;