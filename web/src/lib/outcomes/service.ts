import db from "@/lib/db";
import { toIsoDay, validateOutcome, type OutcomeError, type OutcomeInput } from "./lifecycle";

export type OutcomeFields = Omit<OutcomeInput, "appliedAt"> & { verificationNote?: string };

const day = (s: string | null | undefined) => (s ? new Date(`${s}T00:00:00Z`) : null);

/** The user's own proposal for this opportunity, with its outcome. Never reads another user's rows. */
export async function loadOutcome(userId: string, opportunityId: string) {
  const proposal = await db.proposal.findFirst({
    where: { opportunityId, userId },
    select: { id: true, appliedAt: true, outcome: true },
  });
  if (!proposal) throw new Error("notFound");
  return proposal;
}

/**
 * Saves the outcome with optimistic concurrency (`version`).
 * Returns rule errors instead of writing when the outcome breaks a lifecycle rule.
 */
export async function saveOutcome(
  userId: string,
  opportunityId: string,
  version: number,
  fields: OutcomeFields,
  today: string,
): Promise<{ ok: true } | { ok: false; error: "notApplied" | "conflict" | "invalid"; problems?: OutcomeError[] }> {
  const proposal = await loadOutcome(userId, opportunityId);
  if (!proposal.appliedAt) return { ok: false, error: "notApplied" };
  const input: OutcomeInput = { ...fields, appliedAt: toIsoDay(proposal.appliedAt) };
  const problems = validateOutcome(input, today);
  if (problems.length) return { ok: false, error: "invalid", problems };

  const paid = !!fields.paidAt;
  const data = {
    respondedAt: day(fields.respondedAt),
    interviewedAt: day(fields.interviewedAt),
    hiredAt: day(fields.hiredAt),
    paidAt: day(fields.paidAt),
    paidAmount: paid ? (fields.paidAmount ?? null) : null,
    paidCurrency: paid ? (fields.paidCurrency ?? null) : null,
    verificationMethod: paid ? (fields.verificationMethod ?? null) : null,
    verificationNote: (fields.verificationNote ?? "").slice(0, 500),
  };

  if (!proposal.outcome) {
    if (version !== 0) return { ok: false, error: "conflict" };
    try {
      await db.outcome.create({ data: { ...data, userId, proposalId: proposal.id, version: 1 } });
      return { ok: true };
    } catch {
      return { ok: false, error: "conflict" }; // another request created it first (unique proposalId)
    }
  }
  const updated = await db.outcome.updateMany({
    where: { id: proposal.outcome.id, userId, version },
    data: { ...data, version: { increment: 1 } },
  });
  return updated.count ? { ok: true } : { ok: false, error: "conflict" };
}
