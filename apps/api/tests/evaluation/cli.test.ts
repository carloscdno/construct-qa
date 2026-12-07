import { describe, expect, it } from "vitest";

import {
  parseEvaluationArgs,
  validateExecutionPermission,
  EVALUATION_HELP,
} from "../../src/evaluation/cli.js";

describe("parseEvaluationArgs", () => {
  it("should use conservative defaults", () => {
    expect(parseEvaluationArgs([])).toEqual({
      split: "development",
      limits: {
        maxCases: 3,
        maxProviderCalls: 3,
        maxTotalTokens: 30000,
      },
      maxCandidates: 10,
      outputDirectory: "artifacts/ai-evaluation",
      live: false,
      allowHoldout: false,
      help: false,
    });
  });

  it("should parse explicit options", () => {
    const options = parseEvaluationArgs([
      "--split",
      "holdout",
      "--max-cases",
      "16",
      "--max-provider-calls",
      "15",
      "--max-total-tokens",
      "100000",
      "--max-candidates",
      "5",
      "--output-dir",
      "reports",
      "--live",
      "--allow-holdout",
    ]);

    expect(options).toEqual({
      split: "holdout",
      limits: {
        maxCases: 16,
        maxProviderCalls: 15,
        maxTotalTokens: 100000,
      },
      maxCandidates: 5,
      outputDirectory: "reports",
      live: true,
      allowHoldout: true,
      help: false,
    });
  });

  it("should derive provider call limit from case limit", () => {
    const options = parseEvaluationArgs(["--max-cases", "24"]);

    expect(options.limits.maxProviderCalls).toBe(24);
  });

  it("should accept zero historical candidates", () => {
    const options = parseEvaluationArgs(["--max-candidates", "0"]);

    expect(options.maxCandidates).toBe(0);
  });

  it("should support equals syntax", () => {
    const options = parseEvaluationArgs(["--max-cases=10"]);

    expect(options.limits.maxCases).toBe(10);
  });

  it.each(["--help", "-h"])("should support help flag %s", (flag) => {
    expect(parseEvaluationArgs([flag]).help).toBe(true);
  });

  it("should reject unknown arguments", () => {
    expect(() => parseEvaluationArgs(["--unknown"])).toThrow();
  });

  it("should reject positional arguments", () => {
    expect(() => parseEvaluationArgs(["development"])).toThrow();
  });

  it("should reject duplicate arguments", () => {
    expect(() =>
      parseEvaluationArgs(["--max-cases", "3", "--max-cases", "24"]),
    ).toThrow(/duplicate/i);
  });

  it("should reject missing argument values", () => {
    expect(() => parseEvaluationArgs(["--max-cases"])).toThrow();
  });

  it("should reject unsupported splits", () => {
    expect(() => parseEvaluationArgs(["--split", "production"])).toThrow(
      /split/i,
    );
  });

  it.each(["0", "-1", "1.5", "NaN", "Infinity", "41", "1e2", ""])(
    "should reject invalid case count %s",
    (value) => {
      expect(() => parseEvaluationArgs([`--max-cases=${value}`])).toThrow();
    },
  );

  it.each(["0", "41"])(
    "should reject invalid provider call limit %s",
    (value) => {
      expect(() =>
        parseEvaluationArgs([`--max-provider-calls=${value}`]),
      ).toThrow();
    },
  );

  it.each(["0", "1000001"])("should reject invalid token limit %s", (value) => {
    expect(() =>
      parseEvaluationArgs([`--max-total-tokens=${value}`]),
    ).toThrow();
  });

  it.each(["-1", "21"])("should reject invalid candidate limit %s", (value) => {
    expect(() => parseEvaluationArgs([`--max-candidates=${value}`])).toThrow();
  });

  it("should reject an empty output directory", () => {
    expect(() => parseEvaluationArgs(["--output-dir", " "])).toThrow(
      /output-dir/,
    );
  });
});

describe("validateExecutionPermission", () => {
  it("should reject execution without live authorization", () => {
    expect(() => validateExecutionPermission(parseEvaluationArgs([]))).toThrow(
      /--live/,
    );
  });

  it("should authorize live development evaluation", () => {
    expect(() =>
      validateExecutionPermission(parseEvaluationArgs(["--live"])),
    ).not.toThrow();
  });

  it("should protect the holdout dataset", () => {
    expect(() =>
      validateExecutionPermission(
        parseEvaluationArgs(["--split", "holdout", "--live"]),
      ),
    ).toThrow(/--allow-holdout/);
  });

  it("should authorize explicitly requested holdout evaluation", () => {
    expect(() =>
      validateExecutionPermission(
        parseEvaluationArgs([
          "--split",
          "holdout",
          "--live",
          "--allow-holdout",
        ]),
      ),
    ).not.toThrow();
  });

  it("should provide CLI usage instructions", () => {
    expect(EVALUATION_HELP).toContain("npm run ai:evaluate");
  });
});
