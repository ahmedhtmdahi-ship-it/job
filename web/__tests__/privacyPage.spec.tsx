import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PrivacyPage from "@/app/privacy/page";

describe("privacy page", () => {
  it("is Arabic RTL, marked as a draft, and states the institution never sees amounts", () => {
    const { container } = render(<PrivacyPage />);
    const main = container.querySelector("main")!;
    expect(main.getAttribute("dir")).toBe("rtl");
    expect(main.getAttribute("lang")).toBe("ar");
    expect(screen.getByRole("note").textContent).toContain("مراجعة قانونية");
    expect(screen.getByText(/المبلغ اللي قبضته عمره ما بيظهر لأي هيئة/)).toBeTruthy();
    expect(screen.getByText(/بيتبعت لـ Gemini من Google/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "الدفعات" }).getAttribute("href")).toBe("/dashboard/cohorts");
  });
});
