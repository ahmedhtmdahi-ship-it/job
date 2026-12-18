import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CohortReport, {
  type CohortReportLabels,
} from "@/components/reports/CohortReport";
import { cohortPayout, type CohortMember } from "@/lib/metrics/cohort";
import { DEMO_AS_OF, DEMO_MEMBERS } from "@/lib/metrics/demoCohort";

const AS_OF = "2026-06-30";

const labels: CohortReportLabels = {
  title: "Paid Employment Cohort Report",
  cohortLabel: "Cohort",
  asOfLabel: "As of",
  sizeLabel: "Consenting cohort size",
  window: "Window",
  eligible: "Eligible",
  paid: "Paid",
  rate: "Rate",
  d30: "Within 30 days",
  d60: "Within 60 days",
  d90: "Within 90 days",
  suppressed: "The cohort is too small to show results",
  demoBanner: "Demo data for display only",
  print: "Print report",
  notAvailable: "N/A",
};

function shift(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function member(
  id: string,
  enrolledOffset: number,
  firstPaidOffset: number | null,
  consent = true,
): CohortMember {
  return {
    id,
    enrolledAt: shift(AS_OF, enrolledOffset),
    firstPaidAt: firstPaidOffset === null ? null : shift(AS_OF, firstPaidOffset),
    consent,
  };
}

describe("CohortReport", () => {
  it("renders one row per 30/60/90 day window and formats 1/3 as 33%", () => {
    const result = cohortPayout(
      [
        member("secret-a", -90, -60),
        member("secret-b", -90, null),
        member("secret-c", -90, null),
      ],
      AS_OF,
      1,
    );

    const { container } = render(
      <CohortReport
        cohortName="Test cohort"
        asOf={AS_OF}
        result={result}
        demo={false}
        labels={labels}
      />,
    );

    const rows = screen.getAllByRole("row");
    expect(rows).toHaveLength(4);

    const bodyRows = rows.slice(1);
    expect(bodyRows).toHaveLength(3);
    for (const row of bodyRows) {
      const cells = within(row).getAllByRole("cell");
      expect(cells[3]).toHaveTextContent("33%");
    }

    expect(container.textContent).not.toContain("secret-a");
    expect(container.textContent).not.toContain("secret-b");
    expect(container.textContent).not.toContain("secret-c");
  });

  it("shows notAvailable when a rate is null", () => {
    const result = cohortPayout([member("secret-a", -10, -5)], AS_OF, 1);

    render(
      <CohortReport
        cohortName="Test cohort"
        asOf={AS_OF}
        result={result}
        demo={false}
        labels={labels}
      />,
    );

    const bodyRows = screen.getAllByRole("row").slice(1);
    for (const row of bodyRows) {
      const cells = within(row).getAllByRole("cell");
      expect(cells[3]).toHaveTextContent(labels.notAvailable);
    }
  });

  it("shows the suppression status and hides eligible, paid and rate numbers", () => {
    const result = cohortPayout(
      [member("secret-a", -90, -60), member("secret-b", -90, -60)],
      AS_OF,
    );

    expect(result.suppressed).toBe(true);

    render(
      <CohortReport
        cohortName="Test cohort"
        asOf={AS_OF}
        result={result}
        demo={false}
        labels={labels}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(labels.suppressed);

    const bodyRows = screen.getAllByRole("row").slice(1);
    for (const row of bodyRows) {
      const cells = within(row).getAllByRole("cell");
      expect(cells[1]).toHaveTextContent(labels.notAvailable);
      expect(cells[2]).toHaveTextContent(labels.notAvailable);
      expect(cells[3]).toHaveTextContent(labels.notAvailable);
    }
  });

  it("shows the demo banner only when demo is true", () => {
    const result = cohortPayout([member("secret-a", -90, -60)], AS_OF, 1);

    const { rerender } = render(
      <CohortReport
        cohortName="Test cohort"
        asOf={AS_OF}
        result={result}
        demo
        labels={labels}
      />,
    );

    expect(screen.getByRole("note")).toHaveTextContent(labels.demoBanner);

    rerender(
      <CohortReport
        cohortName="Test cohort"
        asOf={AS_OF}
        result={result}
        demo={false}
        labels={labels}
      />,
    );

    expect(screen.queryByRole("note")).toBeNull();
  });

  it("calls window.print when the print button is clicked", () => {
    const result = cohortPayout([member("secret-a", -90, -60)], AS_OF, 1);
    const print = vi.spyOn(window, "print").mockImplementation(() => {});

    render(
      <CohortReport
        cohortName="Test cohort"
        asOf={AS_OF}
        result={result}
        demo={false}
        labels={labels}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: labels.print }));

    expect(print).toHaveBeenCalledTimes(1);
    print.mockRestore();
  });

  it("ships 12 fake demo members with demo-prefixed ids", () => {
    expect(DEMO_MEMBERS).toHaveLength(12);
    for (const member of DEMO_MEMBERS) {
      expect(member.id).toMatch(/^demo-/);
    }
    expect(new Set(DEMO_MEMBERS.map((member) => member.id)).size).toBe(12);
    expect(DEMO_AS_OF).toBe("2026-12-01");
  });
});
