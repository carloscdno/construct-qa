import { describe, expect, it, vi } from "vitest";
import {
  IssueDraftSchema,
  ValidationResultSchema,
  type AIResponse,
  type IssueDraft,
} from "@constructqa/shared";
import { loadDataset } from "../../src/data/dataset.js";
import type {
  AIProvider,
  AIProviderRequest,
  AIProviderResult,
} from "../../src/ai/types.js";
import type { ValidationContext } from "../../src/validation/types.js";
import { assessIssue } from "../../src/validation/engine.js";
import { assessIssueHybrid } from "../../src/validation/hybrid-engine.js";

const dataset = loadDataset();

const validDraft = IssueDraftSchema.parse({
  projectId: "PRJ-001",
  title: "Water leakage below bathroom sink",
  description: "Water is dripping from the cold water pipe connection.",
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

const assessmentDependencies = {
  generateId: () => "assessment-test-001",
  now: () => new Date("2026-12-07T16:00:00.000Z"),
};

function createContext(overrides: Partial<IssueDraft> = {}): ValidationContext {
  return {
    draft: IssueDraftSchema.parse({
      ...validDraft,
      ...overrides,
    }),
    dataset,
  };
}

function createOutput(overrides: Partial<AIResponse> = {}): AIResponse {
  return {
    extractedDetails: {
      affectedComponent: "cold water pipe connection",
      observedCondition: "Water is dripping",
      reportedLocation: "below bathroom sink",
    },
    observations: [],
    ...overrides,
  };
}

function createWarningOutput(): AIResponse {
  return createOutput({
    observations: [
      {
        code: "AMBIGUOUS_DESCRIPTION",
        message: "The reported condition may require clarification.",
        recommendation: "Clarify the affected pipe connection.",
        evidence: ["Water is dripping"],
        relatedIssueIds: [],
      },
    ],
  });
}

function createProvider(output: unknown = createOutput()) {
  const analyze = vi.fn<
    (request: AIProviderRequest) => Promise<AIProviderResult>
  >(async () => ({
    model: "test-gemini-model",
    output,
  }));

  const provider = {
    analyze,
  } satisfies AIProvider;

  return provider;
}

describe("assessIssueHybrid", () => {
  describe("deterministic-only assessments", () => {
    it("should not request AI by default", async () => {
      const provider = createProvider();

      const result = await assessIssueHybrid(createContext(), { provider });

      expect(result.aiAnalysis.status).toBe("NOT_REQUESTED");

      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should not request AI when explicitly disabled", async () => {
      const provider = createProvider();

      const result = await assessIssueHybrid(createContext(), {
        enableAI: false,
        provider,
      });

      expect(result.aiAnalysis.status).toBe("NOT_REQUESTED");

      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should preserve the deterministic assessment when AI is disabled", async () => {
      const context = createContext();

      const expected = assessIssue(context, assessmentDependencies);

      const actual = await assessIssueHybrid(context, {
        assessmentDependencies,
      });

      expect(actual).toEqual(expected);
    });

    it("should preserve deterministic findings when AI is disabled", async () => {
      const context = createContext({
        title: "",
        evidence: [],
      });

      const expected = assessIssue(context, assessmentDependencies);

      const actual = await assessIssueHybrid(context, {
        assessmentDependencies,
      });

      expect(actual).toEqual(expected);
    });
  });

  describe("AI eligibility", () => {
    it.each([
      { projectId: undefined },
      { title: "" },
      { description: "" },
      { discipline: undefined },
      { locationId: undefined },
      { projectId: "PRJ-999" },
      { locationId: "LOC-999" },
      { locationId: "LOC-007" },
    ] satisfies Partial<IssueDraft>[])(
      "should skip AI for invalid issue context: %j",
      async (overrides) => {
        const provider = createProvider();

        const result = await assessIssueHybrid(createContext(overrides), {
          enableAI: true,
          provider,
        });

        expect(result.status).toBe("INCOMPLETE");

        expect(result.aiAnalysis).toMatchObject({
          status: "SKIPPED",
          reason: expect.any(String),
        });

        expect(provider.analyze).not.toHaveBeenCalled();

        expect(
          result.findings.every(
            (finding) => finding.source === "DETERMINISTIC",
          ),
        ).toBe(true);
      },
    );

    it("should skip AI when no provider is configured", async () => {
      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
      });

      expect(result.aiAnalysis).toEqual({
        status: "SKIPPED",
        reason: "AI provider is not configured.",
      });

      expect(result.status).toBe("NO_BLOCKING_FINDINGS");
    });

    it("should allow AI when deterministic warnings exist", async () => {
      const provider = createProvider();

      const result = await assessIssueHybrid(
        createContext({
          documentReference: {
            documentNumber: "PL-103",
            revision: "A",
          },
        }),
        {
          enableAI: true,
          provider,
        },
      );

      expect(result.aiAnalysis.status).toBe("COMPLETED");

      expect(provider.analyze).toHaveBeenCalledTimes(1);
      expect(result.status).toBe("NEEDS_REVIEW");
    });

    it("should allow AI when deterministic informational findings exist", async () => {
      const provider = createProvider();

      const result = await assessIssueHybrid(createContext({ evidence: [] }), {
        enableAI: true,
        provider,
      });

      expect(result.aiAnalysis.status).toBe("COMPLETED");

      expect(provider.analyze).toHaveBeenCalledTimes(1);

      expect(result.status).toBe("NO_BLOCKING_FINDINGS");
    });
  });

  describe("provider context", () => {
    it("should call the provider exactly once", async () => {
      const provider = createProvider();

      await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      expect(provider.analyze).toHaveBeenCalledTimes(1);
    });

    it("should pass the current issue context", async () => {
      const provider = createProvider();

      await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      expect(provider.analyze).toHaveBeenCalledWith(
        expect.objectContaining({
          context: expect.objectContaining({
            projectId: validDraft.projectId,
            title: validDraft.title,
            description: validDraft.description,
            discipline: validDraft.discipline,
            locationId: validDraft.locationId,
          }),
        }),
      );
    });

    it("should preserve historical project isolation", async () => {
      const provider = createProvider();

      await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      const request = provider.analyze.mock.calls[0]?.[0];

      expect(request).toBeDefined();

      const ids =
        request?.context.historicalIssues.map((issue) => issue.id) ?? [];

      const allowedIds = dataset.issues
        .filter((issue) => issue.projectId === validDraft.projectId)
        .map((issue) => issue.id);

      expect(ids.length).toBeGreaterThan(0);

      expect(ids.every((id) => allowedIds.includes(id))).toBe(true);
    });

    it("should respect the historical candidate limit", async () => {
      const provider = createProvider();

      await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
        maxCandidates: 1,
      });

      const request = provider.analyze.mock.calls[0]?.[0];

      expect(request?.context.historicalIssues).toHaveLength(1);
    });

    it("should support an empty historical candidate list", async () => {
      const provider = createProvider();

      await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
        maxCandidates: 0,
      });

      const request = provider.analyze.mock.calls[0]?.[0];

      expect(request?.context.historicalIssues).toEqual([]);
    });

    it("should forward the cancellation signal", async () => {
      const provider = createProvider();
      const controller = new AbortController();

      await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
        signal: controller.signal,
      });

      expect(provider.analyze).toHaveBeenCalledWith(
        expect.objectContaining({
          signal: controller.signal,
        }),
      );
    });
  });

  describe("successful AI analysis", () => {
    it("should complete AI analysis with no observations", async () => {
      const provider = createProvider();

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      expect(result.aiAnalysis.status).toBe("COMPLETED");

      expect(result.findings).toEqual([]);

      expect(result.status).toBe("NO_BLOCKING_FINDINGS");
    });

    it("should expose the model returned by the provider", async () => {
      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(),
      });

      expect(result.aiAnalysis.model).toBe("test-gemini-model");
    });

    it("should expose validated extracted details", async () => {
      const output = createOutput();

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(output),
      });

      expect(result.aiAnalysis.extractedDetails).toEqual(
        output.extractedDetails,
      );
    });

    it("should accept unknown extracted details", async () => {
      const extractedDetails = {
        affectedComponent: null,
        observedCondition: null,
        reportedLocation: null,
      };

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(createOutput({ extractedDetails })),
      });

      expect(result.aiAnalysis.status).toBe("COMPLETED");

      expect(result.aiAnalysis.extractedDetails).toEqual(extractedDetails);
    });

    it("should include validated AI findings", async () => {
      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(createWarningOutput()),
      });

      expect(result.findings).toEqual([
        expect.objectContaining({
          code: "AMBIGUOUS_DESCRIPTION",
          source: "AI",
          severity: "WARNING",
          category: "CLARITY",
        }),
      ]);
    });

    it("should recalculate status after adding AI warnings", async () => {
      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(createWarningOutput()),
      });

      expect(result.status).toBe("NEEDS_REVIEW");
    });

    it("should merge deterministic and AI findings", async () => {
      const result = await assessIssueHybrid(createContext({ evidence: [] }), {
        enableAI: true,
        provider: createProvider(createWarningOutput()),
      });

      expect(result.findings.map((finding) => finding.code)).toEqual([
        "MISSING_EVIDENCE",
        "AMBIGUOUS_DESCRIPTION",
      ]);
    });

    it("should preserve deterministic warnings after successful AI analysis", async () => {
      const result = await assessIssueHybrid(
        createContext({
          documentReference: {
            documentNumber: "PL-103",
            revision: "A",
          },
        }),
        {
          enableAI: true,
          provider: createProvider(),
        },
      );

      expect(result.findings).toEqual([
        expect.objectContaining({
          code: "DOCUMENT_REVISION_MISMATCH",
          source: "DETERMINISTIC",
          severity: "WARNING",
        }),
      ]);

      expect(result.status).toBe("NEEDS_REVIEW");
    });

    it("should accept grounded potential duplicate findings", async () => {
      const output = createOutput({
        observations: [
          {
            code: "POTENTIAL_DUPLICATE",
            message: "This issue may duplicate ISS-001.",
            recommendation: "Review the existing issue before proceeding.",
            evidence: ["Water is dripping", "Unit 301"],
            relatedIssueIds: ["ISS-001"],
          },
        ],
      });

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(output),
      });

      expect(result.aiAnalysis.status).toBe("COMPLETED");

      expect(result.findings).toContainEqual(
        expect.objectContaining({
          code: "POTENTIAL_DUPLICATE",
          relatedIssueIds: ["ISS-001"],
          source: "AI",
        }),
      );
    });

    it("should preserve assessment metadata", async () => {
      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(),
        assessmentDependencies,
      });

      expect(result.assessmentId).toBe("assessment-test-001");

      expect(result.assessedAt).toBe("2026-12-07T16:00:00.000Z");
    });
  });

  describe("provider failures", () => {
    it.each([
      "Network unavailable",
      "Request timeout",
      "Rate limit exceeded",
      "Authentication failed",
    ])(
      "should preserve deterministic results when provider fails: %s",
      async (message) => {
        const provider = createProvider();

        provider.analyze.mockRejectedValueOnce(new Error(message));

        const context = createContext({
          evidence: [],
        });

        const expected = assessIssue(context, assessmentDependencies);

        const result = await assessIssueHybrid(context, {
          enableAI: true,
          provider,
          assessmentDependencies,
        });

        expect(result).toEqual({
          ...expected,
          aiAnalysis: {
            status: "FAILED",
            reason: "AI provider request failed.",
          },
        });
      },
    );

    it("should not expose raw provider error messages", async () => {
      const provider = createProvider();

      provider.analyze.mockRejectedValueOnce(
        new Error("Sensitive internal provider details"),
      );

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      expect(result.aiAnalysis.status).toBe("FAILED");

      expect(JSON.stringify(result)).not.toContain(
        "Sensitive internal provider details",
      );
    });

    it("should preserve deterministic warnings when the provider fails", async () => {
      const provider = createProvider();

      provider.analyze.mockRejectedValueOnce(new Error("Provider unavailable"));

      const result = await assessIssueHybrid(
        createContext({
          documentReference: {
            documentNumber: "PL-103",
            revision: "A",
          },
        }),
        {
          enableAI: true,
          provider,
        },
      );

      expect(result.status).toBe("NEEDS_REVIEW");
      expect(result.aiAnalysis.status).toBe("FAILED");

      expect(result.findings).toContainEqual(
        expect.objectContaining({
          code: "DOCUMENT_REVISION_MISMATCH",
        }),
      );
    });

    it("should handle non-Error provider rejections", async () => {
      const provider = createProvider();

      provider.analyze.mockRejectedValueOnce("Unexpected provider rejection");

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      expect(result.aiAnalysis.status).toBe("FAILED");
    });
  });

  describe("invalid AI output", () => {
    it.each([null, undefined, {}, "Invalid output"])(
      "should reject malformed AI output: %j",
      async (output) => {
        const provider = createProvider();

        provider.analyze.mockResolvedValueOnce({
          model: "test-gemini-model",
          output,
        });

        const result = await assessIssueHybrid(createContext(), {
          enableAI: true,
          provider,
        });

        expect(result.aiAnalysis).toEqual({
          status: "FAILED",
          model: "test-gemini-model",
          reason: "AI response failed output validation.",
        });

        expect(result.findings).toEqual([]);
      },
    );

    it("should reject ungrounded extracted details", async () => {
      const output = createOutput();

      output.extractedDetails.affectedComponent = "Invented component";

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(output),
      });

      expect(result.aiAnalysis.status).toBe("FAILED");

      expect(result.aiAnalysis).not.toHaveProperty("extractedDetails");
    });

    it("should reject all AI findings when one observation is invalid", async () => {
      const output = createWarningOutput();

      output.observations.push({
        code: "AMBIGUOUS_DESCRIPTION",
        message: "Unsupported observation.",
        recommendation: "Review the issue.",
        evidence: ["Invented evidence"],
        relatedIssueIds: [],
      });

      const result = await assessIssueHybrid(createContext({ evidence: [] }), {
        enableAI: true,
        provider: createProvider(output),
      });

      expect(result.aiAnalysis.status).toBe("FAILED");

      expect(result.findings).toEqual([
        expect.objectContaining({
          code: "MISSING_EVIDENCE",
          source: "DETERMINISTIC",
        }),
      ]);

      expect(result.aiAnalysis).not.toHaveProperty("extractedDetails");
    });

    it("should reject historical references outside the supplied candidates", async () => {
      const output = createOutput({
        observations: [
          {
            code: "POTENTIAL_DUPLICATE",
            message: "Possible duplicate.",
            recommendation: "Review the issue.",
            evidence: ["Water is dripping"],
            relatedIssueIds: ["ISS-007"],
          },
        ],
      });

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(output),
      });

      expect(result.aiAnalysis.status).toBe("FAILED");
      expect(result.findings).toEqual([]);
    });
  });

  describe("cancellation", () => {
    it("should not call the provider when already cancelled", async () => {
      const provider = createProvider();
      const controller = new AbortController();

      controller.abort();

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
        signal: controller.signal,
      });

      expect(result.aiAnalysis).toEqual({
        status: "FAILED",
        reason: "AI analysis was cancelled.",
      });

      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should discard output when cancelled during provider execution", async () => {
      const provider = createProvider();
      const controller = new AbortController();

      provider.analyze.mockImplementationOnce(async () => {
        controller.abort();

        return {
          model: "test-gemini-model",
          output: createWarningOutput(),
        };
      });

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
        signal: controller.signal,
      });

      expect(result.aiAnalysis.status).toBe("FAILED");
      expect(result.findings).toEqual([]);
    });

    it("should handle provider rejection caused by cancellation", async () => {
      const provider = createProvider();
      const controller = new AbortController();

      provider.analyze.mockImplementationOnce(async () => {
        controller.abort();
        throw new Error("Request aborted");
      });

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
        signal: controller.signal,
      });

      expect(result.aiAnalysis).toEqual({
        status: "FAILED",
        reason: "AI analysis was cancelled.",
      });
    });
  });

  describe("application integrity", () => {
    it("should propagate deterministic engine failures", async () => {
      const provider = createProvider();

      await expect(
        assessIssueHybrid(createContext(), {
          enableAI: true,
          provider,
          assessmentDependencies: {
            ...assessmentDependencies,
            generateId: () => "",
          },
        }),
      ).rejects.toThrow();

      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should propagate invalid candidate configuration", async () => {
      const provider = createProvider();

      await expect(
        assessIssueHybrid(createContext(), {
          enableAI: true,
          provider,
          maxCandidates: -1,
        }),
      ).rejects.toThrow(RangeError);

      expect(provider.analyze).not.toHaveBeenCalled();
    });

    it("should produce a schema-valid completed result", async () => {
      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(createWarningOutput()),
      });

      expect(ValidationResultSchema.safeParse(result).success).toBe(true);
    });

    it("should produce a schema-valid failed result", async () => {
      const provider = createProvider();

      provider.analyze.mockRejectedValueOnce(new Error("Provider unavailable"));

      const result = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      expect(ValidationResultSchema.safeParse(result).success).toBe(true);
    });

    it("should not mutate the original validation context", async () => {
      const context = structuredClone(createContext());
      const original = structuredClone(context);

      await assessIssueHybrid(context, {
        enableAI: true,
        provider: createProvider(createWarningOutput()),
      });

      expect(context).toEqual(original);
    });

    it("should not retain AI findings between assessments", async () => {
      await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider: createProvider(createWarningOutput()),
      });

      const result = await assessIssueHybrid(createContext());

      expect(result.findings).toEqual([]);

      expect(result.aiAnalysis.status).toBe("NOT_REQUESTED");
    });

    it("should generate independent assessment identifiers", async () => {
      const provider = createProvider();

      const first = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      const second = await assessIssueHybrid(createContext(), {
        enableAI: true,
        provider,
      });

      expect(first.assessmentId).not.toBe(second.assessmentId);
    });
  });
});
