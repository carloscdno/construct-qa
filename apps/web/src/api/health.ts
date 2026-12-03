export interface HealthResponse {
  status: string;
  service: string;
}

export async function getHealth(
  signal?: AbortSignal,
): Promise<HealthResponse> {
  const response = await fetch("/api/health", { signal });

  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`);
  }

  const data: unknown = await response.json();

  if (
    typeof data !== "object" ||
    data === null ||
    !("status" in data) ||
    data.status !== "ok" ||
    !("service" in data) ||
    data.service !== "constructqa-api"
  ) {
    throw new Error("Invalid health response");
  }

  return {
    status: data.status,
    service: data.service,
  };
}