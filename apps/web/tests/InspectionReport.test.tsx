import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type {
  ConstructionProject,
  IssueDraft,
  ProjectLocation,
  ValidationResult,
} from "@constructqa/shared";
import { InspectionReport } from "../src/features/inspection-report/InspectionReport";

const PROJECTS: ConstructionProject[] = [
  {
    id: "PRJ-001",
    name: "Riverside Residential Complex",
    description: "Residential development.",
  },
];

const LOCATIONS: ProjectLocation[] = [
  {
    id: "LOC-002",
    projectId: "PRJ-001",
    building: "Building A",
    level: "Level 03",
    zone: "Unit 302",
  },
];

const BASE_DRAFT: IssueDraft = {
  projectId: "PRJ-001",
  locationId: "LOC-002",
  discipline: "PLUMBING",
  title: "Water leakage below bathroom sink",
  description:
    "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 302.",
  evidence: [{ type: "PHOTO", fileName: "unit-302-leak.jpg" }],
};

describe("InspectionReport", () => {
  it("renders completed AI analysis with extracted details, selected location reference, human-friendly findings, and no raw internal finding codes", () => {
    const result: ValidationResult = {
      assessmentId: "asm-001",
      assessedAt: "2026-12-10T15:00:00.000Z",
      status: "NEEDS_REVIEW",
      findings: [
        {
          code: "DOCUMENT_REVISION_MISMATCH",
          source: "DETERMINISTIC",
          severity: "WARNING",
          category: "CONSISTENCY",
          field: "documentReference.revision",
          message: "Referenced document revision B does not match current C.",
          recommendation: "Confirm whether revision C applies.",
          evidence: [],
          relatedIssueIds: [],
        },
        {
          code: "POTENTIAL_DUPLICATE",
          source: "AI",
          severity: "WARNING",
          category: "DUPLICATION",
          message: "This report resembles an existing bathroom sink leak.",
          recommendation: "Compare with ISS-002 before logging a new issue.",
          evidence: [
            "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 302.",
          ],
          relatedIssueIds: ["ISS-002"],
        },
      ],
      aiAnalysis: {
        status: "COMPLETED",
        model: "gemini-3.5-flash-lite",
        extractedDetails: {
          affectedComponent: "cold water pipe connection",
          observedCondition: "Water is dripping",
          reportedLocation: "Unit 302",
        },
      },
    };

    const { container } = render(
      <InspectionReport
        draft={BASE_DRAFT}
        result={result}
        projects={PROJECTS}
        locations={LOCATIONS}
        isStale={false}
        isSubmitting={false}
        canReinspect={true}
        onReinspect={vi.fn()}
        onEditDraft={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Needs review" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("gemini-3.5-flash-lite")).toBeInTheDocument();
    expect(screen.getByText("cold water pipe connection")).toBeInTheDocument();
    expect(screen.getByText("Water is dripping")).toBeInTheDocument();
    expect(
      screen.getByText("Selected: LOC-002 — Building A · Level 03 · Unit 302"),
    ).toBeInTheDocument();

    expect(screen.getByText("Deterministic rule")).toBeInTheDocument();
    expect(screen.getByText("AI advisory")).toBeInTheDocument();
    expect(screen.getByText("Field: Document revision")).toBeInTheDocument();
    expect(screen.getByText("ISS-002")).toBeInTheDocument();

    // Internal finding codes must not be visible as user-facing text,
    // while data-finding-code remains available for automated assertions.
    expect(
      screen.queryByText("DOCUMENT_REVISION_MISMATCH"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("POTENTIAL_DUPLICATE")).not.toBeInTheDocument();
    expect(
      container.querySelector('[data-finding-code="POTENTIAL_DUPLICATE"]'),
    ).not.toBeNull();

    expect(screen.getByText(/human review required:/i)).toBeInTheDocument();
  });

  it("explicitly surfaces degraded FAILED AI status without hiding deterministic findings", () => {
    const result: ValidationResult = {
      assessmentId: "asm-002",
      assessedAt: "2026-12-10T15:05:00.000Z",
      status: "NO_BLOCKING_FINDINGS",
      findings: [
        {
          code: "MISSING_EVIDENCE",
          source: "DETERMINISTIC",
          severity: "INFO",
          category: "COMPLETENESS",
          field: "evidence",
          message: "No supporting evidence metadata was attached.",
          recommendation: "Attach photo or document metadata if available.",
          evidence: [],
          relatedIssueIds: [],
        },
      ],
      aiAnalysis: {
        status: "FAILED",
        reason: "AI output failed grounding validation.",
      },
    };

    render(
      <InspectionReport
        draft={{ ...BASE_DRAFT, evidence: [] }}
        result={result}
        projects={PROJECTS}
        locations={LOCATIONS}
        isStale={false}
        isSubmitting={false}
        canReinspect={true}
        onReinspect={vi.fn()}
        onEditDraft={vi.fn()}
      />,
    );

    expect(screen.getByText("Failed (degraded)")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /do not treat this as a clean ai pass/i,
    );
    expect(
      screen.getByText(/no supporting evidence metadata was attached/i),
    ).toBeInTheDocument();
  });

  it("renders SKIPPED AI status, stale banner actions, and Edit draft callback", async () => {
    const user = userEvent.setup();
    const onReinspect = vi.fn();
    const onEditDraft = vi.fn();

    const result: ValidationResult = {
      assessmentId: "asm-003",
      assessedAt: "2026-12-10T15:10:00.000Z",
      status: "INCOMPLETE",
      findings: [
        {
          code: "MISSING_TITLE",
          source: "DETERMINISTIC",
          severity: "ERROR",
          category: "COMPLETENESS",
          field: "title",
          message: "Issue title is required.",
          recommendation: "Add a concise title.",
          evidence: [],
          relatedIssueIds: [],
        },
      ],
      aiAnalysis: {
        status: "SKIPPED",
        reason: "AI analysis requires valid issue context: MISSING_TITLE.",
      },
    };

    render(
      <InspectionReport
        draft={{ evidence: [] }}
        result={result}
        projects={PROJECTS}
        locations={LOCATIONS}
        isStale={true}
        isSubmitting={false}
        canReinspect={true}
        onReinspect={onReinspect}
        onEditDraft={onEditDraft}
      />,
    );

    expect(screen.getByText("Skipped")).toBeInTheDocument();
    expect(
      screen.getByText(/draft changed since this inspection/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /re-inspect now/i }));
    expect(onReinspect).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /edit draft/i }));
    expect(onEditDraft).toHaveBeenCalledTimes(1);
  });
});
