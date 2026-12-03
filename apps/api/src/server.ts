
import { buildApp } from "./app.js";

const app = buildApp();

try {
  await app.listen({
    port: 3000,
    host: "127.0.0.1",
  });

  console.log("ConstructQA API running on http://localhost:3000");
} catch (error) {
  console.error("Failed to start ConstructQA API:", error);
  process.exit(1);
}
