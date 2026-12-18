import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ writeOutcome: vi.fn(), refresh: vi.fn() }));
vi.mock("@/actions/outcome.actions", () => ({ writeOutcome: mocks.writeOutcome }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
// The global setup mocks next-intl in English for a few namespaces; this component is tested in Arabic.
vi.mock("next-intl", async (importOriginal) => {
  const intl = await importOriginal<typeof import("next-intl")>();
  const messages = (await import("../messages/ar.json")).default;
  return { ...intl, useLocale: () => "ar", useTranslations: (ns: string) => intl.createTranslator({ locale: "ar", messages, namespace: ns as "outcomes" }) };
});

import OutcomeTracker, { type OutcomeView } from "@/components/outcomes/OutcomeTracker";

const empty: OutcomeView = {
  appliedAt: "2026-10-01", respondedAt: null, interviewedAt: null, hiredAt: null, paidAt: null,
  paidAmount: null, paidCurrency: null, verificationMethod: null, verificationNote: "", version: 0,
};

function renderTracker(initial: OutcomeView = empty) {
  return render(<OutcomeTracker opportunityId="opp" initial={initial} today="2026-12-18" />);
}

describe("OutcomeTracker", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders RTL with Arabic labels; payment fields appear only after a paid date", () => {
    const { container } = renderTracker();
    expect(container.querySelector("section")!.getAttribute("dir")).toBe("rtl");
    expect(screen.getByText("بعد التقديم: وصلت لحد فين؟")).toBeTruthy();
    expect(screen.queryByText("المبلغ")).toBeNull();
    fireEvent.change(screen.getByLabelText("قبضت أول فلوس"), { target: { value: "2026-10-20" } });
    expect(screen.getByText("المبلغ")).toBeTruthy();
    expect(screen.getByLabelText("عندك إيه يثبت إنك قبضت؟")).toBeTruthy();
  });

  it("shows the server's rule errors in Arabic and does not refresh", async () => {
    mocks.writeOutcome.mockResolvedValue({ ok: false, error: "invalid", problems: ["outOfOrder", "paidAmount"] });
    renderTracker();
    fireEvent.change(screen.getByLabelText("قبضت أول فلوس"), { target: { value: "2026-09-01" } });
    fireEvent.click(screen.getByRole("button", { name: "احفظ" }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByText("التواريخ لازم تمشي بالترتيب: التقديم ← الرد ← الانترفيو ← الاتفاق ← القبض.")).toBeTruthy();
    expect(screen.getByText("المبلغ لازم يبقى أكبر من صفر.")).toBeTruthy();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("sends only owner-entered fields with the current version, and marks a verified payment", async () => {
    mocks.writeOutcome.mockResolvedValue({ ok: true });
    renderTracker({ ...empty, hiredAt: "2026-10-05", paidAt: "2026-10-20", paidAmount: 300, paidCurrency: "EGP", verificationMethod: "receipt", version: 2 });
    expect(screen.getByText("قبض عليه دليل")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "احفظ" }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
    expect(mocks.writeOutcome).toHaveBeenCalledWith(expect.objectContaining({ opportunityId: "opp", version: 2, paidAmount: 300, verificationMethod: "receipt" }));
    expect(screen.getByRole("status").textContent).toBe("اتحفظ.");
  });
});
