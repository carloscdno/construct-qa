import { readFileSync } from "node:fs";
import { ProjectDatasetSchema } from "@constructqa/shared";
import type { ProjectDataset } from "@constructqa/shared";

export function loadDataset(): ProjectDataset {
  const datasetUrl = new URL("./projects.json", import.meta.url);

  const rawData = readFileSync(datasetUrl, "utf-8");

  const parsedData: unknown = JSON.parse(rawData);

  return ProjectDatasetSchema.parse(parsedData);
}
