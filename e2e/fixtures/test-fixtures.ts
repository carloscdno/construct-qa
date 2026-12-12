import { test as base, expect } from "@playwright/test";
import { IssueInspectorPage } from "../pages/IssueInspectorPage";

interface ConstructQAFixtures {
  inspectorPage: IssueInspectorPage;
}

export const test = base.extend<ConstructQAFixtures>({
  inspectorPage: async ({ page }, use) => {
    const inspectorPage = new IssueInspectorPage(page);
    await use(inspectorPage);
  },
});

export { expect };
