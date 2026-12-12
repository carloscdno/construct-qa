import { describe, expect, it } from "vitest";
import {
  DEFAULT_AI_SAFEGUARDS,
  DEFAULT_API_RATE_LIMIT,
  loadServerConfig,
} from "../../src/config/server-config.js";

describe("loadServerConfig", () => {
  it("loads fail-safe defaults when environment variables are omitted", () => {
    const config = loadServerConfig({});

    expect(config).toEqual({
      host: "127.0.0.1",
      port: 3000,
      trustProxy: false,
      apiRateLimit: DEFAULT_API_RATE_LIMIT,
      aiSafeguards: DEFAULT_AI_SAFEGUARDS,
    });
    expect(config.apiRateLimit.maxRequests).toBe(60);
    expect(config.apiRateLimit.windowMs).toBe(60_000);
    expect(config.aiSafeguards.ipRateLimitMax).toBe(5);
    expect(config.aiSafeguards.ipRateLimitWindowMs).toBe(900_000);
    expect(config.aiSafeguards.globalCallLimit).toBe(20);
    expect(config.aiSafeguards.globalWindowMs).toBe(86_400_000);
    expect(config.aiSafeguards.globalTokenLimit).toBe(200_000);
    expect(config.aiSafeguards.unknownUsageReservation).toBe(15_000);
    expect(config.aiSafeguards.maxConcurrentCalls).toBe(5);
    expect(config.staticWebDir).toBeUndefined();
    expect(config.aiSafeguards.demoAccessCode).toBeUndefined();
  });

  it("parses custom server, proxy, static dir, and safeguard limits", () => {
    const config = loadServerConfig({
      HOST: "0.0.0.0",
      PORT: "8080",
      TRUST_PROXY: "1",
      STATIC_WEB_DIR: "../web/dist",
      RATE_LIMIT_MAX_ENTRIES: "500",
      API_RATE_LIMIT_MAX: "30",
      API_RATE_LIMIT_WINDOW_MS: "120000",
      AI_REQUIRE_DEMO_CODE: "true",
      AI_DEMO_ACCESS_CODE: "synthetic-demo-passphrase",
      AI_IP_RATE_LIMIT_MAX: "3",
      AI_IP_RATE_LIMIT_WINDOW_MS: "600000",
      AI_GLOBAL_CALL_LIMIT: "15",
      AI_GLOBAL_WINDOW_MS: "43200000",
      AI_GLOBAL_TOKEN_LIMIT: "100000",
      AI_UNKNOWN_USAGE_RESERVATION: "12000",
      AI_MAX_CONCURRENT_CALLS: "2",
    });

    expect(config).toEqual({
      host: "0.0.0.0",
      port: 8080,
      trustProxy: 1,
      staticWebDir: "../web/dist",
      apiRateLimit: {
        maxRequests: 30,
        windowMs: 120_000,
        maxEntries: 500,
      },
      aiSafeguards: {
        requireDemoCode: true,
        demoAccessCode: "synthetic-demo-passphrase",
        ipRateLimitMax: 3,
        ipRateLimitWindowMs: 600_000,
        globalCallLimit: 15,
        globalWindowMs: 43_200_000,
        globalTokenLimit: 100_000,
        unknownUsageReservation: 12_000,
        maxConcurrentCalls: 2,
        maxIpEntries: 500,
      },
    });
  });

  it("accepts boolean TRUST_PROXY values explicitly", () => {
    expect(loadServerConfig({ TRUST_PROXY: "true" }).trustProxy).toBe(true);
    expect(loadServerConfig({ TRUST_PROXY: "false" }).trustProxy).toBe(false);
    expect(
      loadServerConfig({ AI_REQUIRE_DEMO_CODE: "false" }).aiSafeguards
        .requireDemoCode,
    ).toBe(false);
  });

  it("rejects invalid host, port, trust proxy, boolean, or integer bounds", () => {
    expect(() => loadServerConfig({ HOST: "   " })).toThrow("HOST");
    expect(() => loadServerConfig({ PORT: "0" })).toThrow("PORT");
    expect(() => loadServerConfig({ PORT: "70000" })).toThrow("PORT");
    expect(() => loadServerConfig({ TRUST_PROXY: "invalid" })).toThrow(
      "TRUST_PROXY",
    );
    expect(() => loadServerConfig({ TRUST_PROXY: "11" })).toThrow(
      "TRUST_PROXY",
    );
    expect(() => loadServerConfig({ AI_REQUIRE_DEMO_CODE: "yes" })).toThrow(
      "AI_REQUIRE_DEMO_CODE",
    );
    expect(() => loadServerConfig({ AI_GLOBAL_CALL_LIMIT: "0" })).toThrow(
      "AI_GLOBAL_CALL_LIMIT",
    );
    expect(() => loadServerConfig({ AI_MAX_CONCURRENT_CALLS: "101" })).toThrow(
      "AI_MAX_CONCURRENT_CALLS",
    );
  });
});
