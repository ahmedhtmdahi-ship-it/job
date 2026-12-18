/**
 * M5 with real data: institutions create cohorts, learners join with an invite code and
 * choose what to share, and the institution gets counts only (30/60/90-day verified first pay).
 *
 * Privacy rules (blueprint "Privacy-by-Default"):
 * - a learner is counted only with consentCounted = true (default false);
 * - names appear only with consentNameSharing = true, and never when the cohort is suppressed;
 * - fewer than MIN_COHORT counted learners => every number is suppressed;
 * - payment amounts never leave the learner's own records.
 */
import { randomBytes } from "crypto";
import { canCreateInstitution } from "./roles";
import db from "@/lib/db";
import { cohortPayout, type CohortPayout } from "@/lib/metrics/cohort";
import { isVerifiedPaid, OUTCOME_STAGES, toCohortMember, toIsoDay, validateOutcome, type OutcomeInput, type OutcomeStage } from "@/lib/outcomes/lifecycle";

export const MIN_COHORT = 5;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function newInviteCode(): string {
  // 10 chars from an unambiguous alphabet
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(10);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export async function createCohort(
  ownerUserId: string,
  input: { institutionId?: string; institutionName?: string; cohortName: string; startDate: string; graduationDate?: string | null },
) {
  // E1: read the email from the database, not the session, and deny by default.
  const owner = await db.user.findUnique({ where: { id: ownerUserId }, select: { email: true } });
  if (!canCreateInstitution(owner?.email)) throw new Error("forbidden");
  if (!ISO.test(input.startDate)) throw new Error("badDate");
  const graduation = input.graduationDate ? input.graduationDate : null;
  if (graduation && (!ISO.test(graduation) || graduation < input.startDate)) throw new Error("badDate");
  const name = input.cohortName.trim();
  if (!name) throw new Error("badName");
  let institutionId = input.institutionId;
  if (institutionId) {
    const owned = await db.institution.findFirst({ where: { id: institutionId, ownerUserId } });
    if (!owned) throw new Error("notFound");
  } else {
    const instName = (input.institutionName ?? "").trim();
    if (!instName) throw new Error("badName");
    // reuse the owner's institution with the same name instead of creating duplicates
    const existing = await db.institution.findFirst({ where: { ownerUserId, name: instName } });
    institutionId = existing ? existing.id : (await db.institution.create({ data: { ownerUserId, name: instName } })).id;
  }
  return db.cohort.create({
    data: {
      institutionId,
      name,
      startDate: new Date(`${input.startDate}T00:00:00Z`),
      graduationDate: graduation ? new Date(`${graduation}T00:00:00Z`) : null,
      inviteCode: newInviteCode(),
    },
  });
}

/** Learner joins (or updates their choices). Name sharing implies being counted. */
/** Version of the consent wording shown when a learner joins or changes consent (privacy page is still a draft). */
export const CONSENT_FORM_VERSION = "consent-v1-draft-2026-12-18";

type ConsentMethod = "join" | "update" | "leave" | "delete_data";

/** F2: rows for every consent value that is new or changed. Append-only; never updated. */
export function consentEventRows(
  userId: string,
  cohortId: string,
  enrollmentId: string | null,
  before: { consentCounted: boolean; consentNameSharing: boolean } | null,
  after: { consentCounted: boolean; consentNameSharing: boolean },
  method: ConsentMethod,
) {
  const rows: Array<{ userId: string; cohortId: string; enrollmentId: string | null; kind: "counted" | "nameSharing"; value: boolean; method: ConsentMethod; formVersion: string }> = [];
  const pairs = [
    ["counted", before?.consentCounted, after.consentCounted],
    ["nameSharing", before?.consentNameSharing, after.consentNameSharing],
  ] as const;
  for (const [kind, prev, next] of pairs) {
    if (prev === undefined || prev !== next) rows.push({ userId, cohortId, enrollmentId, kind, value: next, method, formVersion: CONSENT_FORM_VERSION });
  }
  return rows;
}

/** Learner joins (or updates their choices). Name sharing implies being counted. Consent changes are logged. */
export async function joinCohort(
  userId: string,
  inviteCode: string,
  consent: { counted: boolean; shareName: boolean },
) {
  const cohort = await db.cohort.findUnique({ where: { inviteCode: inviteCode.trim().toUpperCase() } });
  if (!cohort) throw new Error("notFound");
  const consentCounted = consent.counted === true || consent.shareName === true;
  const consentNameSharing = consent.shareName === true;
  return db.$transaction(async (tx) => {
    const before = await tx.cohortEnrollment.findUnique({ where: { cohortId_userId: { cohortId: cohort.id, userId } } });
    const enrollment = await tx.cohortEnrollment.upsert({
      where: { cohortId_userId: { cohortId: cohort.id, userId } },
      create: { cohortId: cohort.id, userId, consentCounted, consentNameSharing },
      update: { consentCounted, consentNameSharing },
    });
    const rows = consentEventRows(userId, cohort.id, enrollment.id, before, { consentCounted, consentNameSharing }, before ? "update" : "join");
    if (rows.length) await tx.consentEvent.createMany({ data: rows });
    return enrollment;
  });
}

export async function leaveCohort(userId: string, cohortId: string) {
  return db.$transaction(async (tx) => {
    const before = await tx.cohortEnrollment.findUnique({ where: { cohortId_userId: { cohortId, userId } } });
    if (!before) return { count: 0 };
    const rows = consentEventRows(userId, cohortId, before.id, before, { consentCounted: false, consentNameSharing: false }, "leave");
    if (rows.length) await tx.consentEvent.createMany({ data: rows });
    return tx.cohortEnrollment.deleteMany({ where: { cohortId, userId } });
  });
}

/** The learner's own consent history, newest first. */
export async function consentHistory(userId: string, take = 50) {
  return db.consentEvent.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    select: { cohortId: true, kind: true, value: true, method: true, formVersion: true, createdAt: true },
  });
}

export type CohortReport = {
  cohortId: string;
  institutionId: string;
  cohortName: string;
  institutionName: string;
  startDate: string;
  graduationDate: string | null;
  asOf: string;
  enrolled: number;
  payout: CohortPayout;
  roster: Array<{ name: string; stage: "paid" | "notPaid" }>;
  /** Counted learners who reached each stage or a later one. Null when suppressed. */
  funnel: Record<OutcomeStage, number> | null;
};

/** Only the institution owner can read it. Returns counts, plus names of learners who opted in. */
export async function cohortReport(ownerUserId: string, cohortId: string, asOf: string): Promise<CohortReport> {
  const cohort = await db.cohort.findFirst({
    where: { id: cohortId, institution: { ownerUserId } },
    select: {
      id: true,
      name: true,
      startDate: true,
      graduationDate: true,
      institutionId: true,
      institution: { select: { name: true } },
      enrollments: {
        select: {
          userId: true,
          consentCounted: true,
          consentNameSharing: true,
          user: {
            select: {
              name: true,
              proposals: {
                where: { appliedAt: { not: null } },
                select: {
                  appliedAt: true,
                  outcome: {
                    select: {
                      respondedAt: true, interviewedAt: true, hiredAt: true, paidAt: true,
                      paidAmount: true, paidCurrency: true, verificationMethod: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!cohort) throw new Error("notFound");
  // F1: every learner's 30/60/90-day window starts at the cohort start date.
  const start = toIsoDay(cohort.startDate)!;

  const members = cohort.enrollments.map((e) => {
    const outcomes: OutcomeInput[] = e.user.proposals.map((p) => ({
      appliedAt: toIsoDay(p.appliedAt),
      respondedAt: toIsoDay(p.outcome?.respondedAt),
      interviewedAt: toIsoDay(p.outcome?.interviewedAt),
      hiredAt: toIsoDay(p.outcome?.hiredAt),
      paidAt: toIsoDay(p.outcome?.paidAt),
      paidAmount: p.outcome?.paidAmount ?? null,
      paidCurrency: p.outcome?.paidCurrency ?? null,
      verificationMethod: p.outcome?.verificationMethod ?? null,
    }));
    return {
      enrollment: e,
      furthest: furthestStage(outcomes, asOf),
      member: toCohortMember({ id: e.userId, enrolledAt: start, consent: e.consentCounted }, outcomes, asOf),
    };
  });

  const payout = cohortPayout(members.map((m) => m.member), asOf, MIN_COHORT);
  let funnel: CohortReport["funnel"] = null;
  if (!payout.suppressed) {
    funnel = { applied: 0, responded: 0, interviewed: 0, hired: 0, paid: 0 };
    for (const m of members) {
      if (!m.enrollment.consentCounted || m.furthest < 0) continue;
      OUTCOME_STAGES.forEach((stage, i) => {
        if (i <= m.furthest) funnel![stage] += 1;
      });
    }
  }
  const roster = payout.suppressed
    ? []
    : members
        .filter((m) => m.enrollment.consentCounted && m.enrollment.consentNameSharing)
        .map((m) => ({ name: m.enrollment.user.name, stage: m.member.firstPaidAt ? ("paid" as const) : ("notPaid" as const) }));

  return {
    cohortId: cohort.id,
    institutionId: cohort.institutionId,
    cohortName: cohort.name,
    institutionName: cohort.institution.name,
    startDate: start,
    graduationDate: toIsoDay(cohort.graduationDate),
    asOf,
    enrolled: cohort.enrollments.length,
    payout,
    roster,
    funnel,
  };
}

/**
 * Index of the furthest stage reached across a learner's outcomes (-1 = none).
 * Outcomes that break a rule are ignored; "paid" counts only when verified.
 */
function furthestStage(outcomes: OutcomeInput[], today: string): number {
  let best = -1;
  for (const o of outcomes) {
    if (!o.appliedAt || validateOutcome(o, today).length) continue;
    let idx = 0;
    if (o.respondedAt) idx = 1;
    if (o.interviewedAt) idx = 2;
    if (o.hiredAt) idx = 3;
    if (o.paidAt && isVerifiedPaid(o, today)) idx = 4;
    best = Math.max(best, idx);
  }
  return best;
}

/** What the signed-in user sees on the cohorts page: cohorts they run, and cohorts they joined. */
export async function myCohorts(userId: string) {
  const me = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  const canCreate = canCreateInstitution(me?.email);
  const history = await consentHistory(userId);
  const historyCohorts = history.length
    ? await db.cohort.findMany({ where: { id: { in: [...new Set(history.map((h) => h.cohortId))] } }, select: { id: true, name: true } })
    : [];
  const cohortName = new Map(historyCohorts.map((c) => [c.id, c.name]));
  const [institutions, enrollments] = await Promise.all([
    db.institution.findMany({
      where: { ownerUserId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        cohorts: {
          orderBy: { createdAt: "desc" },
          select: { id: true, name: true, startDate: true, graduationDate: true, inviteCode: true, _count: { select: { enrollments: true } } },
        },
      },
    }),
    db.cohortEnrollment.findMany({
      where: { userId },
      orderBy: { joinedAt: "desc" },
      select: {
        consentCounted: true,
        consentNameSharing: true,
        cohort: { select: { id: true, name: true, startDate: true, graduationDate: true, institution: { select: { name: true } } } },
      },
    }),
  ]);
  return {
    canCreate,
    consentHistory: history.map((h) => ({ ...h, cohortName: cohortName.get(h.cohortId) ?? null, createdAt: h.createdAt.toISOString() })),
    running: institutions.flatMap((inst) =>
      inst.cohorts.map((c) => ({
        id: c.id,
        institutionId: inst.id,
        institutionName: inst.name,
        name: c.name,
        startDate: toIsoDay(c.startDate)!,
        graduationDate: toIsoDay(c.graduationDate),
        inviteCode: c.inviteCode,
        enrolled: c._count.enrollments,
      })),
    ),
    joined: enrollments.map((e) => ({
      cohortId: e.cohort.id,
      name: e.cohort.name,
      institutionName: e.cohort.institution.name,
      startDate: toIsoDay(e.cohort.startDate)!,
      graduationDate: toIsoDay(e.cohort.graduationDate),
      counted: e.consentCounted,
      shareName: e.consentNameSharing,
    })),
  };
}

export type AuditAction = "view_report" | "export_csv";

/** E6: log an institution's access. Stores counts only, never learner data. */
export async function recordAccess(actorUserId: string, report: CohortReport, action: AuditAction) {
  await db.institutionAuditLog.create({
    data: {
      institutionId: report.institutionId,
      cohortId: report.cohortId,
      actorUserId,
      action,
      suppressed: report.payout.suppressed,
      countedLearners: report.payout.size,
      namesShown: report.roster.length,
    },
  });
}

/** Owner-only report that is also written to the audit log. */
export async function viewCohortReport(ownerUserId: string, cohortId: string, asOf: string, action: AuditAction = "view_report") {
  const report = await cohortReport(ownerUserId, cohortId, asOf);
  await recordAccess(ownerUserId, report, action);
  return report;
}

export async function auditTrail(ownerUserId: string, cohortId: string, take = 20) {
  return db.institutionAuditLog.findMany({
    where: { cohortId, institution: { ownerUserId } },
    orderBy: { createdAt: "desc" },
    take,
    select: { action: true, suppressed: true, countedLearners: true, namesShown: true, createdAt: true },
  });
}

function csvCell(v: string | number | null): string {
  const s = v === null ? "" : String(v);
  // neutralise spreadsheet formulas and quote everything
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * E3: funder export. Aggregates only; suppressed cells say SUPPRESSED (n<5). No names, no amounts.
 */
export function cohortReportCsv(report: CohortReport): string {
  const rows: Array<Array<string | number | null>> = [
    ["institution", report.institutionName],
    ["cohort", report.cohortName],
    ["start_date", report.startDate],
    ["end_date", report.graduationDate],
    ["as_of", report.asOf],
    ["counted_learners", report.payout.size],
    ["note", "Counts only. Learners are counted only with their consent. Groups under 5 are suppressed. Payment amounts are never exported."],
    [],
    ["window_days_from_start", "eligible", "verified_first_paid", "rate"],
  ];
  for (const [key, days] of [["d30", 30], ["d60", 60], ["d90", 90]] as const) {
    rows.push(
      report.payout.suppressed
        ? [days, "SUPPRESSED (n<5)", "SUPPRESSED (n<5)", "SUPPRESSED (n<5)"]
        : [days, report.payout.eligible[key], report.payout.paid[key], report.payout.rate[key]],
    );
  }
  rows.push([], ["stage", "counted_learners_reached"]);
  for (const stage of OUTCOME_STAGES) {
    rows.push([stage, report.funnel ? report.funnel[stage] : "SUPPRESSED (n<5)"]);
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
