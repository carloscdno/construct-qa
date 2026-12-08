import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as fs from "node:fs/promises";

import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import { aggregateMetrics } from "../../src/evaluation/metrics.js";

import { generateReport, calculateHash } from "../../src/evaluation/report.js";

import { writeReport } from "../../src/evaluation/report-writer.js";

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();

  return {
    ...actual,
    writeFile: vi.fn(actual.writeFile),
    rename: vi.fn(actual.rename),
  };
});

function createReport(runId = "RUN-001") {
  return generateReport(
    {
      runId,
      startedAt: "2026-12-07T12:00:00Z",
      finishedAt: "2026-12-07T12:00:01Z",
      durationMs: 1000,
      datasetVersion: "1.0.0",
      datasetSplit: "DEVELOPMENT",
      configuredModel: "test-model",
      actualModels: [],
      maxCandidates: 10,
      limits: {
        maxCases: 24,
        maxProviderCalls: 24,
        maxTotalTokens: 100000,
      },
      stopReason: "CANCELLED",
      plannedCases: 24,
      executedCases: 0,
      remainingCases: 24,
      providerCalls: 0,
      measuredProviderCalls: 0,
      totalTokens: 0,
      scenarios: [],
      metrics: aggregateMetrics([]),
    },
    {
      provider: "gemini",
      configuredModel: "test-model",
      promptVersion: "1.0.0",
      promptHash: calculateHash("prompt"),
      evaluationDatasetHash: calculateHash([]),
      projectDatasetHash: calculateHash({}),
      nodeVersion: process.version,
      configuration: {
        timeoutMs: 30000,
        maxOutputTokens: 8192,
        temperature: 0.2,
      },
    },
  );
}

describe("writeReport", () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "constructqa-evaluation-"));
  });

  afterEach(async () => {
    vi.mocked(fs.writeFile).mockReset();
    vi.mocked(fs.rename).mockReset();
    await rm(directory, {
      recursive: true,
      force: true,
    });
  });

  it("should persist a valid JSON report", async () => {
    const report = createReport();

    const paths = await writeReport(report, directory);

    const contents = JSON.parse(await readFile(paths.jsonPath, "utf-8"));

    expect(contents).toEqual(report);
  });

  it("should persist a Markdown report", async () => {
    const paths = await writeReport(createReport(), directory);

    const contents = await readFile(paths.markdownPath, "utf-8");

    expect(contents).toContain("# ConstructQA — AI Evaluation Report");
  });

  it("should create a directory for each run", async () => {
    await writeReport(createReport("RUN-001"), directory);

    await writeReport(createReport("RUN-002"), directory);

    expect((await readdir(directory)).sort()).toEqual(["RUN-001", "RUN-002"]);
  });

  it("should not overwrite an existing report", async () => {
    const report = createReport();

    await writeReport(report, directory);

    await expect(writeReport(report, directory)).rejects.toThrow(
      /already exists/,
    );
  });

  it("should reject path traversal identifiers", async () => {
    await expect(
      writeReport(createReport("../outside"), directory),
    ).rejects.toThrow(/identifier/);
  });

  it("should reject an invalid output directory", async () => {
    const file = join(directory, "not-a-directory");

    await writeFile(file, "test");

    await expect(writeReport(createReport(), file)).rejects.toThrow();
  });

  it("should not leave temporary directories after success", async () => {
    await writeReport(createReport(), directory);

    expect(await readdir(directory)).toEqual(["RUN-001"]);
  });

  it("should persist partial evaluation results", async () => {
    const paths = await writeReport(createReport(), directory);

    const contents = JSON.parse(await readFile(paths.jsonPath, "utf-8"));

    expect(contents.run.stopReason).toBe("CANCELLED");
    expect(contents.run.remainingCases).toBe(24);
  });
  it("should clean up temporary files when JSON writing fails", async () => {
    const error = new Error("Simulated JSON write failure");

    vi.mocked(fs.writeFile).mockRejectedValueOnce(error);

    await expect(writeReport(createReport(), directory)).rejects.toBe(error);

    expect(await readdir(directory)).toEqual([]);
  });
  it("should clean up partial reports when Markdown writing fails", async () => {
    const error = new Error("Simulated Markdown write failure");

    const actual =
      await vi.importActual<typeof import("node:fs/promises")>(
        "node:fs/promises",
      );

    vi.mocked(fs.writeFile)
      .mockImplementationOnce(actual.writeFile)
      .mockRejectedValueOnce(error);

    await expect(writeReport(createReport(), directory)).rejects.toBe(error);

    expect(await readdir(directory)).toEqual([]);
  });
  it("should clean up temporary reports when final rename fails", async () => {
    const error = new Error("Simulated rename failure");

    vi.mocked(fs.rename).mockRejectedValueOnce(error);

    await expect(writeReport(createReport(), directory)).rejects.toBe(error);

    expect(await readdir(directory)).toEqual([]);
  });
});
