import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: {
    proposal: { findFirst: vi.fn() },
    outcome: { create: vi.fn(), updateMany: vi.fn() },
  },
}));
vi.mock("@/lib/db", () => ({ default: mocks.db }));

import { cohortPayout } from "@/lib/metrics/cohort";
import {
  currentStage,
  firstVerifiedPaidAt,
  isVerifiedPaid,
  toCohortMember,
  validateOutcome,
} from "@/lib/outcomes/lifecycle";
import { saveOutcome } from "@/lib/outcomes/service";

const TODAY = "2026-12-18";
const paid = {
  appliedAt: "2026-10-01",
  hiredAt: "2026-10-05",
  paidAt: "2026-10-20",
  paidAmount: 300,
  paidCurrency: "EGP",
  verificationMethod: "receipt",
};

describe("outcome lifecycle rules", () => {
  it("accepts a complete, ordered, verified paid outcome (stages may be skipped)", () => {
    expect(validateOutcome(paid, TODAY)).toEqual([]);
    expect(currentStage(paid)).toBe("paid");
    expect(isVerifiedPaid(paid, TODAY)).toBe(true);
  });

  it("rejects later stages without an application", () => {
    expect(validateOutcome({ appliedAt: null, hiredAt: "2026-10-05" }, TODAY)).toContain("notApplied");
  });

  it("rejects out-of-order, future and impossible dates", () => {
    expect(validateOutcome({ ...paid, paidAt: "2026-10-02" }, TODAY)).toContain("outOfOrder");
    expect(validateOutcome({ ...paid, paidAt: "2027-01-01" }, TODAY)).toContain("inFuture");
    expect(validateOutcome({ ...paid, respondedAt: "2026-02-30" }, TODAY)).toContain("badDate");
  });

  it("paid needs a positive amount, a known currency and a verification method", () => {
    const errs = validateOutcome({ ...paid, paidAmount: 0, paidCurrency: "XYZ", verificationMethod: "vibes" }, TODAY);
    expect(errs).toEqual(expect.arrayContaining(["paidAmount", "paidCurrency", "verificationMethod"]));
    expect(isVerifiedPaid({ ...paid, verificationMethod: null }, TODAY)).toBe(false);
  });

  it("first verified paid day ignores unverified outcomes", () => {
    const unverified = { ...paid, paidAt: "2026-10-10", verificationMethod: null };
    expect(firstVerifiedPaidAt([unverified, paid, { ...paid, paidAt: "2026-11-01" }], TODAY)).toBe("2026-10-20");
    expect(firstVerifiedPaidAt([unverified], TODAY)).toBeNull();
  });
});

describe("M4 -> M5 bridge", () => {
  it("feeds cohortPayout: only explicit consent counts, unverified pay does not count", () => {
    const members = Array.from({ length: 6 }, (_, i) =>
      toCohortMember(
        { id: `l${i}`, enrolledAt: "2026-09-01", consent: i === 5 ? "yes" : true },
        i < 2 ? [{ ...paid, appliedAt: "2026-09-05", hiredAt: "2026-09-10", paidAt: "2026-09-20" }] : i === 2 ? [{ ...paid, appliedAt: "2026-09-05", hiredAt: "2026-09-10", paidAt: "2026-09-20", verificationMethod: null }] : [],
        TODAY,
      ),
    );
    expect(members[5].consent).toBe(false);
    expect(members[2].firstPaidAt).toBeNull();
    const result = cohortPayout(members, TODAY);
    expect(result.size).toBe(5);
    expect(result.suppressed).toBe(false);
    expect(result.paid.d30).toBe(2);
  });

  it("a cohort with fewer than 5 consenting learners stays suppressed", () => {
    const members = Array.from({ length: 4 }, (_, i) => toCohortMember({ id: `l${i}`, enrolledAt: "2026-09-01", consent: true }, [paid], TODAY));
    expect(cohortPayout(members, TODAY).suppressed).toBe(true);
  });
});

describe("saveOutcome service", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.db.proposal.findFirst.mockResolvedValue({ id: "p1", appliedAt: new Date("2026-10-01T09:00:00Z"), outcome: null });
    mocks.db.outcome.create.mockResolvedValue({ id: "o1" });
    mocks.db.outcome.updateMany.mockResolvedValue({ count: 1 });
  });

  it("scopes the read to the authenticated user and the opportunity", async () => {
    await saveOutcome("alice", "opp", 0, { hiredAt: "2026-10-05" }, TODAY);
    expect(mocks.db.proposal.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { opportunityId: "opp", userId: "alice" } }));
  });

  it("throws notFound for another user's opportunity", async () => {
    mocks.db.proposal.findFirst.mockResolvedValue(null);
    await expect(saveOutcome("bob", "opp", 0, {}, TODAY)).rejects.toThrow("notFound");
  });

  it("refuses outcomes before the user applied", async () => {
    mocks.db.proposal.findFirst.mockResolvedValue({ id: "p1", appliedAt: null, outcome: null });
    expect(await saveOutcome("alice", "opp", 0, { hiredAt: "2026-10-05" }, TODAY)).toEqual({ ok: false, error: "notApplied" });
    expect(mocks.db.outcome.create).not.toHaveBeenCalled();
  });

  it("does not write an invalid outcome and says why", async () => {
    const r = await saveOutcome("alice", "opp", 0, { hiredAt: "2026-09-01" }, TODAY);
    expect(r).toEqual({ ok: false, error: "invalid", problems: ["outOfOrder"] });
    expect(mocks.db.outcome.create).not.toHaveBeenCalled();
  });

  it("creates the first outcome with version 1 and drops payment fields when not paid", async () => {
    expect(await saveOutcome("alice", "opp", 0, { hiredAt: "2026-10-05", paidAmount: 50 }, TODAY)).toEqual({ ok: true });
    expect(mocks.db.outcome.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ userId: "alice", proposalId: "p1", version: 1, paidAmount: null, paidAt: null, hiredAt: new Date("2026-10-05T00:00:00Z") }),
    });
  });

  it("updates with optimistic concurrency and reports a conflict on a stale version", async () => {
    mocks.db.proposal.findFirst.mockResolvedValue({ id: "p1", appliedAt: new Date("2026-10-01T09:00:00Z"), outcome: { id: "o1", version: 3 } });
    mocks.db.outcome.updateMany.mockResolvedValue({ count: 0 });
    const { appliedAt: _a, ...fields } = paid;
    expect(await saveOutcome("alice", "opp", 2, fields, TODAY)).toEqual({ ok: false, error: "conflict" });
    expect(mocks.db.outcome.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "o1", userId: "alice", version: 2 } }));
  });
});
