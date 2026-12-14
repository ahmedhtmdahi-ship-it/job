import { describe, it, expect } from "vitest";
import { cohortPayout, type CohortMember } from "@/lib/metrics/cohort";

const AS_OF = "2026-06-30";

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

describe("cohortPayout", () => {
  it("counts a 30/60/90 day boundary as eligible and paid on the exact day", () => {
    const result = cohortPayout(
      [
        member("m1", -30, 0),
        member("m2", -29, -19),
        member("m3", -60, 0),
        member("m4", -90, -60),
        member("m5", -89, null),
        member("m6", -90, 5),
      ],
      AS_OF,
    );

    expect(result.size).toBe(6);
    expect(result.suppressed).toBe(false);
    expect(result.eligible).toEqual({ d30: 5, d60: 4, d90: 2 });
    expect(result.paid).toEqual({ d30: 2, d60: 2, d90: 1 });
    expect(result.rate).toEqual({ d30: 0.4, d60: 0.5, d90: 0.5 });
  });

  it("excludes non-consenting members from both size and counts", () => {
    const result = cohortPayout(
      [
        member("m1", -90, -60),
        member("m2", -90, -60),
        member("m3", -90, -60),
        member("m4", -90, -60, false),
        member("m5", -90, -60, false),
      ],
      AS_OF,
      1,
    );

    expect(result.size).toBe(3);
    expect(result.eligible).toEqual({ d30: 3, d60: 3, d90: 3 });
    expect(result.paid).toEqual({ d30: 3, d60: 3, d90: 3 });
  });

  it("ignores a payout that happened before enrollment", () => {
    const result = cohortPayout([member("m1", -90, -100)], AS_OF, 1);

    expect(result.eligible).toEqual({ d30: 1, d60: 1, d90: 1 });
    expect(result.paid).toEqual({ d30: 0, d60: 0, d90: 0 });
    expect(result.rate).toEqual({ d30: 0, d60: 0, d90: 0 });
  });

  it("ignores a payout that happened after asOf", () => {
    const result = cohortPayout([member("m1", -90, 1)], AS_OF, 1);

    expect(result.eligible).toEqual({ d30: 1, d60: 1, d90: 1 });
    expect(result.paid).toEqual({ d30: 0, d60: 0, d90: 0 });
  });

  it("returns a null rate when nobody is eligible", () => {
    const result = cohortPayout([member("m1", -10, -5)], AS_OF, 1);

    expect(result.size).toBe(1);
    expect(result.eligible).toEqual({ d30: 0, d60: 0, d90: 0 });
    expect(result.paid).toEqual({ d30: 0, d60: 0, d90: 0 });
    expect(result.rate).toEqual({ d30: null, d60: null, d90: null });
  });

  it("suppresses paid and rate values for a cohort smaller than minCohort", () => {
    const result = cohortPayout(
      [member("m1", -90, -60), member("m2", -90, -60)],
      AS_OF,
    );

    expect(result.size).toBe(2);
    expect(result.suppressed).toBe(true);
    expect(result.eligible).toEqual({ d30: 2, d60: 2, d90: 2 });
    expect(result.paid).toEqual({ d30: null, d60: null, d90: null });
    expect(result.rate).toEqual({ d30: null, d60: null, d90: null });
  });

  it("never leaks member ids in its output", () => {
    const result = cohortPayout(
      [member("m1", -90, -60), member("m2", -30, 0)],
      AS_OF,
      1,
    );

    const output = JSON.stringify(result);
    expect(output).not.toContain("m1");
    expect(output).not.toContain("m2");
  });

  it("throws on an invalid asOf date", () => {
    expect(() => cohortPayout([member("m1", -90, -60)], "2026-13-01", 1)).toThrow(
      Error,
    );
  });

  it("throws on an invalid enrollment date", () => {
    expect(() =>
      cohortPayout(
        [
          {
            id: "m1",
            enrolledAt: "2026-02-30",
            firstPaidAt: null,
            consent: true,
          },
        ],
        AS_OF,
        1,
      ),
    ).toThrow(Error);
  });

  it("throws on an invalid first payment date", () => {
    expect(() =>
      cohortPayout(
        [
          {
            id: "m1",
            enrolledAt: AS_OF,
            firstPaidAt: "not-a-date",
            consent: true,
          },
        ],
        AS_OF,
        1,
      ),
    ).toThrow(Error);
  });
});
