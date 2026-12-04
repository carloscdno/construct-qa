import { describe, expect, it } from "vitest";
import { loadDataset } from "../src/data/dataset.js";

const dataset = loadDataset();

describe("Synthetic project dataset", () => {
  it("should load the expected dataset", () => {
    expect(dataset.projects).toHaveLength(2);
    expect(dataset.locations).toHaveLength(9);
    expect(dataset.documents).toHaveLength(8);
    expect(dataset.issues).toHaveLength(9);
  });

  it.each(["projects", "locations", "documents", "issues"] as const)(
    "should contain unique identifiers in %s",
    (collection) => {
      const ids = dataset[collection].map((record) => record.id);

      expect(new Set(ids).size).toBe(ids.length);
    },
  );

  it("should associate every location with an existing project", () => {
    const projectIds = new Set(dataset.projects.map((project) => project.id));

    for (const location of dataset.locations) {
      expect(projectIds.has(location.projectId)).toBe(true);
    }
  });

  it("should associate every document with an existing project", () => {
    const projectIds = new Set(dataset.projects.map((project) => project.id));

    for (const document of dataset.documents) {
      expect(projectIds.has(document.projectId)).toBe(true);
    }
  });

  it("should associate every issue with an existing project", () => {
    const projectIds = new Set(dataset.projects.map((project) => project.id));

    for (const issue of dataset.issues) {
      expect(projectIds.has(issue.projectId)).toBe(true);
    }
  });

  it("should associate every issue with a location in the same project", () => {
    for (const issue of dataset.issues) {
      const location = dataset.locations.find(
        (item) => item.id === issue.locationId,
      );

      expect(location).toBeDefined();
      expect(location?.projectId).toBe(issue.projectId);
    }
  });

  it("should contain unique document numbers within each project", () => {
    for (const project of dataset.projects) {
      const documentNumbers = dataset.documents
        .filter((document) => document.projectId === project.id)
        .map((document) => document.documentNumber);

      expect(new Set(documentNumbers).size).toBe(documentNumbers.length);
    }
  });

  it("should resolve historical document references within the same project", () => {
    for (const issue of dataset.issues) {
      if (!issue.documentReference) {
        continue;
      }

      const document = dataset.documents.find(
        (item) =>
          item.projectId === issue.projectId &&
          item.documentNumber === issue.documentReference?.documentNumber,
      );

      expect(document).toBeDefined();
    }
  });

  it("should include all supported issue statuses", () => {
    const statuses = new Set(dataset.issues.map((issue) => issue.status));

    expect(statuses).toEqual(
      new Set(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
    );
  });

  it("should include matching document numbers across different projects", () => {
    const documents = dataset.documents.filter(
      (document) => document.documentNumber === "PL-103",
    );

    expect(documents).toHaveLength(2);

    expect(new Set(documents.map((item) => item.projectId)).size).toBe(2);

    expect(new Set(documents.map((item) => item.currentRevision)).size).toBe(2);
  });

  it("should include similar issues in different locations and projects", () => {
    const issues = dataset.issues.filter(
      (issue) => issue.title === "Water leakage below bathroom sink",
    );

    expect(issues).toHaveLength(3);

    expect(new Set(issues.map((issue) => issue.projectId)).size).toBe(2);

    expect(new Set(issues.map((issue) => issue.locationId)).size).toBe(3);
  });
});
