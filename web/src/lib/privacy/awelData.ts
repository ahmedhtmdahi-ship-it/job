/**
 * M8 (part): a learner can download, or delete, the Awel Shoghlana records about them:
 * their outcomes (M4) and cohort memberships (M5). Always scoped to the signed-in user.
 * Deleting removes them from every cohort report immediately (reports are computed on read).
 */
import db from "@/lib/db";

export async function exportAwelData(userId: string) {
  const [outcomes, enrollments] = await Promise.all([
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
        cohort: { select: { name: true, graduationDate: true, institution: { select: { name: true } } } },
      },
    }),
  ]);
  return { exportedAt: new Date().toISOString(), outcomes, cohortEnrollments: enrollments };
}

export async function deleteAwelData(userId: string) {
  const [outcomes, enrollments] = await db.$transaction([
    db.outcome.deleteMany({ where: { userId } }),
    db.cohortEnrollment.deleteMany({ where: { userId } }),
  ]);
  return { outcomes: outcomes.count, cohortEnrollments: enrollments.count };
}
