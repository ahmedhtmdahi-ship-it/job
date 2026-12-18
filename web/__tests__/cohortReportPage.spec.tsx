import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getCohortReport: vi.fn(), getAuditTrail: vi.fn() }));
vi.mock("@/actions/cohort.actions", () => ({ getCohortReport: mocks.getCohortReport, getAuditTrail: mocks.getAuditTrail, exportCohortCsv: vi.fn() }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NEXT_NOT_FOUND"); } }));
vi.mock("next-intl", async (importOriginal) => {
  const intl = await importOriginal<typeof import("next-intl")>();
  const messages = (await import("../messages/ar.json")).default;
  return { ...intl, useLocale: () => "ar", useTranslations: (ns: string) => intl.createTranslator({ locale: "ar", messages, namespace: ns as "cohorts" }) };
});
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = (await import("../messages/ar.json")).default;
  return { getTranslations: async (ns: string) => createTranslator({ locale: "ar", messages, namespace: ns as "cohorts" }) };
});

import Page from "@/app/dashboard/reports/cohort/[id]/page";

const base = {
  cohortId: "c1", institutionId: "i1", cohortName: "دفعة", institutionName: "مؤسسة", startDate: "2026-11-01", graduationDate: null,
  asOf: "2026-12-18", enrolled: 6,
};

describe("E4 printable cohort report page", () => {
  it("has a formal print-only funder header; roster and audit log are hidden when printing", async () => {
    mocks.getCohortReport.mockResolvedValue({
      ...base,
      payout: { size: 5, suppressed: false, eligible: { d30: 5, d60: 0, d90: 0 }, paid: { d30: 2, d60: 0, d90: 0 }, rate: { d30: 0.4, d60: null, d90: null } },
      roster: [{ name: "متدربة", stage: "paid" }],
      funnel: { applied: 4, responded: 3, interviewed: 2, hired: 2, paid: 2 },
    });
    mocks.getAuditTrail.mockResolvedValue([]);
    render(await Page({ params: Promise.resolve({ id: "c1" }) }));
    const header = screen.getByTestId("funder-print-header");
    expect(header.className).toContain("hidden");
    expect(header.className).toContain("print:block");
    expect(header.textContent).toContain("لا يتضمن التقرير أسماء أو مبالغ");
    expect(screen.getByTestId("roster-section").className).toContain("print:hidden");
    expect(screen.getByTestId("audit-trail").parentElement!.className).toContain("print:hidden");
    expect(screen.getByTestId("funnel").textContent).toContain("استلموا أول أجر موثّق: 2");
  });

  it("suppressed cohorts print no numbers and no funnel", async () => {
    mocks.getCohortReport.mockResolvedValue({
      ...base,
      payout: { size: 3, suppressed: true, eligible: { d30: 3, d60: 0, d90: 0 }, paid: { d30: null, d60: null, d90: null }, rate: { d30: null, d60: null, d90: null } },
      roster: [],
      funnel: null,
    });
    mocks.getAuditTrail.mockResolvedValue([]);
    render(await Page({ params: Promise.resolve({ id: "c1" }) }));
    expect(screen.queryByTestId("funnel")).toBeNull();
    const cells = screen.getAllByRole("cell").map((c) => c.textContent);
    expect(cells.filter((t) => /^\d+$/.test(t ?? ""))).toEqual([]);
  });
});
