import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: {
    outcome: { findMany: vi.fn(), deleteMany: vi.fn() },
    cohortEnrollment: { findMany: vi.fn(), deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock("@/lib/db", () => ({ default: mocks.db }));

import { deleteAwelData, exportAwelData } from "@/lib/privacy/awelData";

describe("learner data export / delete (M8 part)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.db.outcome.findMany.mockResolvedValue([{ paidAmount: 300 }]);
    mocks.db.cohortEnrollment.findMany.mockResolvedValue([{ consentCounted: true }]);
    mocks.db.outcome.deleteMany.mockReturnValue("o");
    mocks.db.cohortEnrollment.deleteMany.mockReturnValue("e");
    mocks.db.$transaction.mockResolvedValue([{ count: 2 }, { count: 1 }]);
  });

  it("exports only the signed-in user's outcomes and enrollments", async () => {
    const data = await exportAwelData("alice");
    expect(mocks.db.outcome.findMany.mock.calls[0][0].where).toEqual({ userId: "alice" });
    expect(mocks.db.cohortEnrollment.findMany.mock.calls[0][0].where).toEqual({ userId: "alice" });
    expect(data.outcomes).toEqual([{ paidAmount: 300 }]);
    expect(data.cohortEnrollments).toEqual([{ consentCounted: true }]);
    expect(typeof data.exportedAt).toBe("string");
  });

  it("deletes both kinds of records for that user in one transaction", async () => {
    expect(await deleteAwelData("alice")).toEqual({ outcomes: 2, cohortEnrollments: 1 });
    expect(mocks.db.outcome.deleteMany).toHaveBeenCalledWith({ where: { userId: "alice" } });
    expect(mocks.db.cohortEnrollment.deleteMany).toHaveBeenCalledWith({ where: { userId: "alice" } });
    expect(mocks.db.$transaction).toHaveBeenCalledWith(["o", "e"]);
  });
});
