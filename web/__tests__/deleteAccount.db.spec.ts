/**
 * E5 on a real, disposable PostgreSQL. Skipped unless TEST_DATABASE_URL is set.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("E5 + D1 full account deletion on a real database", () => {
  let db: import("@prisma/client").PrismaClient;
  const ids = { learner: "dtest-learner", owner: "dtest-owner" };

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
    await db.institution.deleteMany({ where: { ownerUserId: ids.owner } });
    const { deleteAccount } = await import("@/lib/privacy/deleteAccount");
    for (const id of Object.values(ids)) if (await db.user.findUnique({ where: { id } })) await deleteAccount(id);
    await db.$disconnect();
  });

  it("deletes a pilot learner with legacy JobSync content completely, in one transaction; refuses an institution owner", async () => {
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

    // D1: the learner also has every kind of legacy JobSync content
    const tag = await db.tag.create({ data: { label: "Excel", value: "excel", createdBy: L } });
    const company = await db.company.create({ data: { label: "Fictional Co", value: "fictional-co", createdBy: L } });
    const jobTitle = await db.jobTitle.create({ data: { label: "Data entry", value: "data-entry", createdBy: L } });
    const location = await db.location.create({ data: { label: "Assiut", value: "assiut", createdBy: L } });
    const profile = await db.profile.create({ data: { userId: L } });
    const file = await db.file.create({ data: { fileName: "cv.pdf", filePath: "/nonexistent/outside-resumes-dir/cv.pdf", fileType: "pdf" } });
    const resume = await db.resume.create({ data: { profileId: profile.id, title: "CV", FileId: file.id } });
    await db.user.update({ where: { id: L }, data: { defaultResumeId: resume.id } });
    await db.contactInfo.create({ data: { resumeId: resume.id, firstName: "F", lastName: "L", headline: "h", email: "f@example.test", phone: "0" } });
    const summary = await db.summary.create({ data: { content: "s" } });
    const secA = await db.resumeSection.create({ data: { resumeId: resume.id, sectionTitle: "Summary", sectionType: "summary", summaryId: summary.id } });
    const secB = await db.resumeSection.create({ data: { resumeId: resume.id, sectionTitle: "Experience", sectionType: "experience" } });
    await db.workExperience.create({ data: { companyId: company.id, jobTitleId: jobTitle.id, locationId: location.id, startDate: new Date("2025-01-01"), description: "d", resumeSectionId: secB.id } });
    await db.education.create({ data: { institution: "Uni", degree: "BA", fieldOfStudy: "Law", startDate: new Date("2020-01-01"), locationId: location.id, resumeSectionId: secB.id } });
    await db.licenseOrCertification.create({ data: { title: "Cert", organization: "Org", resumeSectionId: secB.id } });
    await db.otherSection.create({ data: { title: "Other", content: "c", resumeSectionId: secB.id } });
    await db.skill.create({ data: { tagId: tag.id, resumeSectionId: secB.id } });
    void secA;
    await db.coverLetter.create({ data: { profileId: profile.id, title: "CL", content: "c" } });
    const role = await db.contactRole.findFirstOrThrow({ where: { createdBy: L } });
    const contact = await db.contact.create({ data: { name: "Fictional contact", createdBy: L, companyId: company.id, locationId: location.id, roleId: role.id } });
    await db.jobContact.create({ data: { jobId: applied.jobId!, contactId: contact.id, roleId: role.id } });
    await db.note.create({ data: { jobId: applied.jobId!, userId: L, content: "n" } });
    await db.question.create({ data: { question: "q", createdBy: L, tags: { connect: [{ id: tag.id }] } } });
    const automation = await db.automation.create({ data: { userId: L, name: "a", jobBoard: "jsearch", keywords: "k", location: "l", resumeId: resume.id, scheduleHour: 9 } });
    await db.automationRun.create({ data: { automationId: automation.id } });
    await db.notification.create({ data: { userId: L, automationId: automation.id, kind: "run", payload: "{}" } });
    const activityType = await db.activityType.create({ data: { label: "Study", value: "study", createdBy: L } });
    const task = await db.task.create({ data: { userId: L, title: "t", activityTypeId: activityType.id } });
    await db.activity.create({ data: { userId: L, activityName: "a", startTime: new Date(), activityTypeId: activityType.id, taskId: task.id } });
    await db.userSettings.create({ data: { userId: L } as never });

    expect(await deleteAccount(L)).toEqual({ ok: true, filesRemoved: 0 }); // file path outside the resumes dir is never unlinked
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
      db.profile.count({ where: { userId: L } }),
      db.resume.count({ where: { id: resume.id } }),
      db.file.count({ where: { id: file.id } }),
      db.resumeSection.count({ where: { resumeId: resume.id } }),
      db.summary.count({ where: { id: summary.id } }),
      db.workExperience.count({ where: { companyId: company.id } }),
      db.education.count({ where: { locationId: location.id } }),
      db.licenseOrCertification.count({ where: { title: "Cert", organization: "Org" } }),
      db.otherSection.count({ where: { title: "Other", content: "c" } }),
      db.skill.count({ where: { tagId: tag.id } }),
      db.coverLetter.count({ where: { profileId: profile.id } }),
      db.contact.count({ where: { createdBy: L } }),
      db.jobContact.count({ where: { contactId: contact.id } }),
      db.note.count({ where: { userId: L } }),
      db.question.count({ where: { createdBy: L } }),
      db.automation.count({ where: { userId: L } }),
      db.automationRun.count({ where: { automationId: automation.id } }),
      db.notification.count({ where: { userId: L } }),
      db.activity.count({ where: { userId: L } }),
      db.task.count({ where: { userId: L } }),
      db.activityType.count({ where: { createdBy: L } }),
      db.tag.count({ where: { createdBy: L } }),
      db.company.count({ where: { createdBy: L } }),
      db.jobTitle.count({ where: { createdBy: L } }),
      db.location.count({ where: { createdBy: L } }),
      db.contactRole.count({ where: { createdBy: L } }),
      db.jobStageType.count({ where: { createdBy: L } }),
      db.userSettings.count({ where: { userId: L } }),
      db.jobStage.count({ where: { jobId: applied.jobId! } }),
    ]);
    expect(left).toEqual(left.map(() => 0));
    expect(left.length).toBe(39);
    // the institution's report still works and no longer counts the deleted learner
    const report = await cohorts.cohortReport(ids.owner, cohort.id, "2026-12-18");
    expect(report.enrolled).toBe(0);
  });
});
