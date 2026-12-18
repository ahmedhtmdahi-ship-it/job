import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PrivacyPage from "@/app/privacy/page";
import { retentionMonths, retentionPhraseAr } from "@/lib/privacy/retention";

describe("privacy page", () => {
  it("is Arabic RTL, marked as a draft, and states the institution never sees amounts", () => {
    const { container } = render(<PrivacyPage />);
    const main = container.querySelector("main")!;
    expect(main.getAttribute("dir")).toBe("rtl");
    expect(main.getAttribute("lang")).toBe("ar");
    expect(screen.getByRole("note").textContent).toContain("مراجعة قانونية");
    expect(screen.getByText(/المبلغ اللي قبضته عمره ما بيظهر لأي مؤسسة/)).toBeTruthy();
    expect(screen.getByText(/بيتبعت لـ Gemini من Google/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "الدفعات" }).getAttribute("href")).toBe("/dashboard/cohorts");
  });

  it("retention is config-driven (default 12 months), labelled draft; controller is a visible placeholder", () => {
    expect(retentionMonths(undefined)).toBe(12);
    expect(retentionMonths("6")).toBe(6);
    expect(retentionMonths("0")).toBe(12);
    expect(retentionMonths("abc")).toBe(12);
    expect(retentionPhraseAr(12)).toBe("12 شهر");
    expect(retentionPhraseAr(6)).toBe("6 شهور");
    vi.stubEnv("DATA_RETENTION_MONTHS", "6");
    render(<PrivacyPage />);
    expect(screen.getByTestId("retention").textContent).toContain("6 شهور بعد نهاية الدفعة");
    expect(screen.getByTestId("retention").textContent).toContain("مسودة");
    expect(screen.getByTestId("controller-placeholder").textContent).toContain("لسه ما اتحددش");
    vi.unstubAllEnvs();
  });
});
