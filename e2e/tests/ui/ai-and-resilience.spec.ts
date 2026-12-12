import { expect, test } from "../../fixtures/test-fixtures";
import {
  MOCK_AI_COMPLETED_RESULT,
  MOCK_AI_FAILED_RESULT,
  MOCK_AI_SKIPPED_RESULT,
} from "../../test-data/drafts";

/**
 * Browser route-mocked UI scenarios.
 *
 * These tests intentionally intercept `/api/*` via `page.route` to verify
 * AI status presentation (COMPLETED, FAILED, SKIPPED), in-flight cancellation,
 * and network outage recovery deterministically without invoking live Gemini.
 */
test.describe("Route-mocked UI: AI presentation, cancellation & outage resilience", () => {
  test("renders AI COMPLETED details, selected location reference, advisory badge, and hides raw finding codes", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    await page.route("**/api/assessments?enableAI=true", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_AI_COMPLETED_RESULT),
      });
    });

    await inspectorPage.selectProject("PRJ-001");
    await inspectorPage.locationSelect.selectOption("LOC-002");
    await inspectorPage.disciplineSelect.selectOption("PLUMBING");
    await inspectorPage.titleInput.fill("Water leakage below bathroom sink");
    await inspectorPage.descriptionInput.fill(
      "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 302.",
    );
    await inspectorPage.enableAICheckbox.check();
    await inspectorPage.submitInspection();

    await expect(
      page.getByRole("heading", { name: "Needs review" }),
    ).toBeVisible();
    await expect(page.getByText("Completed", { exact: true })).toBeVisible();
    await expect(page.getByText("gemini-3.5-flash-lite")).toBeVisible();
    await expect(
      page.getByText("cold water pipe connection", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Selected: LOC-002 — Building A · Level 03 · Unit 302", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("AI advisory", { exact: true })).toBeVisible();
    await expect(page.getByText("ISS-002", { exact: true })).toBeVisible();

    await expect(page.getByText("POTENTIAL_DUPLICATE")).toHaveCount(0);
    await expect(
      page.locator('[data-finding-code="POTENTIAL_DUPLICATE"]'),
    ).toBeVisible();
  });

  test("renders AI FAILED degraded warning explicitly while preserving deterministic findings", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    await page.route("**/api/assessments?enableAI=true", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_AI_FAILED_RESULT),
      });
    });

    await inspectorPage.titleInput.fill("Pipe leak in Unit 301");
    await inspectorPage.enableAICheckbox.check();
    await inspectorPage.submitInspection();

    await expect(page.getByText("Failed (degraded)")).toBeVisible();
    await expect(
      page.getByText(/do not treat this as a clean ai pass/i),
    ).toBeVisible();
    await expect(
      page.getByText(/no supporting evidence metadata was attached/i),
    ).toBeVisible();
  });

  test("renders AI SKIPPED clearly for incomplete drafts", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    await page.route("**/api/assessments?enableAI=true", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_AI_SKIPPED_RESULT),
      });
    });

    await inspectorPage.titleInput.fill("Incomplete draft with AI on");
    await inspectorPage.enableAICheckbox.check();
    await inspectorPage.submitInspection();

    await expect(page.getByText("Skipped", { exact: true })).toBeVisible();
    await expect(
      page.getByText(/deterministic findings remain valid below/i),
    ).toBeVisible();
  });

  test("cancels an in-flight inspection without losing draft input", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    await page.route("**/api/assessments*", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      await route.abort();
    });

    await inspectorPage.titleInput.fill("Slow assessment request");
    await inspectorPage.submitInspection();

    await expect(
      page.getByText(/running deterministic validation/i),
    ).toBeVisible();

    await page.getByRole("button", { name: /cancel inspection/i }).click();
    await expect(page.getByText(/inspection cancelled/i)).toBeVisible();
    await expect(inspectorPage.titleInput).toHaveValue(
      "Slow assessment request",
    );
  });

  test("preserves draft during API outage and recovers when backend returns", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    let offline = true;

    await page.route("**/api/assessments*", async (route) => {
      if (offline) {
        await route.abort("failed");
        return;
      }

      await route.continue();
    });

    await page.route("**/api/health", async (route) => {
      if (offline) {
        await route.abort("failed");
        return;
      }

      await route.continue();
    });

    await page.route("**/api/context", async (route) => {
      if (offline) {
        await route.abort("failed");
        return;
      }

      await route.continue();
    });

    await inspectorPage.titleInput.fill("Draft preserved during outage");
    await inspectorPage.submitInspection();

    await expect(page.getByText("API unreachable")).toBeVisible();
    await expect(page.getByText("API unavailable")).toBeVisible();
    await expect(inspectorPage.titleInput).toHaveValue(
      "Draft preserved during outage",
    );

    // Restore backend and retry from the error panel.
    offline = false;
    await page.getByRole("button", { name: /retry inspection/i }).click();

    await expect(
      page.getByRole("heading", { name: "Incomplete" }),
    ).toBeVisible();
    await expect(page.getByText("API connected")).toBeVisible();
  });
});
