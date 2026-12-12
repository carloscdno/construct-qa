import { expect, type Locator, type Page } from "@playwright/test";

export class IssueInspectorPage {
  readonly page: Page;
  readonly apiStatus: Locator;
  readonly projectSelect: Locator;
  readonly locationSelect: Locator;
  readonly disciplineSelect: Locator;
  readonly locationDetailsInput: Locator;
  readonly titleInput: Locator;
  readonly descriptionInput: Locator;
  readonly documentNumberInput: Locator;
  readonly documentRevisionInput: Locator;
  readonly evidenceTypeSelect: Locator;
  readonly evidenceFileNameInput: Locator;
  readonly evidenceDescriptionInput: Locator;
  readonly addEvidenceButton: Locator;
  readonly enableAICheckbox: Locator;
  readonly inspectButton: Locator;
  readonly resetButton: Locator;
  readonly refreshHeaderButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.apiStatus = page.getByRole("status").first();
    this.projectSelect = page.getByLabel("Project", { exact: true });
    this.locationSelect = page.getByLabel("Location", { exact: true });
    this.disciplineSelect = page.getByLabel("Discipline", { exact: true });
    this.locationDetailsInput = page.getByLabel(/Location details/i);
    this.titleInput = page.getByLabel("Title", { exact: true });
    this.descriptionInput = page.getByLabel("Description", { exact: true });
    this.documentNumberInput = page.getByLabel("Document number", {
      exact: true,
    });
    this.documentRevisionInput = page.getByLabel("Revision", { exact: true });
    this.evidenceTypeSelect = page.getByLabel("Type", { exact: true });
    this.evidenceFileNameInput = page.getByLabel(/File name/i);
    this.evidenceDescriptionInput = page.getByLabel("Description (optional)", {
      exact: true,
    });
    this.addEvidenceButton = page.getByRole("button", {
      name: /Add evidence item/i,
    });
    this.enableAICheckbox = page.getByLabel(/Include AI-assisted analysis/i);
    this.inspectButton = page.getByRole("button", {
      name: /^(Inspect issue|Re-inspect issue)$/,
    });
    this.resetButton = page.getByRole("button", { name: "Reset draft" });
    this.refreshHeaderButton = page.getByRole("button", {
      name: /Refresh API connection status/i,
    });
  }

  async goto(): Promise<void> {
    await this.page.goto("/");
  }

  async waitForReady(): Promise<void> {
    await expect(this.page.getByText("API connected")).toBeVisible();
    await expect(this.projectSelect).toBeEnabled();
  }

  async selectProject(projectId: string): Promise<void> {
    await this.projectSelect.selectOption(projectId);
  }

  async addEvidenceItem(
    fileName: string,
    options?: {
      type?: "PHOTO" | "VIDEO" | "DOCUMENT" | "OTHER";
      description?: string;
    },
  ): Promise<void> {
    if (options?.type) {
      await this.evidenceTypeSelect.selectOption(options.type);
    }

    await this.evidenceFileNameInput.fill(fileName);

    if (options?.description) {
      await this.evidenceDescriptionInput.fill(options.description);
    }

    await this.addEvidenceButton.click();
  }

  async submitInspection(): Promise<void> {
    await this.inspectButton.click();
  }

  async resetDraft(): Promise<void> {
    await this.resetButton.click();
  }
}
