import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: {
    institution: { findFirst: vi.fn(), create: vi.fn() },
    user: { findUnique: vi.fn() },
    cohort: { create: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn() },
    cohortEnrollment: { upsert: vi.fn(), deleteMany: vi.fn(), findUnique: vi.fn() },
    consentEvent: { createMany: vi.fn(), findMany: vi.fn() },
    $transaction: vi.fn(),
    institutionAuditLog: { create: vi.fn(), findMany: vi.fn() },
  },
}));
vi.mock("@/lib/db", () => ({ default: mocks.db }));

import { canCreateInstitution, institutionCreatorEmails } from "@/lib/cohorts/roles";
import { auditTrail, cohortReport, cohortReportCsv, consentEventRows, CONSENT_FORM_VERSION, createCohort, joinCohort, leaveCohort, newInviteCode, viewCohortReport } from "@/lib/cohorts/service";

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

  it("E1: creator allowlist is default-deny, case-insensitive and ignores junk", () => {
    expect(canCreateInstitution("a@x.org", undefined)).toBe(false);
    expect(canCreateInstitution("a@x.org", "")).toBe(false);
    expect(canCreateInstitution("A@X.org", " a@x.org , b@y.org")).toBe(true);
    expect(canCreateInstitution("", "a@x.org")).toBe(false);
    expect([...institutionCreatorEmails("not-an-email, ,c@z.io")]).toEqual(["c@z.io"]);
  });

  it("E1: createCohort is refused for accounts not on the allowlist (email read from the DB)", async () => {
    vi.stubEnv("INSTITUTION_CREATOR_EMAILS", "boss@centre.test");
    mocks.db.user.findUnique.mockResolvedValue({ email: "learner@x.test" });
    await expect(createCohort("u1", { institutionName: "X", cohortName: "A", startDate: "2026-09-01" })).rejects.toThrow("forbidden");
    expect(mocks.db.institution.create).not.toHaveBeenCalled();
    expect(mocks.db.user.findUnique).toHaveBeenCalledWith({ where: { id: "u1" }, select: { email: true } });
    vi.unstubAllEnvs();
  });

  it("E1: an allowlisted creator reuses their same-name institution", async () => {
    vi.stubEnv("INSTITUTION_CREATOR_EMAILS", "boss@centre.test");
    mocks.db.user.findUnique.mockResolvedValue({ email: "Boss@Centre.test" });
    mocks.db.institution.findFirst.mockResolvedValue({ id: "inst-existing" });
    mocks.db.cohort.create.mockResolvedValue({ id: "c1" });
    await createCohort("u1", { institutionName: "مركز", cohortName: "A", startDate: "2026-09-01" });
    expect(mocks.db.institution.create).not.toHaveBeenCalled();
    expect(mocks.db.cohort.create.mock.calls[0][0].data.institutionId).toBe("inst-existing");
    vi.unstubAllEnvs();
  });

  it("createCohort refuses an institution the user does not own", async () => {
    vi.stubEnv("INSTITUTION_CREATOR_EMAILS", "bob@x.test");
    mocks.db.user.findUnique.mockResolvedValue({ email: "bob@x.test" });
    mocks.db.institution.findFirst.mockResolvedValue(null);
    await expect(createCohort("bob", { institutionId: "inst", cohortName: "A", startDate: "2026-09-01" })).rejects.toThrow("notFound");
    expect(mocks.db.institution.findFirst).toHaveBeenCalledWith({ where: { id: "inst", ownerUserId: "bob" } });
    await expect(createCohort("bob", { institutionName: "X", cohortName: "A", startDate: "1/9/2026" })).rejects.toThrow("badDate");
    vi.unstubAllEnvs();
  });

  it("joinCohort: privacy by default, and sharing a name implies being counted", async () => {
    mocks.db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(mocks.db));
    mocks.db.cohortEnrollment.findUnique.mockResolvedValue(null);
    mocks.db.cohortEnrollment.upsert.mockResolvedValue({ id: "en1" });
    mocks.db.cohort.findUnique.mockResolvedValue({ id: "c1" });
    await joinCohort("alice", " abcd ", { counted: false, shareName: true });
    expect(mocks.db.cohort.findUnique).toHaveBeenCalledWith({ where: { inviteCode: "ABCD" } });
    expect(mocks.db.cohortEnrollment.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: { cohortId: "c1", userId: "alice", consentCounted: true, consentNameSharing: true },
    }));
    // F2: first join logs both consents
    expect(mocks.db.consentEvent.createMany.mock.calls[0][0].data.map((r: { kind: string; value: boolean; method: string }) => [r.kind, r.value, r.method])).toEqual([
      ["counted", true, "join"],
      ["nameSharing", true, "join"],
    ]);
  });

  it("cohortReport is owner-scoped and returns counts, never amounts", async () => {
    mocks.db.cohort.findFirst.mockResolvedValue({
      id: "c1", institutionId: "i1", name: "Cohort", startDate: new Date("2026-09-01T00:00:00Z"), graduationDate: null, institution: { name: "Inst" },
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
    // learners 1 and 2 applied, were hired and verified paid; learner 6 is not counted
    expect(r.funnel).toEqual({ applied: 2, responded: 2, interviewed: 2, hired: 2, paid: 2 }); // "reached this stage or a later one"
    expect(JSON.stringify(r)).not.toContain("500");
  });

  it("suppresses everything, names included, under 5 counted learners", async () => {
    mocks.db.cohort.findFirst.mockResolvedValue({
      id: "c1", institutionId: "i1", name: "Cohort", startDate: new Date("2026-09-01T00:00:00Z"), graduationDate: null, institution: { name: "Inst" },
      enrollments: [enrollment(1, true, true, [paidProposal("2026-09-20")]), enrollment(2, true, true)],
    });
    const r = await cohortReport("owner", "c1", "2026-12-18");
    expect(r.payout.suppressed).toBe(true);
    expect(r.payout.paid).toEqual({ d30: null, d60: null, d90: null });
    expect(r.roster).toEqual([]);
    expect(r.funnel).toBeNull();
  });

  it("funnel is cumulative, ignores rule-breaking outcomes and counts only consenting learners", async () => {
    const applied = { appliedAt: new Date("2026-09-02T10:00:00Z"), outcome: null };
    const interviewed = { appliedAt: new Date("2026-09-02T10:00:00Z"), outcome: { respondedAt: new Date("2026-09-04T00:00:00Z"), interviewedAt: new Date("2026-09-06T00:00:00Z"), hiredAt: null, paidAt: null, paidAmount: null, paidCurrency: null, verificationMethod: null } };
    const badPaid = { appliedAt: new Date("2026-09-02T10:00:00Z"), outcome: { respondedAt: null, interviewedAt: null, hiredAt: null, paidAt: new Date("2026-08-01T00:00:00Z"), paidAmount: 5, paidCurrency: "EGP", verificationMethod: "receipt" } };
    mocks.db.cohort.findFirst.mockResolvedValue({
      id: "c1", institutionId: "i1", name: "Cohort", startDate: new Date("2026-09-01T00:00:00Z"), graduationDate: null, institution: { name: "Inst" },
      enrollments: [
        enrollment(1, true, false, [paidProposal("2026-09-20")]),
        enrollment(2, true, false, [interviewed, applied]),
        enrollment(3, true, false, [applied]),
        enrollment(4, true, false, [badPaid]),
        enrollment(5, true, false),
        enrollment(6, false, false, [paidProposal("2026-09-20")]),
      ],
    });
    const r = await cohortReport("owner", "c1", "2026-12-18");
    expect(r.funnel).toEqual({ applied: 3, responded: 2, interviewed: 2, hired: 1, paid: 1 });
  });

  it("F1: windows count from the cohort start — a payment during a 6-week pilot counts", async () => {
    // pilot started 2026-11-01, still running (no end date); learner 1 paid on day 19, learner 2 exactly on day 30
    const during = (paidAt: string) => ({
      appliedAt: new Date("2026-11-03T10:00:00Z"),
      outcome: { respondedAt: null, interviewedAt: null, hiredAt: new Date("2026-11-05T00:00:00Z"), paidAt: new Date(`${paidAt}T00:00:00Z`), paidAmount: 100, paidCurrency: "EGP", verificationMethod: "receipt" },
    });
    mocks.db.cohort.findFirst.mockResolvedValue({
      id: "c2", institutionId: "i1", name: "Pilot", startDate: new Date("2026-11-01T00:00:00Z"), graduationDate: null, institution: { name: "Inst" },
      enrollments: [
        enrollment(1, true, false, [during("2026-11-20")]),
        enrollment(2, true, false, [during("2026-12-01")]), // day 30 exactly
        enrollment(3, true, false, [during("2026-12-02")]), // day 31: outside the 30-day window
        enrollment(4, true, false),
        enrollment(5, true, false),
      ],
    });
    const r = await cohortReport("owner", "c2", "2026-12-18"); // day 47
    expect(r.startDate).toBe("2026-11-01");
    expect(r.graduationDate).toBeNull();
    expect(r.payout.eligible).toEqual({ d30: 5, d60: 0, d90: 0 });
    expect(r.payout.paid.d30).toBe(2);
    expect(r.payout.rate.d60).toBeNull(); // not available yet, not zero
  });

  it("F1: createCohort needs a start date; the end date is optional but cannot be before the start", async () => {
    vi.stubEnv("INSTITUTION_CREATOR_EMAILS", "boss@centre.test");
    mocks.db.user.findUnique.mockResolvedValue({ email: "boss@centre.test" });
    mocks.db.institution.findFirst.mockResolvedValue({ id: "i1" });
    mocks.db.cohort.create.mockResolvedValue({ id: "c1" });
    await createCohort("u1", { institutionName: "X", cohortName: "A", startDate: "2026-11-01" });
    expect(mocks.db.cohort.create.mock.calls[0][0].data).toMatchObject({ startDate: new Date("2026-11-01T00:00:00Z"), graduationDate: null });
    await expect(createCohort("u1", { institutionName: "X", cohortName: "A", startDate: "2026-11-01", graduationDate: "2026-10-01" })).rejects.toThrow("badDate");
    vi.unstubAllEnvs();
  });

  it("F2: consentEventRows logs only new or changed values, with the form version", () => {
    const before = { consentCounted: true, consentNameSharing: false };
    expect(consentEventRows("u", "c", "e", before, before, "update")).toEqual([]);
    const rows = consentEventRows("u", "c", "e", before, { consentCounted: true, consentNameSharing: true }, "update");
    expect(rows).toEqual([{ userId: "u", cohortId: "c", enrollmentId: "e", kind: "nameSharing", value: true, method: "update", formVersion: CONSENT_FORM_VERSION }]);
  });

  it("F2: leaving logs withdrawals for consents that were on, then removes the enrollment", async () => {
    mocks.db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(mocks.db));
    mocks.db.cohortEnrollment.findUnique.mockResolvedValue({ id: "en1", consentCounted: true, consentNameSharing: false });
    mocks.db.cohortEnrollment.deleteMany.mockResolvedValue({ count: 1 });
    await leaveCohort("alice", "c1");
    expect(mocks.db.consentEvent.createMany.mock.calls[0][0].data.map((r: { kind: string; value: boolean; method: string }) => [r.kind, r.value, r.method])).toEqual([["counted", false, "leave"]]);
    expect(mocks.db.cohortEnrollment.deleteMany).toHaveBeenCalledWith({ where: { cohortId: "c1", userId: "alice" } });
  });

  it("another user's cohort is notFound", async () => {
    mocks.db.cohort.findFirst.mockResolvedValue(null);
    await expect(cohortReport("mallory", "c1", "2026-12-18")).rejects.toThrow("notFound");
  });

  it("viewCohortReport writes counts (not learner data) to the audit log", async () => {
    mocks.db.cohort.findFirst.mockResolvedValue({
      id: "c1", institutionId: "i1", name: "Cohort", startDate: new Date("2026-09-01T00:00:00Z"), graduationDate: null, institution: { name: "Inst" },
      enrollments: [1, 2, 3, 4, 5].map((i) => enrollment(i, true, i === 1, i === 1 ? [paidProposal("2026-09-20")] : [])),
    });
    await viewCohortReport("owner", "c1", "2026-12-18", "export_csv");
    expect(mocks.db.institutionAuditLog.create).toHaveBeenCalledWith({
      data: { institutionId: "i1", cohortId: "c1", actorUserId: "owner", action: "export_csv", suppressed: false, countedLearners: 5, namesShown: 1 },
    });
  });

  it("auditTrail is owner-scoped", async () => {
    mocks.db.institutionAuditLog.findMany.mockResolvedValue([]);
    await auditTrail("owner", "c1");
    expect(mocks.db.institutionAuditLog.findMany.mock.calls[0][0].where).toEqual({ cohortId: "c1", institution: { ownerUserId: "owner" } });
  });
});

describe("funder CSV export", () => {
  const base = {
    cohortId: "c1", institutionId: "i1", cohortName: "=HYPERLINK(\"x\")", institutionName: "مركز \"تجريبي\"",
    startDate: "2026-09-01", graduationDate: null, asOf: "2026-12-18", enrolled: 6,
    roster: [{ name: "Learner 1", stage: "paid" as const }],
  };

  it("exports counts and rates only, quoted, with formula injection neutralised", () => {
    const csv = cohortReportCsv({
      ...base,
      payout: { size: 5, suppressed: false, eligible: { d30: 5, d60: 5, d90: 5 }, paid: { d30: 1, d60: 2, d90: 2 }, rate: { d30: 0.2, d60: 0.4, d90: 0.4 } },
      funnel: { applied: 4, responded: 3, interviewed: 2, hired: 2, paid: 2 },
    });
    expect(csv).toContain('"hired","2"');
    expect(csv).toContain('"30","5","1","0.2"');
    expect(csv).toContain('"cohort","\'=HYPERLINK(""x"")"');
    expect(csv).toContain('"institution","مركز ""تجريبي"""');
    expect(csv).not.toContain("Learner 1");
  });

  it("suppressed cohorts export no numbers per window", () => {
    const csv = cohortReportCsv({
      ...base,
      roster: [],
      payout: { size: 3, suppressed: true, eligible: { d30: 3, d60: 3, d90: 3 }, paid: { d30: null, d60: null, d90: null }, rate: { d30: null, d60: null, d90: null } },
      funnel: null,
    });
    expect(csv).toContain('"applied","SUPPRESSED (n<5)"');
    expect(csv).toContain('"30","SUPPRESSED (n<5)","SUPPRESSED (n<5)","SUPPRESSED (n<5)"');
    expect(csv.split("\r\n").filter((l) => l.startsWith('"60"'))[0]).not.toMatch(/"3"/);
  });
});
