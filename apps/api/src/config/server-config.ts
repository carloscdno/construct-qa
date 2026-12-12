export interface RateLimiterConfig {
  maxRequests: number;
  windowMs: number;
  maxEntries: number;
}

export interface AISafeguardsConfig {
  requireDemoCode: boolean;
  demoAccessCode?: string;
  ipRateLimitMax: number;
  ipRateLimitWindowMs: number;
  globalCallLimit: number;
  globalWindowMs: number;
  globalTokenLimit: number;
  unknownUsageReservation: number;
  maxConcurrentCalls: number;
  maxIpEntries: number;
}

export interface ServerConfig {
  host: string;
  port: number;
  trustProxy: boolean | number;
  staticWebDir?: string;
  apiRateLimit: RateLimiterConfig;
  aiSafeguards: AISafeguardsConfig;
}

export const DEFAULT_API_RATE_LIMIT: RateLimiterConfig = {
  maxRequests: 60,
  windowMs: 60_000,
  maxEntries: 10_000,
};

export const DEFAULT_AI_SAFEGUARDS: AISafeguardsConfig = {
  requireDemoCode: false,
  ipRateLimitMax: 5,
  ipRateLimitWindowMs: 900_000,
  globalCallLimit: 20,
  globalWindowMs: 86_400_000,
  globalTokenLimit: 200_000,
  unknownUsageReservation: 15_000,
  maxConcurrentCalls: 5,
  maxIpEntries: 10_000,
};

function readPositiveInteger(
  value: string | undefined,
  defaultValue: number,
  variableName: string,
  minimum: number,
  maximum: number,
): number {
  const trimmed = value?.trim();

  if (trimmed === undefined || trimmed === "") {
    return defaultValue;
  }

  const parsed = Number(trimmed);

  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(
      `${variableName} must be an integer between ${minimum} and ${maximum}.`,
    );
  }

  return parsed;
}

function readBoolean(
  value: string | undefined,
  defaultValue: boolean,
  variableName: string,
): boolean {
  const trimmed = value?.trim().toLowerCase();

  if (trimmed === undefined || trimmed === "") {
    return defaultValue;
  }

  if (trimmed === "true") {
    return true;
  }

  if (trimmed === "false") {
    return false;
  }

  throw new Error(`${variableName} must be "true" or "false".`);
}

function readTrustProxy(value: string | undefined): boolean | number {
  const trimmed = value?.trim().toLowerCase();

  if (trimmed === undefined || trimmed === "" || trimmed === "false") {
    return false;
  }

  if (trimmed === "true") {
    return true;
  }

  const hops = Number(trimmed);

  if (Number.isInteger(hops) && hops >= 1 && hops <= 10) {
    return hops;
  }

  throw new Error(
    'TRUST_PROXY must be "false", "true", or an integer between 1 and 10.',
  );
}

export function loadServerConfig(
  env: NodeJS.ProcessEnv = process.env,
): ServerConfig {
  const host = (env.HOST ?? "127.0.0.1").trim();

  if (!host) {
    throw new Error("HOST must not be empty.");
  }

  const port = readPositiveInteger(env.PORT, 3000, "PORT", 1, 65_535);
  const trustProxy = readTrustProxy(env.TRUST_PROXY);
  const staticWebDir = env.STATIC_WEB_DIR?.trim() || undefined;
  const maxEntries = readPositiveInteger(
    env.RATE_LIMIT_MAX_ENTRIES,
    DEFAULT_API_RATE_LIMIT.maxEntries,
    "RATE_LIMIT_MAX_ENTRIES",
    10,
    100_000,
  );

  const demoAccessCode = env.AI_DEMO_ACCESS_CODE?.trim() || undefined;

  return {
    host,
    port,
    trustProxy,
    ...(staticWebDir ? { staticWebDir } : {}),
    apiRateLimit: {
      maxRequests: readPositiveInteger(
        env.API_RATE_LIMIT_MAX,
        DEFAULT_API_RATE_LIMIT.maxRequests,
        "API_RATE_LIMIT_MAX",
        1,
        100_000,
      ),
      windowMs: readPositiveInteger(
        env.API_RATE_LIMIT_WINDOW_MS,
        DEFAULT_API_RATE_LIMIT.windowMs,
        "API_RATE_LIMIT_WINDOW_MS",
        1_000,
        86_400_000,
      ),
      maxEntries,
    },
    aiSafeguards: {
      requireDemoCode: readBoolean(
        env.AI_REQUIRE_DEMO_CODE,
        DEFAULT_AI_SAFEGUARDS.requireDemoCode,
        "AI_REQUIRE_DEMO_CODE",
      ),
      ...(demoAccessCode ? { demoAccessCode } : {}),
      ipRateLimitMax: readPositiveInteger(
        env.AI_IP_RATE_LIMIT_MAX,
        DEFAULT_AI_SAFEGUARDS.ipRateLimitMax,
        "AI_IP_RATE_LIMIT_MAX",
        1,
        10_000,
      ),
      ipRateLimitWindowMs: readPositiveInteger(
        env.AI_IP_RATE_LIMIT_WINDOW_MS,
        DEFAULT_AI_SAFEGUARDS.ipRateLimitWindowMs,
        "AI_IP_RATE_LIMIT_WINDOW_MS",
        1_000,
        86_400_000,
      ),
      globalCallLimit: readPositiveInteger(
        env.AI_GLOBAL_CALL_LIMIT,
        DEFAULT_AI_SAFEGUARDS.globalCallLimit,
        "AI_GLOBAL_CALL_LIMIT",
        1,
        100_000,
      ),
      globalWindowMs: readPositiveInteger(
        env.AI_GLOBAL_WINDOW_MS,
        DEFAULT_AI_SAFEGUARDS.globalWindowMs,
        "AI_GLOBAL_WINDOW_MS",
        1_000,
        604_800_000,
      ),
      globalTokenLimit: readPositiveInteger(
        env.AI_GLOBAL_TOKEN_LIMIT,
        DEFAULT_AI_SAFEGUARDS.globalTokenLimit,
        "AI_GLOBAL_TOKEN_LIMIT",
        1_000,
        100_000_000,
      ),
      unknownUsageReservation: readPositiveInteger(
        env.AI_UNKNOWN_USAGE_RESERVATION,
        DEFAULT_AI_SAFEGUARDS.unknownUsageReservation,
        "AI_UNKNOWN_USAGE_RESERVATION",
        1,
        1_000_000,
      ),
      maxConcurrentCalls: readPositiveInteger(
        env.AI_MAX_CONCURRENT_CALLS,
        DEFAULT_AI_SAFEGUARDS.maxConcurrentCalls,
        "AI_MAX_CONCURRENT_CALLS",
        1,
        100,
      ),
      maxIpEntries: maxEntries,
    },
  };
}
