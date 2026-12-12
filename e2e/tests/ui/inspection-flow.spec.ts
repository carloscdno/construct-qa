import { expect, test } from "../../fixtures/test-fixtures";

test.describe("Real-stack UI E2E: deterministic inspection lifecycle (AI_PROVIDER=none)", () => {
  test("blocks empty draft, inspects incomplete draft, confirms evidence, re-inspects cleanly, and detects stale edits", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    // Blank submission is blocked locally before reaching the API.
    await inspectorPage.submitInspection();
    await expect(
      page.getByText(/no issue information has been entered/i),
    ).toBeVisible();

    // Select PRJ-001 and verify Location dropdown filters strictly to PRJ-001.
    await inspectorPage.selectProject("PRJ-001");
    await expect(inspectorPage.locationSelect).toBeEnabled();
    await expect(
      inspectorPage.locationSelect.locator('option[value="LOC-001"]'),
    ).toHaveCount(1);
    await expect(
      inspectorPage.locationSelect.locator('option[value="LOC-007"]'),
    ).toHaveCount(0);

    // Submit an incomplete draft (missing location, discipline, description).
    await inspectorPage.titleInput.fill("Water leakage below bathroom sink");
    await inspectorPage.submitInspection();

    await expect(
      page.getByRole("heading", { name: "Incomplete" }),
    ).toBeVisible();
    await expect(
      page.locator('[data-finding-code="MISSING_DESCRIPTION"]'),
    ).toBeVisible();
    await expect(
      page.locator('[data-finding-code="MISSING_DISCIPLINE"]'),
    ).toBeVisible();
    await expect(
      page.locator('[data-finding-code="MISSING_LOCATION"]'),
    ).toBeVisible();

    // Editing triggers the stale banner; reverting clears it.
    await inspectorPage.titleInput.fill(
      "Water leakage below bathroom sink updated",
    );
    await expect(
      page.getByText(/draft changed since this inspection/i),
    ).toBeVisible();

    await inspectorPage.titleInput.fill("Water leakage below bathroom sink");
    await expect(
      page.getByText(/draft changed since this inspection/i),
    ).toBeHidden();

    // Complete remaining fields, confirm evidence metadata, and re-inspect.
    await inspectorPage.locationSelect.selectOption("LOC-001");
    await inspectorPage.disciplineSelect.selectOption("PLUMBING");
    await inspectorPage.descriptionInput.fill(
      "Water is dripping from the cold water pipe connection below the bathroom sink in Unit 301.",
    );
    await inspectorPage.documentNumberInput.fill("PL-103");
    await inspectorPage.documentRevisionInput.fill("C");

    // Typing evidence without confirming blocks submission.
    await inspectorPage.evidenceFileNameInput.fill("unit-301-sink-leak.jpg");
    await inspectorPage.submitInspection();
    await expect(
      page.getByText(/you entered evidence details that have not been added/i),
    ).toBeVisible();

    // Confirm evidence metadata item and verify counter + success notice.
    await inspectorPage.addEvidenceButton.click();
    await expect(page.getByText("1 / 20 ITEMS")).toBeVisible();
    await expect(
      page.getByText(/evidence metadata added: "unit-301-sink-leak\.jpg"/i),
    ).toBeVisible();

    await inspectorPage.submitInspection();
    await expect(
      page.getByRole("heading", { name: "No blocking findings" }),
    ).toBeVisible();
    await expect(
      page.getByText(/no findings were reported for this draft/i),
    ).toBeVisible();
    await expect(page.getByText(/human review required:/i)).toBeVisible();
  });

  test("preserves draft across tab reload via sessionStorage and clears it on Reset draft", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    await inspectorPage.selectProject("PRJ-002");
    await inspectorPage.titleInput.fill("Rooftop HVAC unit vibration");
    await inspectorPage.addEvidenceItem("hvac-unit-video.mp4", {
      type: "VIDEO",
      description: "10-second vibration clip",
    });

    await page.reload();
    await inspectorPage.waitForReady();

    await expect(inspectorPage.projectSelect).toHaveValue("PRJ-002");
    await expect(inspectorPage.titleInput).toHaveValue(
      "Rooftop HVAC unit vibration",
    );
    await expect(page.getByText("1 / 20 ITEMS")).toBeVisible();
    await expect(page.getByText("hvac-unit-video.mp4")).toBeVisible();

    await inspectorPage.resetDraft();
    await expect(inspectorPage.projectSelect).toHaveValue("");
    await expect(inspectorPage.titleInput).toHaveValue("");
    await expect(page.getByText("0 / 20 ITEMS")).toBeVisible();
  });
});
