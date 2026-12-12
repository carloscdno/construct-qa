import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../../fixtures/test-fixtures";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const RESPONSIVE_VIEWPORTS = [
  { name: "mobile-320", width: 320, height: 800 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

test.describe("Accessibility (axe-core WCAG 2.2 AA) & responsive layout", () => {
  test("has zero automated axe-core WCAG 2.2 AA violations on initial load and populated report", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    const initialScan = await new AxeBuilder({ page })
      .withTags(WCAG_TAGS)
      .analyze();
    expect(initialScan.violations).toEqual([]);

    // Submit a draft and scan the populated inspection report as well.
    await inspectorPage.selectProject("PRJ-001");
    await inspectorPage.titleInput.fill("Damaged lobby floor tiles");
    await inspectorPage.submitInspection();
    await expect(
      page.getByRole("heading", { name: "Incomplete" }),
    ).toBeVisible();

    const reportScan = await new AxeBuilder({ page })
      .withTags(WCAG_TAGS)
      .analyze();
    expect(reportScan.violations).toEqual([]);
  });

  test("supports keyboard skip-link navigation to main content", async ({
    inspectorPage,
    page,
  }) => {
    await inspectorPage.goto();
    await inspectorPage.waitForReady();

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: /skip to main content/i });
    await expect(skipLink).toBeFocused();
  });

  for (const viewport of RESPONSIVE_VIEWPORTS) {
    test(`has zero horizontal overflow at ${viewport.name} (${viewport.width}px) with populated report`, async ({
      inspectorPage,
      page,
    }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });

      await inspectorPage.goto();
      await inspectorPage.waitForReady();

      await inspectorPage.selectProject("PRJ-001");
      await inspectorPage.locationSelect.selectOption("LOC-001");
      await inspectorPage.titleInput.fill(
        "UninterruptedLongIdentifierTest-1234567890-Unit301-ColdWaterPipeLeakage",
      );
      await inspectorPage.submitInspection();
      await expect(
        page.getByRole("heading", { name: "Incomplete" }),
      ).toBeVisible();

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
    });
  }
});
