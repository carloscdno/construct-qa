import { describe, expect, it } from "vitest";
import { IssueDraftSchema } from "@constructqa/shared";
import type { IssueDraft, ProjectDataset } from "@constructqa/shared";
import { loadDataset } from "../../src/data/dataset.js";
import { buildAIContext } from "../../src/ai/context.js";

const dataset = loadDataset();

const validDraft = IssueDraftSchema.parse({
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the pipe connection.",
  discipline: "PLUMBING",
  locationId: "LOC-001",
  documentReference: {
    documentNumber: "PL-103",
    revision: "C",
  },
  evidence: [
    {
      type: "PHOTO",
      fileName: "water-leak.jpg",
    },
  ],
});

function createContext(
  overrides: Partial<IssueDraft> = {},
  customDataset: ProjectDataset = dataset,
) {
  return {
    draft: IssueDraftSchema.parse({
      ...validDraft,
      ...overrides,
    }),
    dataset: customDataset,
  };
}

function build(
  overrides: Partial<IssueDraft> = {},
  customDataset: ProjectDataset = dataset,
  maxCandidates = 10,
) {
  return buildAIContext(createContext(overrides, customDataset), maxCandidates);
}

function getReadyContext(result: ReturnType<typeof buildAIContext>) {
  if (result.status !== "READY") {
    throw new Error(`Expected READY but received SKIPPED: ${result.reason}`);
  }

  return result.context;
}

describe("buildAIContext", () => {
  describe("eligibility", () => {
    it("should build context for a valid draft", () => {
      expect(build().status).toBe("READY");
    });

    it.each([
      "projectId",
      "title",
      "description",
      "discipline",
      "locationId",
    ] as const)("should skip when %s is missing", (field) => {
      const result = build({
        [field]: undefined,
      });

      expect(result.status).toBe("SKIPPED");

      if (result.status === "SKIPPED") {
        expect(result.reason.trim()).not.toBe("");
      }
    });

    it.each(["projectId", "title", "description", "locationId"] as const)(
      "should skip when %s is blank",
      (field) => {
        expect(
          build({
            [field]: "   ",
          }).status,
        ).toBe("SKIPPED");
      },
    );

    it("should skip an unknown project", () => {
      expect(
        build({
          projectId: "PRJ-999",
        }).status,
      ).toBe("SKIPPED");
    });

    it("should skip an unknown location", () => {
      expect(
        build({
          locationId: "LOC-999",
        }).status,
      ).toBe("SKIPPED");
    });

    it("should skip a location from another project", () => {
      expect(
        build({
          locationId: "LOC-007",
        }).status,
      ).toBe("SKIPPED");
    });

    it("should allow a draft with a document revision mismatch", () => {
      expect(
        build({
          documentReference: {
            documentNumber: "PL-103",
            revision: "A",
          },
        }).status,
      ).toBe("READY");
    });

    it("should allow a draft without evidence", () => {
      expect(
        build({
          evidence: [],
        }).status,
      ).toBe("READY");
    });

    it("should allow a draft without a document reference", () => {
      expect(
        build({
          documentReference: undefined,
        }).status,
      ).toBe("READY");
    });

    it("should allow a project without historical issues", () => {
      const customDataset = {
        ...dataset,
        issues: [],
      };

      const context = getReadyContext(build({}, customDataset));

      expect(context.historicalIssues).toEqual([]);
    });

    it("should provide an explicit reason when analysis is skipped", () => {
      const result = build({
        projectId: "PRJ-999",
      });

      expect(result).toEqual({
        status: "SKIPPED",
        reason: expect.stringContaining("UNKNOWN_PROJECT"),
      });
    });
  });

  describe("project isolation", () => {
    it("should include only issues from the selected project", () => {
      const context = getReadyContext(build());

      expect(context.historicalIssues.map((issue) => issue.id).sort()).toEqual([
        "ISS-001",
        "ISS-002",
        "ISS-003",
        "ISS-004",
        "ISS-005",
        "ISS-006",
      ]);
    });

    it("should isolate candidates for the second project", () => {
      const context = getReadyContext(
        build({
          projectId: "PRJ-002",
          locationId: "LOC-007",
        }),
      );

      expect(context.historicalIssues.map((issue) => issue.id).sort()).toEqual([
        "ISS-007",
        "ISS-008",
        "ISS-009",
      ]);
    });

    it("should exclude identical titles from other projects", () => {
      const context = getReadyContext(build());

      expect(
        context.historicalIssues.some((issue) => issue.id === "ISS-007"),
      ).toBe(false);
    });

    it("should retain same-project issues from different locations", () => {
      const context = getReadyContext(build());

      expect(
        context.historicalIssues.some((issue) => issue.id === "ISS-002"),
      ).toBe(true);
    });

    it("should retain historical issues regardless of status", () => {
      const context = getReadyContext(build());

      const statuses = new Set(
        context.historicalIssues.map((issue) => issue.status),
      );

      expect(statuses).toEqual(
        new Set(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
      );
    });
  });

  describe("candidate ranking", () => {
    it("should prioritize matching location and discipline", () => {
      const context = getReadyContext(build());

      expect(context.historicalIssues[0]?.id).toBe("ISS-001");
    });

    it("should prioritize matching discipline over unrelated candidates", () => {
      const context = getReadyContext(build());

      expect(context.historicalIssues[1]?.id).toBe("ISS-002");
    });

    it("should prioritize location over discipline alone", () => {
      const context = getReadyContext(
        build({
          locationId: "LOC-003",
        }),
      );

      expect(context.historicalIssues[0]?.id).toBe("ISS-003");
    });

    it("should prioritize recent issues when scores are equal", () => {
      const context = getReadyContext(
        build({
          discipline: "STRUCTURAL",
        }),
      );

      expect(context.historicalIssues.map((issue) => issue.id)).toEqual([
        "ISS-001",
        "ISS-006",
        "ISS-005",
        "ISS-004",
        "ISS-003",
        "ISS-002",
      ]);
    });

    it("should use issue identifiers to break timestamp ties", () => {
      const customDataset = structuredClone(dataset);

      customDataset.issues = customDataset.issues
        .map((issue) => ({
          ...issue,
          createdAt: "2026-11-20T09:00:00Z",
        }))
        .reverse();

      const context = getReadyContext(
        build(
          {
            discipline: "STRUCTURAL",
          },
          customDataset,
        ),
      );

      expect(context.historicalIssues.map((issue) => issue.id)).toEqual([
        "ISS-001",
        "ISS-002",
        "ISS-003",
        "ISS-004",
        "ISS-005",
        "ISS-006",
      ]);
    });

    it("should rank candidates independently of dataset order", () => {
      const customDataset = structuredClone(dataset);

      customDataset.issues.reverse();

      expect(getReadyContext(build({}, customDataset))).toEqual(
        getReadyContext(build()),
      );
    });
  });

  describe("candidate limits", () => {
    it("should return no more than the requested number of candidates", () => {
      const context = getReadyContext(build({}, dataset, 2));

      expect(context.historicalIssues).toHaveLength(2);
    });

    it("should apply the limit after ranking", () => {
      const context = getReadyContext(build({}, dataset, 2));

      expect(context.historicalIssues.map((issue) => issue.id)).toEqual([
        "ISS-001",
        "ISS-002",
      ]);
    });

    it("should apply the limit after project filtering", () => {
      const context = getReadyContext(
        build(
          {
            projectId: "PRJ-002",
            locationId: "LOC-007",
          },
          dataset,
          1,
        ),
      );

      expect(context.historicalIssues.map((issue) => issue.id)).toEqual([
        "ISS-007",
      ]);
    });

    it("should return all available candidates when below the limit", () => {
      const context = getReadyContext(build({}, dataset, 10));

      expect(context.historicalIssues).toHaveLength(6);
    });

    it("should allow zero historical candidates", () => {
      const context = getReadyContext(build({}, dataset, 0));

      expect(context.historicalIssues).toEqual([]);
    });

    it("should use ten candidates as the default limit", () => {
      const originalIssue = dataset.issues[0]!;

      const customDataset: ProjectDataset = {
        ...dataset,
        issues: Array.from({ length: 15 }, (_, index) => ({
          ...originalIssue,
          id: `SYNTHETIC-${index}`,
        })),
      };

      const context = getReadyContext(
        buildAIContext(createContext({}, customDataset)),
      );

      expect(context.historicalIssues).toHaveLength(10);
    });

    it.each([-1, 1.5, NaN, Infinity, 21])(
      "should reject invalid candidate limit %s",
      (maxCandidates) => {
        expect(() => build({}, dataset, maxCandidates)).toThrow(RangeError);
      },
    );
  });

  describe("context contract", () => {
    it("should preserve the required draft information", () => {
      const context = getReadyContext(build());

      expect(context).toMatchObject({
        projectId: validDraft.projectId,
        title: validDraft.title,
        description: validDraft.description,
        discipline: validDraft.discipline,
        locationId: validDraft.locationId,
      });
    });

    it("should resolve structured location metadata for the selected locationId", () => {
      const context = getReadyContext(build({ locationId: "LOC-002" }));

      expect(context.location).toEqual({
        id: "LOC-002",
        building: "Building A",
        level: "Level 03",
        zone: "Unit 302",
      });
    });

    it("should resolve referenced document metadata when the document exists in the selected project", () => {
      const context = getReadyContext(build());

      expect(context.referencedDocument).toEqual({
        documentNumber: "PL-103",
        title: "Level 03 Plumbing Layout",
        discipline: "PLUMBING",
        currentRevision: "C",
      });
    });

    it("should omit referencedDocument when documentReference is absent or unknown in the selected project", () => {
      expect(
        getReadyContext(build({ documentReference: undefined })),
      ).not.toHaveProperty("referencedDocument");

      expect(
        getReadyContext(
          build({
            documentReference: {
              documentNumber: "UNKNOWN-999",
              revision: "A",
            },
          }),
        ),
      ).not.toHaveProperty("referencedDocument");

      // Document AR-201 belongs to PRJ-002 and must not resolve under PRJ-001.
      expect(
        getReadyContext(
          build({
            documentReference: {
              documentNumber: "AR-201",
              revision: "C",
            },
          }),
        ),
      ).not.toHaveProperty("referencedDocument");
    });

    it("should preserve optional location details", () => {
      const context = getReadyContext(
        build({
          locationDetails: "Below the bathroom sink",
        }),
      );

      expect(context.locationDetails).toBe("Below the bathroom sink");
    });

    it("should omit location details when absent", () => {
      const context = getReadyContext(build());

      expect(context).not.toHaveProperty("locationDetails");
    });

    it("should expose only authorized historical issue fields", () => {
      const context = getReadyContext(build());

      expect(context.historicalIssues[0]).toEqual({
        id: "ISS-001",
        title: dataset.issues[0]?.title,
        description: dataset.issues[0]?.description,
        discipline: "PLUMBING",
        locationId: "LOC-001",
        status: "OPEN",
      });
    });

    it("should not expose unrelated dataset or draft fields", () => {
      const context = getReadyContext(build());

      expect(context).not.toHaveProperty("dataset");
      expect(context).not.toHaveProperty("projects");
      expect(context).not.toHaveProperty("documents");
      expect(context).not.toHaveProperty("evidence");
      expect(context).not.toHaveProperty("documentReference");
    });
  });

  describe("function behavior", () => {
    it("should not modify the validation context", () => {
      const context = structuredClone(createContext());

      const original = structuredClone(context);

      buildAIContext(context);

      expect(context).toEqual(original);
    });

    it("should produce identical results for identical inputs", () => {
      expect(build()).toEqual(build());
    });

    it("should not expose mutable references to historical records", () => {
      const customDataset = structuredClone(dataset);

      const context = getReadyContext(build({}, customDataset));

      const candidate = context.historicalIssues[0];

      expect(candidate).toBeDefined();

      if (candidate) {
        candidate.title = "Modified title";
      }

      expect(customDataset.issues[0]?.title).toBe(
        "Water leakage below bathroom sink",
      );
    });

    it("should not expose mutable references to resolved location or document records", () => {
      const customDataset = structuredClone(dataset);

      const context = getReadyContext(build({}, customDataset));

      if (context.location) {
        context.location.building = "Mutated Building";
      }

      if (context.referencedDocument) {
        context.referencedDocument.title = "Mutated Document";
      }

      expect(customDataset.locations[0]?.building).toBe("Building A");
      expect(customDataset.documents[0]?.title).toBe(
        "Level 03 Plumbing Layout",
      );
    });
  });
});
