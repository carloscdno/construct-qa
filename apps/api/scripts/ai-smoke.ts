import { IssueDraftSchema } from "@constructqa/shared";
import { loadDataset } from "../src/data/dataset.js";
import { buildAIContext } from "../src/ai/context.js";
import { loadGeminiConfig } from "../src/ai/config.js";
import { GeminiProvider } from "../src/ai/providers/gemini.js";
import { AIProviderError } from "../src/ai/errors.js";
import { ISSUE_ANALYSIS_PROMPT_VERSION } from "../src/ai/prompts/issue-analysis.js";
import { validateAIOutput } from "../src/ai/validation/output-validator.js";

async function main(): Promise<void> {
  const config = loadGeminiConfig();
  const provider = new GeminiProvider(config);

  const dataset = loadDataset();

  const draft = IssueDraftSchema.parse({
    projectId: "PRJ-001",
    title: "Water leakage below bathroom sink",
    description:
      "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301.",
    discipline: "PLUMBING",
    locationId: "LOC-001",
  });

  const contextResult = buildAIContext({
    draft,
    dataset,
  });

  if (contextResult.status !== "READY") {
    throw new Error(contextResult.reason);
  }

  const startedAt = performance.now();

  const result = await provider.analyze({
    context: contextResult.context,
  });

  const durationMs = Math.round(performance.now() - startedAt);

  const validation = validateAIOutput(result.output, contextResult.context);

  console.log(
    JSON.stringify(
      {
        provider: "gemini",
        model: result.model,
        promptVersion: ISSUE_ANALYSIS_PROMPT_VERSION,
        durationMs,
        usage: result.usage,
        validation,
      },
      null,
      2,
    ),
  );
  if (validation.status === "INVALID") {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  if (error instanceof AIProviderError) {
    console.error(`${error.code}: ${error.message}`);
  } else {
    console.error(
      "AI smoke test failed. Review local configuration and response validation.",
    );
  }

  process.exitCode = 1;
});
