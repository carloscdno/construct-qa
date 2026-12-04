import { z } from "zod";

export const IdentifierSchema = z.string().trim().min(1).max(100);

export const DisciplineSchema = z.enum([
  "ARCHITECTURAL",
  "STRUCTURAL",
  "MECHANICAL",
  "ELECTRICAL",
  "PLUMBING",
  "FIRE_PROTECTION",
  "CIVIL",
  "OTHER",
]);

export type Discipline = z.infer<typeof DisciplineSchema>;
