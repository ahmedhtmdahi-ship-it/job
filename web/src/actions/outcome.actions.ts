"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "./shared";
import { PAID_CURRENCIES, VERIFICATION_METHODS } from "@/lib/outcomes/lifecycle";
import { loadOutcome, saveOutcome } from "@/lib/outcomes/service";

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();

const outcomeSchema = z.object({
  opportunityId: z.string().min(1).max(100),
  version: z.number().int().nonnegative(),
  respondedAt: isoDay,
  interviewedAt: isoDay,
  hiredAt: isoDay,
  paidAt: isoDay,
  paidAmount: z.number().finite().positive().max(1e9).nullable().optional(),
  paidCurrency: z.enum(PAID_CURRENCIES).nullable().optional(),
  verificationMethod: z.enum(VERIFICATION_METHODS).nullable().optional(),
  verificationNote: z.string().max(500).optional(),
});

export async function getOutcome(opportunityId: string) {
  const user = await requireUser();
  return loadOutcome(user.id, z.string().min(1).max(100).parse(opportunityId));
}

export async function writeOutcome(raw: unknown) {
  const user = await requireUser();
  const parsed = outcomeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, error: "invalid" as const };
  const { opportunityId, version, ...fields } = parsed.data;
  const today = new Date().toISOString().slice(0, 10);
  const result = await saveOutcome(user.id, opportunityId, version, fields, today);
  revalidatePath(`/dashboard/opportunities/${opportunityId}/proposal`);
  return result;
}
