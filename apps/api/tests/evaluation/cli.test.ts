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
      retry: {
        policy: {
          enabled: false,
          maxAttempts: 3,
          initialDelayMs: 2000,
          multiplier: 2,
          maxDelayMs: 10000,
          jitterRatio: 0.25,
        },
        unknownUsageReservation: 12288,
      },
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
      retry: {
        policy: {
          enabled: false,
          maxAttempts: 3,
          initialDelayMs: 2000,
          multiplier: 2,
          maxDelayMs: 10000,
          jitterRatio: 0.25,
        },
        unknownUsageReservation: 12288,
      },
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

describe("Retry CLI configuration", () => {
  it("should enable retries explicitly", () => {
    const options = parseEvaluationArgs(["--enable-retries"]);

    expect(options.retry.policy.enabled).toBe(true);

    expect(options.live).toBe(false);

    expect(options.retry.policy.maxAttempts).toBe(3);
  });

  it("should parse all explicit retry parameters", () => {
    const options = parseEvaluationArgs([
      "--enable-retries",
      "--max-attempts",
      "5",
      "--initial-delay-ms",
      "1500",
      "--backoff-multiplier",
      "1.5",
      "--max-delay-ms",
      "8000",
      "--jitter-ratio",
      "0.4",
      "--unknown-usage-reservation",
      "16000",
    ]);

    expect(options.retry).toEqual({
      policy: {
        enabled: true,
        maxAttempts: 5,
        initialDelayMs: 1500,
        multiplier: 1.5,
        maxDelayMs: 8000,
        jitterRatio: 0.4,
      },
      unknownUsageReservation: 16000,
    });
  });

  it("should accept retry parameters without enabling retries", () => {
    const options = parseEvaluationArgs([
      "--max-attempts",
      "4",
      "--jitter-ratio",
      "0.5",
    ]);

    expect(options.retry.policy).toMatchObject({
      enabled: false,
      maxAttempts: 4,
      jitterRatio: 0.5,
    });
  });

  it("should not automatically increase the provider call budget", () => {
    const options = parseEvaluationArgs([
      "--max-cases",
      "24",
      "--enable-retries",
      "--max-attempts",
      "5",
    ]);

    expect(options.limits.maxProviderCalls).toBe(24);
  });

  it("should support an expanded provider call budget with retries enabled", () => {
    const options = parseEvaluationArgs([
      "--enable-retries",
      "--max-provider-calls",
      "200",
    ]);

    expect(options.limits.maxProviderCalls).toBe(200);
  });

  it("should preserve the original provider call limit when retries are disabled", () => {
    expect(
      parseEvaluationArgs(["--max-provider-calls", "40"]).limits
        .maxProviderCalls,
    ).toBe(40);

    expect(() => parseEvaluationArgs(["--max-provider-calls", "41"])).toThrow(
      /max-provider-calls/,
    );
  });

  it("should reject provider call limits above 200", () => {
    expect(() =>
      parseEvaluationArgs(["--enable-retries", "--max-provider-calls", "201"]),
    ).toThrow(/max-provider-calls/);
  });

  it("should support equals syntax for retry parameters", () => {
    const options = parseEvaluationArgs([
      "--enable-retries",
      "--max-attempts=4",
      "--jitter-ratio=0.1",
    ]);

    expect(options.retry.policy).toMatchObject({
      enabled: true,
      maxAttempts: 4,
      jitterRatio: 0.1,
    });
  });

  it.each([
    ["--max-attempts", "1", "maxAttempts", 1],
    ["--max-attempts", "5", "maxAttempts", 5],
    ["--initial-delay-ms", "1", "initialDelayMs", 1],
    ["--backoff-multiplier", "1", "multiplier", 1],
    ["--backoff-multiplier", "5", "multiplier", 5],
    ["--max-delay-ms", "60000", "maxDelayMs", 60000],
    ["--jitter-ratio", "0", "jitterRatio", 0],
    ["--jitter-ratio", "1", "jitterRatio", 1],
  ] as const)(
    "should accept boundary %s=%s",
    (flag, value, property, expected) => {
      const options = parseEvaluationArgs([flag, value]);

      expect(options.retry.policy[property]).toBe(expected);
    },
  );

  it("should accept the maximum initial delay when the maximum backoff matches", () => {
    const options = parseEvaluationArgs([
      "--initial-delay-ms",
      "60000",
      "--max-delay-ms",
      "60000",
    ]);

    expect(options.retry.policy).toMatchObject({
      initialDelayMs: 60000,
      maxDelayMs: 60000,
    });
  });

  it.each(["1", "1000000"])(
    "should accept reservation boundary %s",
    (value) => {
      const options = parseEvaluationArgs([
        "--unknown-usage-reservation",
        value,
      ]);

      expect(options.retry.unknownUsageReservation).toBe(Number(value));
    },
  );

  it.each([
    ["--max-attempts", "0"],
    ["--max-attempts", "6"],
    ["--max-attempts", "1.5"],
    ["--initial-delay-ms", "0"],
    ["--initial-delay-ms", "60001"],
    ["--initial-delay-ms", "1.5"],
    ["--max-delay-ms", "0"],
    ["--max-delay-ms", "60001"],
    ["--max-delay-ms", "1.5"],
    ["--backoff-multiplier", "0.9"],
    ["--backoff-multiplier", "5.1"],
    ["--jitter-ratio", "-0.1"],
    ["--jitter-ratio", "1.1"],
    ["--unknown-usage-reservation", "0"],
    ["--unknown-usage-reservation", "1000001"],
    ["--unknown-usage-reservation", "1.5"],
  ])("should reject invalid retry parameter %s=%s", (flag, value) => {
    expect(() => parseEvaluationArgs([`${flag}=${value}`])).toThrow();
  });

  it.each(["NaN", "Infinity", "1e0", "0x1", "", " ", "1.2.3", "9".repeat(400)])(
    "should reject malformed decimal input %s",
    (value) => {
      expect(() =>
        parseEvaluationArgs([`--backoff-multiplier=${value}`]),
      ).toThrow(/backoff-multiplier/);
    },
  );

  it("should reject a maximum delay below the initial delay", () => {
    expect(() =>
      parseEvaluationArgs([
        "--initial-delay-ms",
        "5000",
        "--max-delay-ms",
        "4000",
      ]),
    ).toThrow(/maxDelayMs/);
  });

  it("should validate retry parameters even when retries are disabled", () => {
    expect(() => parseEvaluationArgs(["--max-attempts", "0"])).toThrow(
      /max-attempts/,
    );
  });

  it("should reject duplicate retry activation flags", () => {
    expect(() =>
      parseEvaluationArgs(["--enable-retries", "--enable-retries"]),
    ).toThrow(/duplicate/i);
  });

  it("should reject duplicate retry parameters", () => {
    expect(() =>
      parseEvaluationArgs(["--max-attempts", "3", "--max-attempts", "4"]),
    ).toThrow(/duplicate/i);
  });

  it("should reject missing retry parameter values", () => {
    expect(() => parseEvaluationArgs(["--initial-delay-ms"])).toThrow();
  });

  it("should reject a value supplied to the boolean retry flag", () => {
    expect(() => parseEvaluationArgs(["--enable-retries=false"])).toThrow();
  });

  it("should allow a dry-run configuration with insufficient reservation capacity", () => {
    const options = parseEvaluationArgs([
      "--enable-retries",
      "--max-total-tokens",
      "1000",
      "--unknown-usage-reservation",
      "12288",
    ]);

    expect(options.live).toBe(false);

    expect(options.limits.maxTotalTokens).toBe(1000);

    expect(options.retry.unknownUsageReservation).toBe(12288);
  });

  it("should not treat retry activation as live authorization", () => {
    const options = parseEvaluationArgs(["--enable-retries"]);

    expect(() => validateExecutionPermission(options)).toThrow(/--live/);
  });

  it("should authorize explicitly requested live development retries", () => {
    const options = parseEvaluationArgs(["--enable-retries", "--live"]);

    expect(() => validateExecutionPermission(options)).not.toThrow();
  });

  it("should preserve holdout protection when retries are enabled", () => {
    const options = parseEvaluationArgs([
      "--split",
      "holdout",
      "--enable-retries",
      "--live",
    ]);

    expect(() => validateExecutionPermission(options)).toThrow(
      /--allow-holdout/,
    );
  });

  it("should authorize holdout retries only with explicit permissions", () => {
    const options = parseEvaluationArgs([
      "--split",
      "holdout",
      "--enable-retries",
      "--live",
      "--allow-holdout",
    ]);

    expect(() => validateExecutionPermission(options)).not.toThrow();
  });

  it("should document every retry argument", () => {
    const flags = [
      "--enable-retries",
      "--max-attempts",
      "--initial-delay-ms",
      "--backoff-multiplier",
      "--max-delay-ms",
      "--jitter-ratio",
      "--unknown-usage-reservation",
    ];

    for (const flag of flags) {
      expect(EVALUATION_HELP).toContain(flag);
    }
  });

  it("should document retry safety restrictions", () => {
    expect(EVALUATION_HELP).toContain("HTTP 503 SERVICE_UNAVAILABLE");

    expect(EVALUATION_HELP).toContain(
      "Retries are disabled unless --enable-retries",
    );

    expect(EVALUATION_HELP).toContain("Token reservations are estimates");

    expect(EVALUATION_HELP).toContain("Without --live");
  });
});
