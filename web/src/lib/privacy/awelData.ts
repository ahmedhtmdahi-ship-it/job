/**
 * M8 (part): a learner can download, or delete, the Awel Shoghlana records about them:
 * their outcomes (M4), cohort memberships (M5) and readiness checklists. Always scoped to the signed-in user.
 * Deleting removes them from every cohort report immediately (reports are computed on read).
 */
import db from "@/lib/db";
import { consentEventRows } from "@/lib/cohorts/service";

export async function exportAwelData(userId: string) {
  const [outcomes, enrollments, fieldProgress] = await Promise.all([
    db.outcome.findMany({
      where: { userId },
      select: {
        respondedAt: true, interviewedAt: true, hiredAt: true, paidAt: true,
        paidAmount: true, paidCurrency: true, verificationMethod: true, verificationNote: true,
        createdAt: true, updatedAt: true,
        proposal: { select: { appliedAt: true, opportunity: { select: { title: true, url: true } } } },
      },
    }),
    db.cohortEnrollment.findMany({
      where: { userId },
      select: {
        consentCounted: true, consentNameSharing: true, joinedAt: true,
        cohort: { select: { name: true, startDate: true, graduationDate: true, institution: { select: { name: true } } } },
      },
    }),
    db.fieldProgress.findMany({ where: { userId }, select: { fieldId: true, checked: true, updatedAt: true } }),
  ]);
  const [portfolioEntries, portfolioProfile] = await Promise.all([
    db.portfolioEntry.findMany({ where: { userId }, select: { fieldId: true, title: true, sections: true, evidence: true, isPublic: true, createdAt: true, updatedAt: true } }),
    db.portfolioProfile.findUnique({ where: { userId }, select: { slug: true, displayName: true, isPublic: true } }),
  ]);
  const consentEvents = await db.consentEvent.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { cohortId: true, kind: true, value: true, method: true, formVersion: true, createdAt: true },
  });
  return { exportedAt: new Date().toISOString(), outcomes, cohortEnrollments: enrollments, fieldProgress, portfolioEntries, portfolioProfile, consentEvents };
}

export async function deleteAwelData(userId: string) {
  // F2: leaving every cohort is recorded as a consent withdrawal (history is kept until account deletion).
  const enrolled = await db.cohortEnrollment.findMany({ where: { userId } });
  const withdrawals = enrolled.flatMap((e) =>
    consentEventRows(userId, e.cohortId, e.id, e, { consentCounted: false, consentNameSharing: false }, "delete_data"),
  );
  const [, outcomes, enrollments, progress, entries] = await db.$transaction([
    db.consentEvent.createMany({ data: withdrawals }),
    db.outcome.deleteMany({ where: { userId } }),
    db.cohortEnrollment.deleteMany({ where: { userId } }),
    db.fieldProgress.deleteMany({ where: { userId } }),
    db.portfolioEntry.deleteMany({ where: { userId } }),
    db.portfolioProfile.deleteMany({ where: { userId } }),
  ]);
  return { outcomes: outcomes.count, cohortEnrollments: enrollments.count, fieldProgress: progress.count, portfolioEntries: entries.count };
}
