import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: { fieldProgress: { findUnique: vi.fn(), upsert: vi.fn() } },
  setReadiness: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ default: mocks.db }));
vi.mock("@/actions/readiness.actions", () => ({ setReadiness: mocks.setReadiness }));

import ReadinessChecklist from "@/components/library/ReadinessChecklist";
import { getFieldLibrary } from "@/lib/library";
import { checklistFor } from "@/lib/readiness";
import { loadProgress, saveProgress } from "@/lib/readiness/service";

const field = getFieldLibrary().fields[0];

describe("readiness progress service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("keeps only real, unique checklist ids and is scoped to the user", async () => {
    const real = checklistFor(field)[0].id;
    expect(await saveProgress("alice", field.id, [real, real, "made-up"])).toEqual([real]);
    expect(mocks.db.fieldProgress.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId_fieldId: { userId: "alice", fieldId: field.id } },
      create: { userId: "alice", fieldId: field.id, checked: [real] },
    }));
  });

  it("rejects an unknown field and returns [] when nothing was saved", async () => {
    await expect(saveProgress("alice", "nope", [])).rejects.toThrow("notFound");
    mocks.db.fieldProgress.findUnique.mockResolvedValue(null);
    expect(await loadProgress("alice", field.id)).toEqual([]);
  });
});

describe("ReadinessChecklist", () => {
  beforeEach(() => vi.resetAllMocks());

  it("shows level and count, and saves each tick", async () => {
    mocks.setReadiness.mockResolvedValue({ ok: true, checked: [] });
    const items = checklistFor(field);
    render(<ReadinessChecklist field={field} initial={[]} />);
    expect(screen.getByText("لسه بدري")).toBeTruthy();
    expect(screen.getByText(new RegExp(`0 من ${items.length} خطوات`))).toBeTruthy();
    fireEvent.click(screen.getByLabelText(items[0].text));
    await waitFor(() => expect(mocks.setReadiness).toHaveBeenCalledWith({ fieldId: field.id, checked: [items[0].id] }));
    expect(screen.getByText(new RegExp(`1 من ${items.length} خطوات`))).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(String(Math.round(100 / items.length)));
  });

  it("shows an Arabic error when saving fails", async () => {
    mocks.setReadiness.mockResolvedValue({ ok: false, error: "notFound" });
    render(<ReadinessChecklist field={field} initial={[]} />);
    fireEvent.click(screen.getByLabelText(checklistFor(field)[1].text));
    expect((await screen.findByRole("alert")).textContent).toBe("ما اتحفظش. جرّب تاني.");
  });
});
