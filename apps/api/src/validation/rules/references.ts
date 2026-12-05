import type { ValidationFinding } from "@constructqa/shared";
import type { ValidationRule } from "../types.js";
import { createDeterministicFinding } from "../findings.js";

export const validateReferences: ValidationRule = ({ draft, dataset }) => {
  const findings: ValidationFinding[] = [];

  const projectId = draft.projectId?.trim();
  const locationId = draft.locationId?.trim();

  const project = dataset.projects.find((item) => item.id === projectId);

  const location = dataset.locations.find((item) => item.id === locationId);

  if (projectId && !project) {
    findings.push(
      createDeterministicFinding({
        code: "UNKNOWN_PROJECT",
        severity: "ERROR",
        category: "REFERENCE",
        field: "projectId",
        message: "The selected project does not exist.",
        recommendation: "Select a project registered in the dataset.",
        evidence: [`Provided project identifier: ${projectId}`],
      }),
    );
  }

  if (locationId && !location) {
    findings.push(
      createDeterministicFinding({
        code: "UNKNOWN_LOCATION",
        severity: "ERROR",
        category: "REFERENCE",
        field: "locationId",
        message: "The selected location does not exist.",
        recommendation: "Select a location registered in the dataset.",
        evidence: [`Provided location identifier: ${locationId}`],
      }),
    );
  }

  if (project && location && location.projectId !== project.id) {
    findings.push(
      createDeterministicFinding({
        code: "LOCATION_PROJECT_MISMATCH",
        severity: "ERROR",
        category: "CONSISTENCY",
        field: "locationId",
        message: "The selected location belongs to a different project.",
        recommendation: "Select a location belonging to the selected project.",
        evidence: [
          `Selected project: ${project.id}`,
          `Selected location: ${location.id}`,
          `Location project: ${location.projectId}`,
        ],
      }),
    );
  }

  return findings;
};
