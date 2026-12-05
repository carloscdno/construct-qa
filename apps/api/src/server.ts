import { buildApp } from "./app.js";

async function start(): Promise<void> {
  try {
    const app = buildApp({
      logger: true,
    });

    await app.listen({
      port: 3000,
      host: "127.0.0.1",
    });
  } catch (error) {
    console.error("Failed to start ConstructQA API.", error);
    process.exit(1);
  }
}

void start();
