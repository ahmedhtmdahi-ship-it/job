/**
 * Integration test against a real, disposable PostgreSQL with all migrations applied.
 * Skipped unless TEST_DATABASE_URL is set, e.g.
 *   TEST_DATABASE_URL=postgresql://jobtest:jobtest@localhost:5432/jobtest npx vitest run __tests__/cohorts.db.spec.ts
 * It creates and deletes its own fictional rows (ids prefixed "itest-").
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("M4 + M5 on a real database", () => {
  let db: import("@prisma/client").PrismaClient;
  let service: typeof import("@/lib/cohorts/service");
  let outcomes: typeof import("@/lib/outcomes/service");
  let privacy: typeof import("@/lib/privacy/awelData");
  const users = Array.from({ length: 6 }, (_, i) => `itest-u${i}`);

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.INSTITUTION_CREATOR_EMAILS = "itest-u5@example.test";
    const { PrismaClient } = await import("@prisma/client");
    db = new PrismaClient({ datasources: { db: { url } } });
    (globalThis as unknown as { prismaGlobal: unknown }).prismaGlobal = db;
    service = await import("@/lib/cohorts/service");
    outcomes = await import("@/lib/outcomes/service");
    privacy = await import("@/lib/privacy/awelData");
    await db.user.deleteMany({ where: { id: { startsWith: "itest-" } } });
    for (const id of users) {
      await db.user.create({ data: { id, name: `Fictional ${id}`, email: `${id}@example.test`, password: "x" } });
      await db.opportunity.create({ data: { id: `itest-o-${id}`, userId: id, sourceId: "paste", externalId: id, canonicalUrl: `https://example.test/${id}`, title: "t", description: "d", jobType: "freelance", language: "ar", skills: [] } });
      await db.proposal.create({ data: { id: `itest-p-${id}`, userId: id, opportunityId: `itest-o-${id}`, language: "ar", risks: [], platform: "paste", appliedAt: new Date("2026-09-05T10:00:00Z") } });
    }
  });

  afterAll(async () => {
    if (!db) return;
    await db.user.deleteMany({ where: { id: { startsWith: "itest-" } } });
    await db.$disconnect();
  });

  it("outcomes are saved through the rules, the DB rejects a paid row without proof, and the cohort report counts only consenting verified payers", async () => {
    // learners 0 and 1 get a verified first payment; learner 2 records an invalid one (refused)
    expect(await outcomes.saveOutcome(users[0], `itest-o-${users[0]}`, 0, { hiredAt: "2026-09-10", paidAt: "2026-09-20", paidAmount: 300, paidCurrency: "EGP", verificationMethod: "receipt" }, "2026-12-18")).toEqual({ ok: true });
    expect(await outcomes.saveOutcome(users[1], `itest-o-${users[1]}`, 0, { paidAt: "2026-10-25", paidAmount: 50, paidCurrency: "USD", verificationMethod: "platform_record" }, "2026-12-18")).toEqual({ ok: true });
    expect((await outcomes.saveOutcome(users[2], `itest-o-${users[2]}`, 0, { paidAt: "2026-09-01" }, "2026-12-18")).ok).toBe(false);
    // stale version is a conflict, not an overwrite
    expect(await outcomes.saveOutcome(users[0], `itest-o-${users[0]}`, 0, { hiredAt: "2026-09-10" }, "2026-12-18")).toEqual({ ok: false, error: "conflict" });
    // database CHECK is a second line of defence
    await expect(db.outcome.create({ data: { userId: users[3], proposalId: `itest-p-${users[3]}`, paidAt: new Date() } })).rejects.toThrow();

    await expect(service.createCohort(users[0], { institutionName: "X", cohortName: "Y", startDate: "2026-09-01" })).rejects.toThrow("forbidden");
    const cohort = await service.createCohort(users[5], { institutionName: "Fictional Centre", cohortName: "Fictional cohort", startDate: "2026-09-01" });
    for (let i = 0; i < 5; i++) await service.joinCohort(users[i], cohort.inviteCode, { counted: true, shareName: i === 0 });
    await service.joinCohort(users[5], cohort.inviteCode, { counted: false, shareName: false });

    const report = await service.cohortReport(users[5], cohort.id, "2026-12-18");
    expect(report.enrolled).toBe(6);
    expect(report.payout.size).toBe(5);
    expect(report.payout.paid).toEqual({ d30: 1, d60: 2, d90: 2 });
    expect(report.roster).toEqual([{ name: `Fictional ${users[0]}`, stage: "paid" }]);
    // all 5 counted learners applied (seeded); 2 have verified pay; learner 2's invalid payment was refused
    expect(report.funnel).toEqual({ applied: 5, responded: 2, interviewed: 2, hired: 2, paid: 2 });
    await expect(service.cohortReport(users[1], cohort.id, "2026-12-18")).rejects.toThrow("notFound");

    // E6: viewing writes an audit row with counts only; the DB refuses "names shown" on a suppressed report
    await service.viewCohortReport(users[5], cohort.id, "2026-12-18");
    const logs = await db.institutionAuditLog.findMany({ where: { cohortId: cohort.id } });
    expect(logs.map((l) => [l.action, l.suppressed, l.countedLearners, l.namesShown])).toEqual([["view_report", false, 5, 1]]);
    await expect(db.institutionAuditLog.create({ data: { institutionId: logs[0].institutionId, cohortId: cohort.id, actorUserId: users[5], action: "view_report", suppressed: true, countedLearners: 3, namesShown: 1 } })).rejects.toThrow();
    await expect(db.institutionAuditLog.create({ data: { institutionId: logs[0].institutionId, cohortId: cohort.id, actorUserId: users[5], action: "delete_everything", suppressed: false, countedLearners: 5, namesShown: 0 } })).rejects.toThrow();

    // a learner leaving drops the cohort under the threshold => everything is suppressed
    await service.leaveCohort(users[4], cohort.id);
    const after = await service.cohortReport(users[5], cohort.id, "2026-12-18");
    expect(after.payout.suppressed).toBe(true);
    expect(after.roster).toEqual([]);

    // F2: consent history is append-only and survives leaving / deleting data
    const events = await db.consentEvent.findMany({ where: { userId: users[0] }, orderBy: { createdAt: "asc" } });
    expect(events.map((e) => [e.kind, e.value, e.method])).toEqual([["counted", true, "join"], ["nameSharing", true, "join"]]);
    await expect(db.consentEvent.update({ where: { id: events[0].id }, data: { value: false } })).rejects.toThrow(/append-only/);
    const leftEvents = await db.consentEvent.findMany({ where: { userId: users[4], method: "leave" } });
    expect(leftEvents.map((e) => [e.kind, e.value])).toEqual([["counted", false]]);

    // a learner downloads, then deletes, their records
    const exported = await privacy.exportAwelData(users[0]);
    expect(exported.outcomes).toHaveLength(1);
    expect(exported.cohortEnrollments).toHaveLength(1);
    expect(await privacy.deleteAwelData(users[0])).toEqual({ outcomes: 1, cohortEnrollments: 1, fieldProgress: 0, portfolioEntries: 0 });
    expect(await db.outcome.count({ where: { userId: users[0] } })).toBe(0);
    expect(await db.outcome.count({ where: { userId: users[1] } })).toBe(1);
    expect(exported.consentEvents.length).toBe(2);
    const afterDelete = await db.consentEvent.findMany({ where: { userId: users[0] }, orderBy: { createdAt: "asc" } });
    expect(afterDelete.map((e) => [e.kind, e.value, e.method])).toEqual([["counted", true, "join"], ["nameSharing", true, "join"], ["counted", false, "delete_data"], ["nameSharing", false, "delete_data"]]);
  });
});
