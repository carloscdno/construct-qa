import { buildApp } from "./app.js";
import { createAIProvider } from "./ai/provider-factory.js";
import { loadServerConfig } from "./config/server-config.js";
import { AISafeguardController } from "./security/ai-safeguards.js";
import { InMemoryRateLimiter } from "./security/rate-limiter.js";

async function start(): Promise<void> {
  try {
    const serverConfig = loadServerConfig();
    const aiProvider = createAIProvider();
    const apiRateLimiter = new InMemoryRateLimiter(serverConfig.apiRateLimit);
    const aiSafeguards = new AISafeguardController(serverConfig.aiSafeguards);

    const app = buildApp({
      logger: true,
      aiProvider,
      trustProxy: serverConfig.trustProxy,
      staticWebDir: serverConfig.staticWebDir,
      apiRateLimiter,
      aiSafeguards,
    });

    await app.listen({
      port: serverConfig.port,
      host: serverConfig.host,
    });

    app.log.info(
      {
        host: serverConfig.host,
        port: serverConfig.port,
        trustProxy: serverConfig.trustProxy,
        staticWebConfigured: serverConfig.staticWebDir !== undefined,
        aiProviderConfigured: aiProvider !== undefined,
        aiDemoCodeRequired:
          serverConfig.aiSafeguards.requireDemoCode ||
          serverConfig.aiSafeguards.demoAccessCode !== undefined,
      },
      "ConstructQA API initialized.",
    );
  } catch {
    console.error(
      "Failed to start ConstructQA API. Review application configuration and server availability.",
    );

    process.exit(1);
  }
}

void start();
