import { ProjectContextSchema } from "@constructqa/shared";
import type { ProjectContext } from "@constructqa/shared";

export async function getProjectContext(
  signal?: AbortSignal,
): Promise<ProjectContext> {
  const response = await fetch("/api/context", { signal });

  if (!response.ok) {
    throw new Error(`Context request failed: ${response.status}`);
  }

  const data: unknown = await response.json();
  const parsed = ProjectContextSchema.safeParse(data);

  if (!parsed.success) {
    throw new Error("Invalid project context response");
  }

  return parsed.data;
}
