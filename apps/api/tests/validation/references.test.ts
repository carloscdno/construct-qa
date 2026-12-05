import { describe, expect, it } from "vitest";
import { IssueDraftSchema, ValidationFindingSchema } from "@constructqa/shared";
import type { FindingCode } from "@constructqa/shared";
import { loadDataset } from "../../src/data/dataset.js";
import { validateReferences } from "../../src/validation/rules/references.js";

const dataset = loadDataset();

function assess(projectId?: string, locationId?: string) {
  const draft = IssueDraftSchema.parse({
    projectId,
    locationId,
  });

  return validateReferences({
    draft,
    dataset,
  });
}

interface ReferenceScenario {
  name: string;
  projectId?: string;
  locationId?: string;
  expectedCodes: FindingCode[];
}

const scenarios: ReferenceScenario[] = [
  {
    name: "both references are missing",
    expectedCodes: [],
  },
  {
    name: "project is missing and location is unknown",
    locationId: "LOC-999",
    expectedCodes: ["UNKNOWN_LOCATION"],
  },
  {
    name: "project is missing and location exists",
    locationId: "LOC-001",
    expectedCodes: [],
  },
  {
    name: "project is unknown and location is missing",
    projectId: "PRJ-999",
    expectedCodes: ["UNKNOWN_PROJECT"],
  },
  {
    name: "both references are unknown",
    projectId: "PRJ-999",
    locationId: "LOC-999",
    expectedCodes: ["UNKNOWN_PROJECT", "UNKNOWN_LOCATION"],
  },
  {
    name: "project is unknown and location exists",
    projectId: "PRJ-999",
    locationId: "LOC-001",
    expectedCodes: ["UNKNOWN_PROJECT"],
  },
  {
    name: "project exists and location is missing",
    projectId: "PRJ-001",
    expectedCodes: [],
  },
  {
    name: "project exists and location is unknown",
    projectId: "PRJ-001",
    locationId: "LOC-999",
    expectedCodes: ["UNKNOWN_LOCATION"],
  },
  {
    name: "location belongs to the selected project",
    projectId: "PRJ-001",
    locationId: "LOC-001",
    expectedCodes: [],
  },
  {
    name: "location belongs to a different project",
    projectId: "PRJ-001",
    locationId: "LOC-007",
    expectedCodes: ["LOCATION_PROJECT_MISMATCH"],
  },
];

describe("validateReferences", () => {
  describe("decision table scenarios", () => {
    it.each(scenarios)(
      "should return expected findings when $name",
      ({ projectId, locationId, expectedCodes }) => {
        const findings = assess(projectId, locationId);

        const actualCodes = findings.map((finding) => finding.code);

        expect(actualCodes.sort()).toEqual([...expectedCodes].sort());
      },
    );
  });

  describe("finding contracts", () => {
    it("should produce the expected unknown project finding", () => {
      const findings = assess("PRJ-999", "LOC-001");

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "UNKNOWN_PROJECT",
        source: "DETERMINISTIC",
        severity: "ERROR",
        category: "REFERENCE",
        field: "projectId",
      });
    });

    it("should produce the expected unknown location finding", () => {
      const findings = assess("PRJ-001", "LOC-999");

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "UNKNOWN_LOCATION",
        source: "DETERMINISTIC",
        severity: "ERROR",
        category: "REFERENCE",
        field: "locationId",
      });
    });

    it("should produce the expected location mismatch finding", () => {
      const findings = assess("PRJ-001", "LOC-007");

      expect(findings).toHaveLength(1);

      expect(findings[0]).toMatchObject({
        code: "LOCATION_PROJECT_MISMATCH",
        source: "DETERMINISTIC",
        severity: "ERROR",
        category: "CONSISTENCY",
        field: "locationId",
      });
    });

    it("should provide contextual evidence for a location mismatch", () => {
      const findings = assess("PRJ-001", "LOC-007");

      expect(findings).toHaveLength(1);

      const evidence = findings[0]?.evidence.join(" ");

      expect(evidence).toContain("PRJ-001");
      expect(evidence).toContain("PRJ-002");
      expect(evidence).toContain("LOC-007");
    });

    it("should produce schema-valid findings", () => {
      const findings = [
        ...assess("PRJ-999", "LOC-999"),
        ...assess("PRJ-001", "LOC-007"),
      ];

      expect(findings).toHaveLength(3);

      for (const finding of findings) {
        expect(ValidationFindingSchema.safeParse(finding).success).toBe(true);
      }
    });
  });

  describe("normalization and comparison", () => {
    it("should ignore empty identifiers", () => {
      expect(assess("", "")).toEqual([]);
    });

    it("should ignore whitespace-only identifiers", () => {
      expect(assess("   ", "   ")).toEqual([]);
    });

    it("should accept identifiers normalized by Zod", () => {
      expect(assess(" PRJ-001 ", " LOC-001 ")).toEqual([]);
    });

    it("should compare project identifiers case-sensitively", () => {
      const findings = assess("prj-001", "LOC-001");

      expect(findings).toHaveLength(1);
      expect(findings[0]?.code).toBe("UNKNOWN_PROJECT");
    });

    it("should compare location identifiers case-sensitively", () => {
      const findings = assess("PRJ-001", "loc-001");

      expect(findings).toHaveLength(1);
      expect(findings[0]?.code).toBe("UNKNOWN_LOCATION");
    });

    it("should accept references from the second project", () => {
      expect(assess("PRJ-002", "LOC-007")).toEqual([]);
    });

    it("should detect a mismatch in the opposite direction", () => {
      const findings = assess("PRJ-002", "LOC-001");

      expect(findings).toHaveLength(1);

      expect(findings[0]?.code).toBe("LOCATION_PROJECT_MISMATCH");
    });
  });

  describe("function behavior", () => {
    it("should not modify the validation context", () => {
      const context = {
        draft: IssueDraftSchema.parse({
          projectId: "PRJ-001",
          locationId: "LOC-007",
        }),
        dataset: structuredClone(dataset),
      };

      const original = structuredClone(context);

      validateReferences(context);

      expect(context).toEqual(original);
    });

    it("should produce consistent results for the same input", () => {
      expect(assess("PRJ-001", "LOC-007")).toEqual(
        assess("PRJ-001", "LOC-007"),
      );
    });

    it("should use the supplied dataset rather than hardcoded identifiers", () => {
      const draft = IssueDraftSchema.parse({
        projectId: "PRJ-CUSTOM",
        locationId: "LOC-CUSTOM",
      });

      const customDataset = {
        projects: [
          {
            id: "PRJ-CUSTOM",
            name: "Custom project",
          },
        ],
        locations: [
          {
            id: "LOC-CUSTOM",
            projectId: "PRJ-CUSTOM",
            building: "Building C",
            level: "Level 01",
          },
        ],
        documents: [],
        issues: [],
      };

      expect(
        validateReferences({
          draft,
          dataset: customDataset,
        }),
      ).toEqual([]);

      expect(
        validateReferences({
          draft,
          dataset,
        })
          .map((finding) => finding.code)
          .sort(),
      ).toEqual(["UNKNOWN_LOCATION", "UNKNOWN_PROJECT"]);
    });
  });
});
