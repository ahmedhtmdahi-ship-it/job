import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: {
    institution: { findFirst: vi.fn(), create: vi.fn() },
    cohort: { create: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn() },
    cohortEnrollment: { upsert: vi.fn(), deleteMany: vi.fn() },
  },
}));
vi.mock("@/lib/db", () => ({ default: mocks.db }));

import { cohortReport, createCohort, joinCohort, newInviteCode } from "@/lib/cohorts/service";

const paidProposal = (paidAt: string) => ({
  appliedAt: new Date("2026-09-02T10:00:00Z"),
  outcome: { respondedAt: null, interviewedAt: null, hiredAt: new Date("2026-09-03T00:00:00Z"), paidAt: new Date(`${paidAt}T00:00:00Z`), paidAmount: 500, paidCurrency: "EGP", verificationMethod: "receipt" },
});

function enrollment(i: number, counted: boolean, shareName: boolean, proposals: unknown[] = []) {
  return { userId: `u${i}`, consentCounted: counted, consentNameSharing: shareName, user: { name: `Learner ${i}`, proposals } };
}

describe("cohort service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("invite codes are 10 unambiguous characters", () => {
    const code = newInviteCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
  });

  it("createCohort refuses an institution the user does not own", async () => {
    mocks.db.institution.findFirst.mockResolvedValue(null);
    await expect(createCohort("bob", { institutionId: "inst", cohortName: "A", graduationDate: "2026-09-01" })).rejects.toThrow("notFound");
    expect(mocks.db.institution.findFirst).toHaveBeenCalledWith({ where: { id: "inst", ownerUserId: "bob" } });
    await expect(createCohort("bob", { institutionName: "X", cohortName: "A", graduationDate: "1/9/2026" })).rejects.toThrow("badDate");
  });

  it("joinCohort: privacy by default, and sharing a name implies being counted", async () => {
    mocks.db.cohort.findUnique.mockResolvedValue({ id: "c1" });
    await joinCohort("alice", " abcd ", { counted: false, shareName: true });
    expect(mocks.db.cohort.findUnique).toHaveBeenCalledWith({ where: { inviteCode: "ABCD" } });
    expect(mocks.db.cohortEnrollment.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: { cohortId: "c1", userId: "alice", consentCounted: true, consentNameSharing: true },
    }));
  });

  it("cohortReport is owner-scoped and returns counts, never amounts", async () => {
    mocks.db.cohort.findFirst.mockResolvedValue({
      id: "c1", name: "Cohort", graduationDate: new Date("2026-09-01T00:00:00Z"), institution: { name: "Inst" },
      enrollments: [
        enrollment(1, true, true, [paidProposal("2026-09-20")]),
        enrollment(2, true, false, [paidProposal("2026-10-20")]),
        enrollment(3, true, false),
        enrollment(4, true, false),
        enrollment(5, true, false),
        enrollment(6, false, false, [paidProposal("2026-09-10")]),
      ],
    });
    const r = await cohortReport("owner", "c1", "2026-12-18");
    expect(mocks.db.cohort.findFirst.mock.calls[0][0].where).toEqual({ id: "c1", institution: { ownerUserId: "owner" } });
    expect(r.enrolled).toBe(6);
    expect(r.payout.size).toBe(5); // learner 6 did not consent to be counted
    expect(r.payout.suppressed).toBe(false);
    expect(r.payout.paid).toEqual({ d30: 1, d60: 2, d90: 2 });
    expect(r.roster).toEqual([{ name: "Learner 1", stage: "paid" }]);
    expect(JSON.stringify(r)).not.toContain("500");
  });

  it("suppresses everything, names included, under 5 counted learners", async () => {
    mocks.db.cohort.findFirst.mockResolvedValue({
      id: "c1", name: "Cohort", graduationDate: new Date("2026-09-01T00:00:00Z"), institution: { name: "Inst" },
      enrollments: [enrollment(1, true, true, [paidProposal("2026-09-20")]), enrollment(2, true, true)],
    });
    const r = await cohortReport("owner", "c1", "2026-12-18");
    expect(r.payout.suppressed).toBe(true);
    expect(r.payout.paid).toEqual({ d30: null, d60: null, d90: null });
    expect(r.roster).toEqual([]);
  });

  it("another user's cohort is notFound", async () => {
    mocks.db.cohort.findFirst.mockResolvedValue(null);
    await expect(cohortReport("mallory", "c1", "2026-12-18")).rejects.toThrow("notFound");
  });
});
