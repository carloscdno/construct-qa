import { describe, expect, it } from "vitest";
import { AssessmentQuerySchema } from "../src/schemas/assessment-query.js";

describe("AssessmentQuerySchema", () => {
  describe("valid query parameters", () => {
    it("should disable AI by default", () => {
      expect(AssessmentQuerySchema.parse({})).toEqual({
        enableAI: false,
      });
    });

    it("should enable AI for the literal true", () => {
      expect(
        AssessmentQuerySchema.parse({
          enableAI: "true",
        }),
      ).toEqual({
        enableAI: true,
      });
    });

    it("should disable AI for the literal false", () => {
      expect(
        AssessmentQuerySchema.parse({
          enableAI: "false",
        }),
      ).toEqual({
        enableAI: false,
      });
    });
  });

  describe("invalid query parameters", () => {
    it.each([
      "",
      "TRUE",
      "False",
      "yes",
      "no",
      "1",
      "0",
      " true ",
      "undefined",
      "null",
    ])("should reject unsupported value: %j", (value) => {
      expect(
        AssessmentQuerySchema.safeParse({
          enableAI: value,
        }).success,
      ).toBe(false);
    });

    it.each([
      true,
      false,
      1,
      0,
      null,
      {},
      ["true"],
      ["true", "false"],
      ["true", "true"],
    ])("should reject invalid parameter type: %j", (value) => {
      expect(
        AssessmentQuerySchema.safeParse({
          enableAI: value,
        }).success,
      ).toBe(false);
    });

    it("should reject unknown query parameters", () => {
      expect(
        AssessmentQuerySchema.safeParse({
          enableAI: "true",
          model: "custom-model",
        }).success,
      ).toBe(false);
    });

    it.each([null, [], "true", 123])(
      "should reject invalid query objects: %j",
      (query) => {
        expect(AssessmentQuerySchema.safeParse(query).success).toBe(false);
      },
    );
  });
});
