/**
 * M4 outcome lifecycle: applied -> responded -> interviewed -> hired -> paid.
 * Pure rules shared by the server action and the cohort bridge (M5).
 * The same rules are enforced again by CHECK constraints in the 20261218000000_outcomes migration.
 */
import type { CohortMember } from "@/lib/metrics/cohort";

export const OUTCOME_STAGES = ["applied", "responded", "interviewed", "hired", "paid"] as const;
export type OutcomeStage = (typeof OUTCOME_STAGES)[number];

export const VERIFICATION_METHODS = [
  "receipt",
  "client_message",
  "platform_record",
  "employer_attestation",
] as const;
export type VerificationMethod = (typeof VERIFICATION_METHODS)[number];

export const PAID_CURRENCIES = ["EGP", "USD", "SAR", "AED", "EUR", "GBP"] as const;

/** Dates are ISO calendar days (YYYY-MM-DD) in UTC. */
export type OutcomeInput = {
  appliedAt: string | null;
  respondedAt?: string | null;
  interviewedAt?: string | null;
  hiredAt?: string | null;
  paidAt?: string | null;
  paidAmount?: number | null;
  paidCurrency?: string | null;
  verificationMethod?: string | null;
};

export type OutcomeError =
  | "notApplied"
  | "badDate"
  | "outOfOrder"
  | "inFuture"
  | "paidAmount"
  | "paidCurrency"
  | "verificationMethod";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DATE_KEYS = ["appliedAt", "respondedAt", "interviewedAt", "hiredAt", "paidAt"] as const;

function validIso(s: string): boolean {
  if (!ISO.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function validateOutcome(o: OutcomeInput, today: string): OutcomeError[] {
  const errors = new Set<OutcomeError>();
  const later = DATE_KEYS.slice(1).some((k) => !!o[k]);
  if (later && !o.appliedAt) errors.add("notApplied");
  let prev: string | null = null;
  for (const key of DATE_KEYS) {
    const v = o[key];
    if (!v) continue;
    if (!validIso(v)) {
      errors.add("badDate");
      continue;
    }
    if (v > today) errors.add("inFuture");
    if (prev && v < prev) errors.add("outOfOrder");
    prev = v;
  }
  if (o.paidAt) {
    if (!(typeof o.paidAmount === "number" && Number.isFinite(o.paidAmount) && o.paidAmount > 0)) errors.add("paidAmount");
    if (!o.paidCurrency || !(PAID_CURRENCIES as readonly string[]).includes(o.paidCurrency)) errors.add("paidCurrency");
    if (!o.verificationMethod || !(VERIFICATION_METHODS as readonly string[]).includes(o.verificationMethod)) errors.add("verificationMethod");
  } else if (o.verificationMethod && !(VERIFICATION_METHODS as readonly string[]).includes(o.verificationMethod)) {
    errors.add("verificationMethod");
  }
  return [...errors];
}

export function currentStage(o: OutcomeInput): OutcomeStage | null {
  let stage: OutcomeStage | null = null;
  DATE_KEYS.forEach((key, i) => {
    if (o[key]) stage = OUTCOME_STAGES[i];
  });
  return stage;
}

/** True only for a paid outcome that passes every rule (the "truth gate" for counting income). */
export function isVerifiedPaid(o: OutcomeInput, today: string): boolean {
  return !!o.paidAt && validateOutcome(o, today).length === 0;
}

/** Earliest verified first-paid day across a learner's outcomes, or null. */
export function firstVerifiedPaidAt(outcomes: OutcomeInput[], today: string): string | null {
  const days = outcomes.filter((o) => isVerifiedPaid(o, today)).map((o) => o.paidAt as string).sort();
  return days[0] ?? null;
}

/**
 * Bridge M4 -> M5: one learner's outcomes become one CohortMember for cohortPayout().
 * Consent must be an explicit `true`; anything else counts as no consent.
 */
export function toCohortMember(
  learner: { id: string; enrolledAt: string; consent: unknown },
  outcomes: OutcomeInput[],
  today: string,
): CohortMember {
  return {
    id: learner.id,
    enrolledAt: learner.enrolledAt,
    firstPaidAt: firstVerifiedPaidAt(outcomes, today),
    consent: learner.consent === true,
  };
}

export function toIsoDay(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}
