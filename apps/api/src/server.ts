import { buildApp } from "./app.js";
import { createAIProvider } from "./ai/provider-factory.js";

async function start(): Promise<void> {
  try {
    const aiProvider = createAIProvider();

    const app = buildApp({
      logger: true,
      aiProvider,
    });

    await app.listen({
      port: 3000,
      host: "127.0.0.1",
    });

    app.log.info(
      {
        aiProviderConfigured: aiProvider !== undefined,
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
