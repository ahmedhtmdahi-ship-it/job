import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ join: vi.fn(), create: vi.fn(), leave: vi.fn(), refresh: vi.fn(), exportData: vi.fn(), deleteData: vi.fn(), deleteAccount: vi.fn() }));
vi.mock("@/actions/cohort.actions", () => ({ joinCohortAction: mocks.join, createCohortAction: mocks.create, leaveCohortAction: mocks.leave, exportMyAwelData: mocks.exportData, deleteMyAwelData: mocks.deleteData, deleteMyAccount: mocks.deleteAccount }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("next-intl", async (importOriginal) => {
  const intl = await importOriginal<typeof import("next-intl")>();
  const messages = (await import("../messages/ar.json")).default;
  return { ...intl, useLocale: () => "ar", useTranslations: (ns: string) => intl.createTranslator({ locale: "ar", messages, namespace: ns as "cohorts" }) };
});

import CohortsHub from "@/components/cohorts/CohortsHub";

const data = {
  canCreate: true,
  consentHistory: [{ cohortId: "c1", cohortName: "دفعة 1", kind: "counted", value: true, method: "join", formVersion: "consent-v1-draft-2026-12-18", createdAt: "2026-12-18T10:00:00.000Z" }],
  running: [{ id: "c1", institutionId: "i1", institutionName: "مركز", name: "دفعة 1", startDate: "2026-09-01", graduationDate: null, inviteCode: "ABCD234567", enrolled: 7 }],
  joined: [],
};

describe("CohortsHub", () => {
  beforeEach(() => vi.resetAllMocks());

  it("privacy by default: both consent boxes start unchecked; sharing a name ticks counting too", async () => {
    mocks.join.mockResolvedValue({ ok: true, error: null });
    render(<CohortsHub data={data} />);
    const counted = screen.getByLabelText("موافق إن المؤسسة تحسبني في أرقام الدفعة (أعداد بس، من غير اسمي)") as HTMLInputElement;
    const share = screen.getByLabelText("وموافق كمان إن المؤسسة تشوف اسمي وهل قبضت ولا لأ (من غير المبلغ)") as HTMLInputElement;
    expect(counted.checked).toBe(false);
    expect(share.checked).toBe(false);
    fireEvent.click(share);
    expect(counted.checked).toBe(true);
    fireEvent.change(screen.getByLabelText("كود الدفعة (من المؤسسة)"), { target: { value: "abcd234567" } });
    fireEvent.click(screen.getByRole("button", { name: "انضم" }));
    await waitFor(() => expect(mocks.join).toHaveBeenCalledWith({ inviteCode: "abcd234567", counted: true, shareName: true }));
    expect(await screen.findByRole("status")).toBeTruthy();
  });

  it("shows an Arabic error for an unknown code", async () => {
    mocks.join.mockResolvedValue({ ok: false, error: "notFound" });
    render(<CohortsHub data={data} />);
    fireEvent.change(screen.getByLabelText("كود الدفعة (من المؤسسة)"), { target: { value: "WRONG1" } });
    fireEvent.click(screen.getByRole("button", { name: "انضم" }));
    expect((await screen.findByRole("alert")).textContent).toBe("الكود ده مش موجود. اتأكد من الحروف والأرقام، أو اطلبه تاني من المؤسسة.");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("lists cohorts the user runs with their invite code and a report link", () => {
    render(<CohortsHub data={data} />);
    expect(screen.getByText("ABCD234567")).toBeTruthy();
    expect(screen.getByRole("link", { name: "افتح التقرير" }).getAttribute("href")).toBe("/dashboard/reports/cohort/c1");
  });

  it("deleting data asks first and only calls the action after confirmation", async () => {
    mocks.deleteData.mockResolvedValue({ ok: true, error: null });
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<CohortsHub data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "امسح متابعتي ودفعاتي" }));
    expect(mocks.deleteData).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "امسح متابعتي ودفعاتي" }));
    await waitFor(() => expect(mocks.deleteData).toHaveBeenCalledWith("DELETE"));
    expect((await screen.findByRole("status")).textContent).toBe("اتمسحت بياناتك.");
    confirm.mockRestore();
  });

  it("hides the create-cohort form for accounts that are not institution creators", () => {
    render(<CohortsHub data={{ ...data, canCreate: false }} />);
    expect(screen.queryByRole("button", { name: "اعمل الدفعة" })).toBeNull();
    expect(screen.getByText("عمل الدفعات متاح لحسابات المؤسسات اللي صاحب التطبيق ضافها بس.")).toBeTruthy();
  });

  it("F2: shows the learner's consent history", () => {
    render(<CohortsHub data={data} />);
    expect(screen.getByTestId("consent-history").textContent).toContain("دفعة 1 — إنك تتحسب في الأرقام: وافقت (لما انضميت)");
  });

  it("E5: account deletion asks first and explains why it was refused", async () => {
    mocks.deleteAccount.mockResolvedValue({ ok: false, error: "legacyData", models: ["question"] });
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<CohortsHub data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "امسح حسابي كله" }));
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "امسح حسابي كله" }));
    await waitFor(() => expect(mocks.deleteAccount).toHaveBeenCalledWith("DELETE"));
    expect((await screen.findByRole("alert")).textContent).toContain("question");
    confirm.mockRestore();
  });
});
