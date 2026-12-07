import { mkdir, writeFile, rename, rm, mkdtemp, lstat } from "node:fs/promises";

import { join, resolve } from "node:path";

import { renderMarkdownReport } from "./report.js";

import type { EvaluationReport } from "./report-types.js";

export interface WrittenReport {
  directory: string;
  jsonPath: string;
  markdownPath: string;
}

export async function writeReport(
  report: EvaluationReport,
  outputDirectory: string,
): Promise<WrittenReport> {
  const runId = report.run.runId;

  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(runId)) {
    throw new Error("Invalid report run identifier.");
  }

  const root = resolve(outputDirectory);
  const directory = join(root, runId);

  await mkdir(root, { recursive: true });

  try {
    await lstat(directory);
    throw new Error("Report directory already exists.");
  } catch (error: unknown) {
    if (
      !(error instanceof Error) ||
      !("code" in error) ||
      error.code !== "ENOENT"
    ) {
      throw error;
    }
  }

  const temporaryDirectory = await mkdtemp(join(root, ".evaluation-"));

  try {
    await writeFile(
      join(temporaryDirectory, "report.json"),
      JSON.stringify(report, null, 2) + "\n",
      {
        encoding: "utf-8",
        flag: "wx",
      },
    );

    await writeFile(
      join(temporaryDirectory, "report.md"),
      renderMarkdownReport(report),
      {
        encoding: "utf-8",
        flag: "wx",
      },
    );

    await rename(temporaryDirectory, directory);
  } catch (error: unknown) {
    await rm(temporaryDirectory, {
      recursive: true,
      force: true,
    });

    throw error;
  }

  return {
    directory,
    jsonPath: join(directory, "report.json"),
    markdownPath: join(directory, "report.md"),
  };
}
