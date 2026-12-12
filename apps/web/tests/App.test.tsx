import { StrictMode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ProjectContext, ValidationResult } from "@constructqa/shared";
import App from "../src/App";

const MOCK_CONTEXT: ProjectContext = {
  projects: [
    {
      id: "PRJ-001",
      name: "Riverside Residential Complex",
      description: "Residential development.",
    },
    {
      id: "PRJ-002",
      name: "Northpoint Business Center",
      description: "Commercial office development.",
    },
  ],
  locations: [
    {
      id: "LOC-001",
      projectId: "PRJ-001",
      building: "Building A",
      level: "Level 03",
      zone: "Unit 301",
    },
    {
      id: "LOC-007",
      projectId: "PRJ-002",
      building: "Main Building",
      level: "Level 03",
      zone: "Restroom",
    },
  ],
  documents: [
    {
      id: "DOC-001",
      projectId: "PRJ-001",
      documentNumber: "PL-103",
      title: "Level 03 Plumbing Layout",
      discipline: "PLUMBING",
      currentRevision: "C",
    },
  ],
};

function makeJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeIncompleteResult(assessmentId = "asm-101"): ValidationResult {
  return {
    assessmentId,
    assessedAt: "2026-12-10T16:00:00.000Z",
    status: "INCOMPLETE",
    findings: [
      {
        code: "MISSING_DESCRIPTION",
        source: "DETERMINISTIC",
        severity: "ERROR",
        category: "COMPLETENESS",
        field: "description",
        message: "Issue description is required.",
        recommendation: "Describe the observed condition clearly.",
        evidence: [],
        relatedIssueIds: [],
      },
    ],
    aiAnalysis: {
      status: "NOT_REQUESTED",
    },
  };
}

describe("App integration flows", () => {
  it("loads health/context, filters locations by project, blocks blank submit, submits an incomplete draft, detects stale edits, and resets cleanly", async () => {
    const user = userEvent.setup();
    const assessmentRequests: Array<{ url: string; body: string }> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/health") {
        return makeJsonResponse({ status: "ok", service: "constructqa-api" });
      }

      if (url === "/api/context") {
        return makeJsonResponse(MOCK_CONTEXT);
      }

      if (url.startsWith("/api/assessments")) {
        assessmentRequests.push({
          url,
          body: typeof init?.body === "string" ? init.body : "",
        });
        return makeJsonResponse(makeIncompleteResult());
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    render(<App />);

    await screen.findByText("API connected");
    const projectSelect = screen.getByLabelText("Project");
    await waitFor(() => expect(projectSelect).toBeEnabled());

    // Blank submission must be blocked locally without calling the API.
    await user.click(screen.getByRole("button", { name: "Inspect issue" }));
    expect(
      screen.getByText(/no issue information has been entered/i),
    ).toBeInTheDocument();
    expect(assessmentRequests).toHaveLength(0);

    // Selecting PRJ-001 enables and scopes Location options to PRJ-001 only.
    await user.selectOptions(projectSelect, "PRJ-001");
    const locationSelect = screen.getByLabelText("Location");
    expect(locationSelect).toBeEnabled();
    expect(
      screen.getByRole("option", {
        name: "LOC-001 — Building A · Level 03 · Unit 301",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", {
        name: "LOC-007 — Main Building · Level 03 · Restroom",
      }),
    ).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Title"), "Sink pipe leak");
    await user.click(screen.getByRole("button", { name: "Inspect issue" }));

    await screen.findByRole("heading", { name: "Incomplete" });
    expect(assessmentRequests).toHaveLength(1);
    expect(assessmentRequests[0]?.url).toBe("/api/assessments?enableAI=false");

    // Editing after assessment triggers stale state; reverting clears it.
    const titleInput = screen.getByLabelText("Title");
    await user.type(titleInput, " updated");
    expect(
      screen.getByText(/draft changed since this inspection/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Re-inspect issue" }),
    ).toBeInTheDocument();

    await user.clear(titleInput);
    await user.type(titleInput, "Sink pipe leak");
    expect(
      screen.queryByText(/draft changed since this inspection/i),
    ).not.toBeInTheDocument();

    // Reset clears draft, report, and sessionStorage.
    await user.click(screen.getByRole("button", { name: "Reset draft" }));
    expect(screen.getByLabelText("Title")).toHaveValue("");
    expect(
      screen.queryByRole("heading", { name: "Incomplete" }),
    ).not.toBeInTheDocument();
    expect(
      window.sessionStorage.getItem("constructqa:issue-editor-draft:v1"),
    ).toBeNull();
  });

  it("supports in-flight cancellation without overwriting state when aborted", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/health") {
        return makeJsonResponse({ status: "ok", service: "constructqa-api" });
      }

      if (url === "/api/context") {
        return makeJsonResponse(MOCK_CONTEXT);
      }

      if (url.startsWith("/api/assessments")) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    render(<App />);
    await screen.findByText("API connected");

    await user.type(screen.getByLabelText("Title"), "Slow check");
    await user.click(screen.getByRole("button", { name: "Inspect issue" }));

    expect(
      await screen.findByText(/running deterministic validation/i),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /cancel inspection/i }),
    );

    expect(
      await screen.findByText(/inspection cancelled/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Slow check");
  });

  it("handles structured API errors and network outages while preserving the draft and allowing recovery", async () => {
    const user = userEvent.setup();
    let mode: "api_error" | "network_error" | "ok" = "api_error";

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/health") {
        if (mode === "network_error") {
          throw new TypeError("Failed to fetch");
        }
        return makeJsonResponse({ status: "ok", service: "constructqa-api" });
      }

      if (url === "/api/context") {
        if (mode === "network_error") {
          throw new TypeError("Failed to fetch");
        }
        return makeJsonResponse(MOCK_CONTEXT);
      }

      if (url.startsWith("/api/assessments")) {
        if (mode === "api_error") {
          return makeJsonResponse(
            {
              error: {
                code: "INVALID_REQUEST",
                message: "Request validation failed.",
                details: [{ path: "title", message: "Invalid title" }],
              },
            },
            400,
          );
        }

        if (mode === "network_error") {
          throw new TypeError("Failed to fetch");
        }

        return makeJsonResponse(makeIncompleteResult("asm-recovered"));
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    render(<App />);
    await screen.findByText("API connected");

    await user.type(screen.getByLabelText("Title"), "Panel labeling missing");
    await user.click(screen.getByRole("button", { name: "Inspect issue" }));

    expect(
      await screen.findByText("Assessment request failed (HTTP 400)"),
    ).toBeInTheDocument();
    expect(screen.getByText("INVALID_REQUEST")).toBeInTheDocument();
    expect(screen.getByText("Invalid title")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue(
      "Panel labeling missing",
    );

    // Transition to network failure on retry -> API unavailable & draft preserved.
    mode = "network_error";
    await user.click(screen.getByRole("button", { name: /retry inspection/i }));

    expect(await screen.findByText("API unreachable")).toBeInTheDocument();
    expect(screen.getByText("API unavailable")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue(
      "Panel labeling missing",
    );

    // Recover API and retry -> report renders cleanly.
    mode = "ok";
    await user.click(screen.getByRole("button", { name: /retry inspection/i }));

    await screen.findByRole("heading", { name: "Incomplete" });
    expect(screen.getByText("API connected")).toBeInTheDocument();
    expect(screen.getByText(/ID asm-recovered/)).toBeInTheDocument();
  });

  it("completes a full issue draft with confirmed evidence, document reference, AI toggle, Edit draft, Re-inspect now, and header refresh", async () => {
    const user = userEvent.setup();
    const requestUrls: string[] = [];

    const completedResult: ValidationResult = {
      assessmentId: "asm-full-1",
      assessedAt: "2026-12-10T16:30:00.000Z",
      status: "NO_BLOCKING_FINDINGS",
      findings: [],
      aiAnalysis: {
        status: "COMPLETED",
        model: "gemini-3.5-flash-lite",
        extractedDetails: {
          affectedComponent: "cold water pipe",
          observedCondition: "dripping",
          reportedLocation: "Unit 301",
        },
      },
    };

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/health") {
        return makeJsonResponse({ status: "ok", service: "constructqa-api" });
      }

      if (url === "/api/context") {
        return makeJsonResponse(MOCK_CONTEXT);
      }

      if (url.startsWith("/api/assessments")) {
        requestUrls.push(url);
        return makeJsonResponse(completedResult);
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    render(<App />);
    await screen.findByText("API connected");
    await waitFor(() => expect(screen.getByLabelText("Project")).toBeEnabled());

    await user.selectOptions(screen.getByLabelText("Project"), "PRJ-001");
    await user.selectOptions(screen.getByLabelText("Location"), "LOC-001");
    await user.selectOptions(screen.getByLabelText("Discipline"), "PLUMBING");
    await user.type(
      screen.getByLabelText(/location details/i),
      "Below bathroom sink",
    );
    await user.type(screen.getByLabelText("Title"), "Sink leak in Unit 301");
    await user.type(
      screen.getByLabelText("Description"),
      "Cold water pipe is dripping below the bathroom sink.",
    );
    await user.type(screen.getByLabelText("Document number"), "PL-103");
    await user.type(screen.getByLabelText("Revision"), "C");

    // Unconfirmed evidence input must block submission until confirmed.
    await user.type(screen.getByLabelText(/file name/i), "unit-301-leak.jpg");
    await user.type(
      screen.getByLabelText(/description \(optional\)/i),
      "Under sink photo",
    );
    await user.click(screen.getByRole("button", { name: "Inspect issue" }));
    expect(
      screen.getByText(
        /you entered evidence details that have not been added/i,
      ),
    ).toBeInTheDocument();
    expect(requestUrls).toHaveLength(0);

    // Confirm adding evidence item, verify counter & feedback, then add & remove a second item.
    await user.click(
      screen.getByRole("button", { name: /add evidence item/i }),
    );
    expect(screen.getByText("1 / 20 ITEMS")).toBeInTheDocument();
    expect(
      screen.getByText(/evidence metadata added: "unit-301-leak\.jpg"/i),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Type"), "DOCUMENT");
    await user.type(screen.getByLabelText(/file name/i), "temp-note.pdf");
    await user.click(
      screen.getByRole("button", { name: /add evidence item/i }),
    );
    expect(screen.getByText("2 / 20 ITEMS")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Remove evidence item 2: temp-note.pdf",
      }),
    );
    expect(screen.getByText("1 / 20 ITEMS")).toBeInTheDocument();

    // Enable AI and submit.
    await user.click(screen.getByLabelText(/include ai-assisted analysis/i));
    await user.click(screen.getByRole("button", { name: "Inspect issue" }));

    await screen.findByRole("heading", { name: "No blocking findings" });
    expect(requestUrls).toEqual(["/api/assessments?enableAI=true"]);
    expect(
      screen.getByText(/no findings were reported for this draft/i),
    ).toBeInTheDocument();

    // Jump back to editor via Edit draft, edit title, and re-inspect via stale banner button.
    await user.click(screen.getByRole("button", { name: /edit draft/i }));
    expect(screen.getByLabelText("Title")).toHaveFocus();

    await user.type(screen.getByLabelText("Title"), " urgent");
    await user.click(screen.getByRole("button", { name: /re-inspect now/i }));
    await waitFor(() => expect(requestUrls).toHaveLength(2));

    // Manual header refresh works cleanly.
    await user.click(
      screen.getByRole("button", { name: /refresh api connection status/i }),
    );
    await screen.findByText("API connected");
  });

  it("shows Unexpected API response on invalid 200 payload and allows dismissing the error panel", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/health") {
        return makeJsonResponse({ status: "ok", service: "constructqa-api" });
      }

      if (url === "/api/context") {
        return makeJsonResponse(MOCK_CONTEXT);
      }

      if (url.startsWith("/api/assessments")) {
        return makeJsonResponse({ unexpected: true }, 200);
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    render(<App />);
    await screen.findByText("API connected");

    await user.type(screen.getByLabelText("Title"), "Broken contract response");
    await user.click(screen.getByRole("button", { name: "Inspect issue" }));

    expect(
      await screen.findByText("Unexpected API response"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    expect(
      screen.queryByText("Unexpected API response"),
    ).not.toBeInTheDocument();
  });

  it("shows Demo access code input only when AI is enabled, sends it in header without persisting to sessionStorage, and clears it on Reset draft", async () => {
    const user = userEvent.setup();
    let capturedHeaders: Record<string, string> | undefined;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/health") {
        return makeJsonResponse({ status: "ok", service: "constructqa-api" });
      }

      if (url === "/api/context") {
        return makeJsonResponse(MOCK_CONTEXT);
      }

      if (url.startsWith("/api/assessments")) {
        capturedHeaders = init?.headers as Record<string, string> | undefined;
        return makeJsonResponse(makeIncompleteResult("asm-demo-code"));
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    render(<App />);
    await screen.findByText("API connected");

    // Demo access code field is hidden while AI toggle is off.
    expect(
      screen.queryByLabelText(/demo access code/i),
    ).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Title"), "Check demo header");
    await user.click(screen.getByLabelText(/include ai-assisted analysis/i));

    const codeInput = screen.getByLabelText(/demo access code/i);
    expect(codeInput).toHaveAttribute("type", "password");

    await user.type(codeInput, "ephemeral-test-code");

    // Verify demo code is NEVER persisted to sessionStorage.
    const storedRaw =
      window.sessionStorage.getItem("constructqa:issue-editor-draft:v1") ?? "";
    expect(storedRaw).not.toContain("ephemeral-test-code");

    await user.click(screen.getByRole("button", { name: "Inspect issue" }));
    await screen.findByRole("heading", { name: "Incomplete" });

    expect(capturedHeaders?.["X-ConstructQA-Demo-Code"]).toBe(
      "ephemeral-test-code",
    );

    // Reset draft clears the in-memory code as well.
    await user.click(screen.getByRole("button", { name: "Reset draft" }));
    await user.click(screen.getByLabelText(/include ai-assisted analysis/i));
    expect(screen.getByLabelText(/demo access code/i)).toHaveValue("");
  });

  it("reads optional demo access code from URL hash under StrictMode, hides the passcode input, strips it from the address bar, and handles hashchange", async () => {
    const user = userEvent.setup();
    let capturedHeaders: Record<string, string> | undefined;

    window.history.replaceState(null, "", "/#demo-code=hash-ephemeral-code");

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url === "/api/health") {
        return makeJsonResponse({ status: "ok", service: "constructqa-api" });
      }

      if (url === "/api/context") {
        return makeJsonResponse(MOCK_CONTEXT);
      }

      if (url.startsWith("/api/assessments")) {
        capturedHeaders = init?.headers as Record<string, string> | undefined;
        return makeJsonResponse(makeIncompleteResult("asm-hash-code"));
      }

      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await screen.findByText("API connected");

    // Hash fragment must be stripped from the address bar immediately.
    expect(window.location.hash).toBe("");
    expect(
      window.sessionStorage.getItem("constructqa:issue-editor-draft:v1") ?? "",
    ).not.toContain("hash-ephemeral-code");

    await user.type(screen.getByLabelText("Title"), "Hash code check");
    await user.click(screen.getByLabelText(/include ai-assisted analysis/i));

    // When hydrated from a shared link, the manual passcode field is hidden.
    expect(
      screen.queryByLabelText(/demo access code/i),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Inspect issue" }));
    await screen.findByRole("heading", { name: "Incomplete" });

    expect(capturedHeaders?.["X-ConstructQA-Demo-Code"]).toBe(
      "hash-ephemeral-code",
    );

    // Resetting the draft preserves link-hydrated access for subsequent drafts.
    await user.click(screen.getByRole("button", { name: "Reset draft" }));
    await user.type(screen.getByLabelText("Title"), "Second draft with link");
    await user.click(screen.getByLabelText(/include ai-assisted analysis/i));
    expect(
      screen.queryByLabelText(/demo access code/i),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Inspect issue" }));
    await screen.findByRole("heading", { name: "Incomplete" });
    expect(capturedHeaders?.["X-ConstructQA-Demo-Code"]).toBe(
      "hash-ephemeral-code",
    );

    // Same-tab hashchange updates and immediately strips a new demo-code fragment,
    // while leaving unrelated fragments like #main-content intact.
    act(() => {
      window.history.replaceState(null, "", "/#demo-code=updated-hash-code");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(window.location.hash).toBe("");

    await user.click(screen.getByRole("button", { name: "Re-inspect issue" }));
    await screen.findByRole("heading", { name: "Incomplete" });
    expect(capturedHeaders?.["X-ConstructQA-Demo-Code"]).toBe(
      "updated-hash-code",
    );

    act(() => {
      window.history.replaceState(null, "", "/#main-content");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(window.location.hash).toBe("#main-content");
    window.history.replaceState(null, "", "/");
  });
});
