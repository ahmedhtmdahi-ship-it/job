/**
 * E5 + D1: full account deletion, in ONE database transaction (all or nothing).
 *
 * Deleted (explicitly, children before the rows they restrict, or by cascade from the User row):
 *   - Awel models: Outcome, FieldProgress, CohortEnrollment, ConsentEvent, PortfolioEntry, PortfolioProfile;
 *   - proposals/opportunities: Opportunity, Proposal, ProposalPriceFloor, SourceRun, OpportunityPreference;
 *   - ChatConversation, McpAccessToken, AiCall usage rows;
 *   - JobSync tracker: Job (+ JobStage, JobContact, JobStageInterviewer, JobStagePrepQuestion, Note by cascade),
 *     Activity, Task, Notification, Automation (+ AutomationRun by cascade), Contact, Question (+ its tag links);
 *   - JobSync profile: Profile, Resume, ResumeSection, Summary, ContactInfo, WorkExperience, Education,
 *     LicenseOrCertification, OtherSection, Skill, CoverLetter, and the File rows of the user's resumes;
 *   - per-user lookups: JobStageType, JobTitle, Company, Location, JobSource, ActivityType, ContactRole, Tag;
 *   - UserSettings, ApiKey.
 * After the commit, uploaded resume files are removed from disk (only paths inside the resumes directory).
 * Refused only for institution owners: their cohorts hold other learners' memberships.
 */
import fs from "fs/promises";
import db from "@/lib/db";
import { isResumeFilePath } from "@/lib/resumeFiles";

export type DeleteAccountResult = { ok: true; filesRemoved: number } | { ok: false; error: "ownsInstitution" };

export async function deleteAccount(userId: string): Promise<DeleteAccountResult> {
  const owned = await db.institution.count({ where: { ownerUserId: userId } });
  if (owned > 0) return { ok: false, error: "ownsInstitution" };

  const filePaths = await db.$transaction(
    async (tx) => {
      // ids of the JobSync profile tree, read inside the transaction
      const profiles = await tx.profile.findMany({ where: { userId }, select: { id: true } });
      const profileIds = profiles.map((p) => p.id);
      const resumes = await tx.resume.findMany({ where: { profileId: { in: profileIds } }, select: { id: true, FileId: true } });
      const resumeIds = resumes.map((r) => r.id);
      const fileIds = resumes.map((r) => r.FileId).filter((x): x is string => !!x);
      const files = await tx.file.findMany({ where: { id: { in: fileIds } }, select: { filePath: true } });
      const sections = await tx.resumeSection.findMany({ where: { resumeId: { in: resumeIds } }, select: { id: true, summaryId: true } });
      const sectionIds = sections.map((s) => s.id);
      const summaryIds = sections.map((s) => s.summaryId).filter((x): x is string => !!x);

      await tx.aiCall.deleteMany({ where: { userId } });
      // tracker content (Job cascades stages, contacts links, interviewers, prep-question links, notes)
      await tx.job.deleteMany({ where: { userId } });
      await tx.activity.deleteMany({ where: { userId } });
      await tx.task.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.note.deleteMany({ where: { userId } });
      await tx.automation.deleteMany({ where: { userId } }); // AutomationRun cascades
      await tx.contact.deleteMany({ where: { createdBy: userId } });
      await tx.question.deleteMany({ where: { createdBy: userId } });
      // profile tree, leaves first
      await tx.skill.deleteMany({ where: { resumeSectionId: { in: sectionIds } } });
      await tx.workExperience.deleteMany({ where: { resumeSectionId: { in: sectionIds } } });
      await tx.education.deleteMany({ where: { resumeSectionId: { in: sectionIds } } });
      await tx.licenseOrCertification.deleteMany({ where: { resumeSectionId: { in: sectionIds } } });
      await tx.otherSection.deleteMany({ where: { resumeSectionId: { in: sectionIds } } });
      await tx.resumeSection.deleteMany({ where: { id: { in: sectionIds } } });
      await tx.summary.deleteMany({ where: { id: { in: summaryIds } } });
      await tx.contactInfo.deleteMany({ where: { resumeId: { in: resumeIds } } });
      await tx.user.updateMany({ where: { id: userId }, data: { defaultResumeId: null } });
      await tx.resume.deleteMany({ where: { id: { in: resumeIds } } });
      await tx.file.deleteMany({ where: { id: { in: fileIds } } });
      await tx.coverLetter.deleteMany({ where: { profileId: { in: profileIds } } });
      await tx.profile.deleteMany({ where: { id: { in: profileIds } } });
      // per-user lookups (nothing of this user references them any more)
      await tx.jobStageType.deleteMany({ where: { createdBy: userId } });
      await tx.jobTitle.deleteMany({ where: { createdBy: userId } });
      await tx.company.deleteMany({ where: { createdBy: userId } });
      await tx.location.deleteMany({ where: { createdBy: userId } });
      await tx.jobSource.deleteMany({ where: { createdBy: userId } });
      await tx.activityType.deleteMany({ where: { createdBy: userId } });
      await tx.contactRole.deleteMany({ where: { createdBy: userId } });
      await tx.tag.deleteMany({ where: { createdBy: userId } });
      await tx.userSettings.deleteMany({ where: { userId } });
      await tx.apiKey.deleteMany({ where: { userId } });
      // Awel models, proposals, opportunities, chat, MCP tokens: cascade with the user row
      await tx.user.delete({ where: { id: userId } });
      return files.map((f) => f.filePath);
    },
    { timeout: 30000, maxWait: 10000 },
  );

  let filesRemoved = 0;
  for (const p of filePaths) {
    if (!isResumeFilePath(p)) continue;
    try {
      await fs.unlink(p);
      filesRemoved += 1;
    } catch {
      // already gone: nothing to do
    }
  }
  return { ok: true, filesRemoved };
}
