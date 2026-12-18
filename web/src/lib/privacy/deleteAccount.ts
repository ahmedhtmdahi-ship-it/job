/**
 * E5: full account deletion.
 *
 * Deleted (explicitly or by cascade from the User row):
 *   Awel models: Outcome, FieldProgress, CohortEnrollment, ConsentEvent, PortfolioEntry, PortfolioProfile;
 *   proposals/opportunities: Opportunity, Proposal, ProposalPriceFloor, SourceRun, OpportunityPreference;
 *   ChatConversation, McpAccessToken, AiCall usage rows;
 *   the tracker rows the pilot flow creates: Job (with JobStage, JobContact, Note by cascade), Activity, Task,
 *   Notification, and the per-user lookups created at sign-up or by "I applied" (JobSource, ContactRole,
 *   JobStageType, JobTitle, Company, Location, ActivityType, Tag), UserSettings, ApiKey.
 *
 * NOT covered (refused, nothing deleted): legacy JobSync content with deep restrict chains —
 *   Profile (resumes, sections, skills, cover letters), Contact, Question, Automation.
 *   The learner gets the list and can remove those first in the app, or ask an admin.
 */
import db from "@/lib/db";

export const NOT_COVERED = [
  ["profile", "userId"],
  ["contact", "createdBy"],
  ["question", "createdBy"],
  ["automation", "userId"],
] as const;

type Counter = { count: (args: { where: Record<string, string> }) => Promise<number> };

export async function uncoveredDataFor(userId: string): Promise<string[]> {
  const client = db as unknown as Record<string, Counter>;
  const counts = await Promise.all(
    NOT_COVERED.map(async ([model, key]) => [model, await client[model].count({ where: { [key]: userId } })] as const),
  );
  return counts.filter(([, n]) => n > 0).map(([m]) => m);
}

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; error: "ownsInstitution" }
  | { ok: false; error: "legacyData"; models: string[] };

export async function deleteAccount(userId: string): Promise<DeleteAccountResult> {
  // An institution's cohorts hold other learners' memberships; it must be handed over or closed first.
  const owned = await db.institution.count({ where: { ownerUserId: userId } });
  if (owned > 0) return { ok: false, error: "ownsInstitution" };
  const uncovered = await uncoveredDataFor(userId);
  if (uncovered.length) return { ok: false, error: "legacyData", models: uncovered };
  // Order matters: children before the lookups they restrict. One transaction: all or nothing.
  await db.$transaction([
    db.aiCall.deleteMany({ where: { userId } }),
    db.job.deleteMany({ where: { userId } }),
    db.activity.deleteMany({ where: { userId } }),
    db.task.deleteMany({ where: { userId } }),
    db.notification.deleteMany({ where: { userId } }),
    db.note.deleteMany({ where: { userId } }),
    db.jobStageType.deleteMany({ where: { createdBy: userId } }),
    db.jobTitle.deleteMany({ where: { createdBy: userId } }),
    db.company.deleteMany({ where: { createdBy: userId } }),
    db.location.deleteMany({ where: { createdBy: userId } }),
    db.jobSource.deleteMany({ where: { createdBy: userId } }),
    db.activityType.deleteMany({ where: { createdBy: userId } }),
    db.contactRole.deleteMany({ where: { createdBy: userId } }),
    db.tag.deleteMany({ where: { createdBy: userId } }),
    db.userSettings.deleteMany({ where: { userId } }),
    db.apiKey.deleteMany({ where: { userId } }),
    db.user.delete({ where: { id: userId } }),
  ]);
  return { ok: true };
}
