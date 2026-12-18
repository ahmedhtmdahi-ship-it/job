/**
 * E5 on a real, disposable PostgreSQL. Skipped unless TEST_DATABASE_URL is set.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("E5 full account deletion on a real database", () => {
  let db: import("@prisma/client").PrismaClient;
  const ids = { learner: "dtest-learner", owner: "dtest-owner", legacy: "dtest-legacy" };

  async function signupDefaults(userId: string) {
    const { JOB_SOURCES, CONTACT_ROLES, JOB_STATUSES, JOB_STAGES } = await import("@/lib/constants");
    await db.user.create({ data: { id: userId, name: `Fictional ${userId}`, email: `${userId}@example.test`, password: "x" } });
    await db.jobSource.createMany({ data: JOB_SOURCES.map((s) => ({ label: s.label, value: s.value, createdBy: userId })) });
    await db.contactRole.createMany({ data: CONTACT_ROLES.map((r) => ({ label: r.label, value: r.value, createdBy: userId })) });
    for (const status of JOB_STATUSES) await db.jobStatus.upsert({ where: { value: status.value }, update: {}, create: status });
    const statusRows = await db.jobStatus.findMany({ select: { id: true, value: true } });
    const byValue = new Map(statusRows.map((s) => [s.value, s.id]));
    await db.jobStageType.createMany({ data: JOB_STAGES.map((s) => ({ label: s.label, value: s.value, statusId: byValue.get(s.status)!, sortOrder: s.sortOrder, createdBy: userId })) });
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.INSTITUTION_CREATOR_EMAILS = `${ids.owner}@example.test`;
    const { PrismaClient } = await import("@prisma/client");
    db = new PrismaClient({ datasources: { db: { url } } });
    (globalThis as unknown as { prismaGlobal: unknown }).prismaGlobal = db;
    for (const id of Object.values(ids)) {
      await db.question.deleteMany({ where: { createdBy: id } });
      const del = await import("@/lib/privacy/deleteAccount");
      await db.institution.deleteMany({ where: { ownerUserId: id } });
      if (await db.user.findUnique({ where: { id } })) await del.deleteAccount(id);
    }
    for (const id of Object.values(ids)) await signupDefaults(id);
  });

  afterAll(async () => {
    if (!db) return;
    await db.question.deleteMany({ where: { createdBy: ids.legacy } });
    await db.institution.deleteMany({ where: { ownerUserId: ids.owner } });
    const { deleteAccount } = await import("@/lib/privacy/deleteAccount");
    for (const id of Object.values(ids)) if (await db.user.findUnique({ where: { id } })) await deleteAccount(id);
    await db.$disconnect();
  });

  it("deletes a pilot learner completely, refuses an institution owner, and refuses legacy content", async () => {
    const cohorts = await import("@/lib/cohorts/service");
    const outcomes = await import("@/lib/outcomes/service");
    const casestudies = await import("@/lib/casestudies/service");
    const { recordApplication } = await import("@/lib/proposals/service");
    const { deleteAccount } = await import("@/lib/privacy/deleteAccount");
    const { getFieldLibrary } = await import("@/lib/library");
    const field = getFieldLibrary().fields[0];
    const L = ids.learner;

    // the learner goes through the whole pilot flow
    const cohort = await cohorts.createCohort(ids.owner, { institutionName: "Fictional Centre", cohortName: "Pilot", startDate: "2026-11-01" });
    await cohorts.joinCohort(L, cohort.inviteCode, { counted: true, shareName: true });
    const opp = await db.opportunity.create({ data: { userId: L, sourceId: "paste", externalId: "x", canonicalUrl: "https://example.test/gig", title: "Fictional gig", description: "d", jobType: "freelance", language: "ar", skills: [] } });
    const applied = await recordApplication(L, opp.id); // creates Job + JobStage + lookups like the real flow
    expect(applied.jobId).toBeTruthy();
    await db.proposal.updateMany({ where: { opportunityId: opp.id }, data: { appliedAt: new Date("2026-11-05T09:00:00Z") } });
    expect(await outcomes.saveOutcome(L, opp.id, 0, { hiredAt: "2026-11-10", paidAt: "2026-11-20", paidAmount: 100, paidCurrency: "EGP", verificationMethod: "receipt" }, "2026-12-18")).toEqual({ ok: true });
    await db.fieldProgress.create({ data: { userId: L, fieldId: field.id, checked: ["g-field"] } });
    expect((await casestudies.saveEntry(L, { fieldId: field.id, title: "Case", sections: { problem: "p", what_i_did: "w", tools: "t", result: "r", evidence_link: "https://example.test/e" }, evidence: "" })).ok).toBe(true);
    await casestudies.getProfile(L);
    await db.aiCall.create({ data: { userId: L, feature: "field_ideas", provider: "gemini", model: "m", status: "ok", durationMs: 1 } });

    expect(await deleteAccount(ids.owner)).toEqual({ ok: false, error: "ownsInstitution" });
    await db.question.create({ data: { question: "q", createdBy: ids.legacy } });
    expect(await deleteAccount(ids.legacy)).toEqual({ ok: false, error: "legacyData", models: ["question"] });
    expect(await db.user.count({ where: { id: ids.legacy } })).toBe(1); // nothing deleted

    expect(await deleteAccount(L)).toEqual({ ok: true });
    expect(await db.user.count({ where: { id: L } })).toBe(0);
    const left = await Promise.all([
      db.outcome.count({ where: { userId: L } }),
      db.fieldProgress.count({ where: { userId: L } }),
      db.cohortEnrollment.count({ where: { userId: L } }),
      db.consentEvent.count({ where: { userId: L } }),
      db.portfolioEntry.count({ where: { userId: L } }),
      db.portfolioProfile.count({ where: { userId: L } }),
      db.proposal.count({ where: { userId: L } }),
      db.job.count({ where: { userId: L } }),
      db.aiCall.count({ where: { userId: L } }),
      db.jobSource.count({ where: { createdBy: L } }),
    ]);
    expect(left).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    // the institution's report still works and no longer counts the deleted learner
    const report = await cohorts.cohortReport(ids.owner, cohort.id, "2026-12-18");
    expect(report.enrolled).toBe(0);
  });
});
