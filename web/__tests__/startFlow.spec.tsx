import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ join: vi.fn(), setReadiness: vi.fn(), refresh: vi.fn() }));
vi.mock("@/actions/cohort.actions", () => ({ joinCohortAction: mocks.join }));
vi.mock("@/actions/readiness.actions", () => ({ setReadiness: mocks.setReadiness }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

import StartFlow from "@/components/onboarding/StartFlow";
import { getFieldLibrary } from "@/lib/library";

const fields = getFieldLibrary().fields;

describe("E3 first-run StartFlow", () => {
  beforeEach(() => vi.resetAllMocks());

  it("step 1 → 2: choosing a field remembers it and shows that field's checklist", async () => {
    mocks.setReadiness.mockResolvedValue({ ok: true, checked: [] });
    const { container } = render(<StartFlow started={[]} joinedCount={0} />);
    expect(container.querySelector("section")!.getAttribute("dir")).toBe("rtl");
    expect(screen.getByText("اختار مجال الأول.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: fields[1].name }));
    await waitFor(() => expect(mocks.setReadiness).toHaveBeenCalledWith({ fieldId: fields[1].id, checked: [] }));
    expect(screen.getByRole("button", { name: fields[1].name }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("heading", { name: `جاهز لأول شغلانة في ${fields[1].name}؟` })).toBeTruthy();
    expect(screen.getByRole("link", { name: "ضيف أول شغلانة للبورتفوليو" }).getAttribute("href")).toBe(`/dashboard/case-studies?field=${fields[1].id}`);
  });

  it("resumes the most recent field without writing again", () => {
    render(<StartFlow started={[{ fieldId: fields[0].id, checked: ["g-field"] }]} joinedCount={2} />);
    expect(screen.getByRole("button", { name: fields[0].name }).getAttribute("aria-pressed")).toBe("true");
    expect(mocks.setReadiness).not.toHaveBeenCalled();
    expect(screen.getByText(/دفعتين/)).toBeTruthy();
  });

  it("step 3: consent is off by default; joining sends the learner's explicit choices", async () => {
    mocks.join.mockResolvedValue({ ok: true, error: null });
    render(<StartFlow started={[]} joinedCount={0} />);
    const counted = screen.getByLabelText("موافق إن المؤسسة تحسبني في أرقام الدفعة (أعداد بس)") as HTMLInputElement;
    expect(counted.checked).toBe(false);
    fireEvent.change(screen.getByLabelText("كود الدفعة (من المؤسسة اللي بتدربك)"), { target: { value: "ABCD234567" } });
    fireEvent.click(counted);
    fireEvent.click(screen.getByRole("button", { name: "انضم" }));
    await waitFor(() => expect(mocks.join).toHaveBeenCalledWith({ inviteCode: "ABCD234567", counted: true, shareName: false }));
    expect((await screen.findByRole("status")).textContent).toBe("انضميت للدفعة.");
  });

  it("an unknown code shows an Arabic error", async () => {
    mocks.join.mockResolvedValue({ ok: false, error: "notFound" });
    render(<StartFlow started={[]} joinedCount={0} />);
    fireEvent.change(screen.getByLabelText("كود الدفعة (من المؤسسة اللي بتدربك)"), { target: { value: "WRONG1" } });
    fireEvent.click(screen.getByRole("button", { name: "انضم" }));
    expect((await screen.findByRole("alert")).textContent).toBe("الكود ده مش موجود.");
  });
});
