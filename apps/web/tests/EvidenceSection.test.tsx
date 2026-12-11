import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EvidenceSection } from "../src/features/issue-editor/EvidenceSection";
import {
  MAX_EVIDENCE_ITEMS,
  createInitialEvidenceComposer,
} from "../src/features/issue-editor/types";
import type { EvidenceDraftRow } from "../src/features/issue-editor/types";

describe("EvidenceSection", () => {
  it("renders empty state, counter, composer controls, and invokes confirm callback", async () => {
    const user = userEvent.setup();
    const onComposerChange = vi.fn();
    const onConfirmAdd = vi.fn();
    const onRemoveItem = vi.fn();

    render(
      <EvidenceSection
        items={[]}
        composer={createInitialEvidenceComposer()}
        composerErrors={{}}
        feedbackMessage={null}
        onComposerChange={onComposerChange}
        onConfirmAdd={onConfirmAdd}
        onRemoveItem={onRemoveItem}
      />,
    );

    expect(screen.getByText("0 / 20 ITEMS")).toBeInTheDocument();
    expect(
      screen.getByText(/no evidence metadata attached yet/i),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Type"), "DOCUMENT");
    expect(onComposerChange).toHaveBeenCalledWith("type", "DOCUMENT");

    await user.type(screen.getByLabelText(/file name/i), "a");
    expect(onComposerChange).toHaveBeenCalledWith("fileName", "a");

    await user.click(
      screen.getByRole("button", { name: /add evidence item/i }),
    );
    expect(onConfirmAdd).toHaveBeenCalledTimes(1);
  });

  it("displays attached items, confirmation feedback, validation alerts, and triggers removal", async () => {
    const user = userEvent.setup();
    const onRemoveItem = vi.fn();
    const items: EvidenceDraftRow[] = [
      {
        id: "ev-1",
        type: "PHOTO",
        fileName: "unit-301-pipe-leak.jpg",
        description: "Cold water pipe connection",
      },
    ];

    render(
      <EvidenceSection
        items={items}
        composer={createInitialEvidenceComposer()}
        composerErrors={{
          fileName: "Enter a file name before adding evidence metadata.",
        }}
        feedbackMessage='Evidence metadata added: "unit-301-pipe-leak.jpg" (1 of 20).'
        unconfirmedError="Unconfirmed evidence input."
        onComposerChange={vi.fn()}
        onConfirmAdd={vi.fn()}
        onRemoveItem={onRemoveItem}
      />,
    );

    expect(screen.getByText("1 / 20 ITEMS")).toBeInTheDocument();
    expect(screen.getByText("unit-301-pipe-leak.jpg")).toBeInTheDocument();
    expect(screen.getByText("Cold water pipe connection")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      'Evidence metadata added: "unit-301-pipe-leak.jpg" (1 of 20).',
    );
    expect(
      screen.getByText(/enter a file name before adding/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/unconfirmed evidence input/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Remove evidence item 1: unit-301-pipe-leak.jpg",
      }),
    );
    expect(onRemoveItem).toHaveBeenCalledWith("ev-1");
  });

  it("disables composer inputs and add button when the 20-item maximum is reached", () => {
    const items: EvidenceDraftRow[] = Array.from(
      { length: MAX_EVIDENCE_ITEMS },
      (_, index) => ({
        id: `ev-${index + 1}`,
        type: "PHOTO",
        fileName: `photo-${index + 1}.jpg`,
        description: "",
      }),
    );

    render(
      <EvidenceSection
        items={items}
        composer={createInitialEvidenceComposer()}
        composerErrors={{}}
        feedbackMessage={null}
        onComposerChange={vi.fn()}
        onConfirmAdd={vi.fn()}
        onRemoveItem={vi.fn()}
      />,
    );

    expect(screen.getByText("20 / 20 ITEMS")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /add evidence item/i }),
    ).toBeDisabled();
    expect(screen.getByLabelText(/file name/i)).toBeDisabled();
    expect(
      screen.getByText(/maximum of 20 items reached/i),
    ).toBeInTheDocument();
  });
});
