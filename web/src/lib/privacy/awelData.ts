/**
 * M8 (part): a learner can download, or delete, the Awel Shoghlana records about them:
 * their outcomes (M4), cohort memberships (M5) and readiness checklists. Always scoped to the signed-in user.
 * Deleting removes them from every cohort report immediately (reports are computed on read).
 */
import db from "@/lib/db";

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
  return { exportedAt: new Date().toISOString(), outcomes, cohortEnrollments: enrollments, fieldProgress };
}

export async function deleteAwelData(userId: string) {
  const [outcomes, enrollments, progress] = await db.$transaction([
    db.outcome.deleteMany({ where: { userId } }),
    db.cohortEnrollment.deleteMany({ where: { userId } }),
    db.fieldProgress.deleteMany({ where: { userId } }),
  ]);
  return { outcomes: outcomes.count, cohortEnrollments: enrollments.count, fieldProgress: progress.count };
}
