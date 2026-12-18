import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ join: vi.fn(), create: vi.fn(), leave: vi.fn(), refresh: vi.fn() }));
vi.mock("@/actions/cohort.actions", () => ({ joinCohortAction: mocks.join, createCohortAction: mocks.create, leaveCohortAction: mocks.leave }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("next-intl", async (importOriginal) => {
  const intl = await importOriginal<typeof import("next-intl")>();
  const messages = (await import("../messages/ar.json")).default;
  return { ...intl, useLocale: () => "ar", useTranslations: (ns: string) => intl.createTranslator({ locale: "ar", messages, namespace: ns as "cohorts" }) };
});

import CohortsHub from "@/components/cohorts/CohortsHub";

const data = {
  running: [{ id: "c1", institutionId: "i1", institutionName: "مركز", name: "دفعة 1", graduationDate: "2026-09-01", inviteCode: "ABCD234567", enrolled: 7 }],
  joined: [],
};

describe("CohortsHub", () => {
  beforeEach(() => vi.resetAllMocks());

  it("privacy by default: both consent boxes start unchecked; sharing a name ticks counting too", async () => {
    mocks.join.mockResolvedValue({ ok: true, error: null });
    render(<CohortsHub data={data} />);
    const counted = screen.getByLabelText("موافق إن الهيئة تحسبني في أرقام الدفعة (أعداد بس)") as HTMLInputElement;
    const share = screen.getByLabelText("وموافق كمان إن اسمي يظهر جنب نتيجتي") as HTMLInputElement;
    expect(counted.checked).toBe(false);
    expect(share.checked).toBe(false);
    fireEvent.click(share);
    expect(counted.checked).toBe(true);
    fireEvent.change(screen.getByLabelText("كود الدفعة"), { target: { value: "abcd234567" } });
    fireEvent.click(screen.getByRole("button", { name: "انضم" }));
    await waitFor(() => expect(mocks.join).toHaveBeenCalledWith({ inviteCode: "abcd234567", counted: true, shareName: true }));
    expect(await screen.findByRole("status")).toBeTruthy();
  });

  it("shows an Arabic error for an unknown code", async () => {
    mocks.join.mockResolvedValue({ ok: false, error: "notFound" });
    render(<CohortsHub data={data} />);
    fireEvent.change(screen.getByLabelText("كود الدفعة"), { target: { value: "WRONG1" } });
    fireEvent.click(screen.getByRole("button", { name: "انضم" }));
    expect((await screen.findByRole("alert")).textContent).toBe("الكود ده مش موجود.");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("lists cohorts the user runs with their invite code and a report link", () => {
    render(<CohortsHub data={data} />);
    expect(screen.getByText("ABCD234567")).toBeTruthy();
    expect(screen.getByRole("link", { name: "التقرير" }).getAttribute("href")).toBe("/dashboard/reports/cohort/c1");
  });
});
