"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "./shared";
import { cohortReport, createCohort, joinCohort, leaveCohort, myCohorts } from "@/lib/cohorts/service";
import { deleteAwelData, exportAwelData } from "@/lib/privacy/awelData";

const id = z.string().min(1).max(100);
const refresh = () => revalidatePath("/dashboard/cohorts");
type Result = { ok: true; error: null } | { ok: false; error: string };
const fail = (e: unknown): Result => ({ ok: false, error: e instanceof Error && /^(notFound|badDate|badName)$/.test(e.message) ? e.message : "failed" });

export async function getMyCohorts() {
  const user = await requireUser();
  return myCohorts(user.id);
}

export async function createCohortAction(raw: unknown): Promise<Result> {
  const user = await requireUser();
  const parsed = z
    .object({ institutionName: z.string().trim().min(1).max(120), cohortName: z.string().trim().min(1).max(120), graduationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })
    .safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  try {
    await createCohort(user.id, parsed.data);
    refresh();
    return { ok: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function joinCohortAction(raw: unknown): Promise<Result> {
  const user = await requireUser();
  const parsed = z.object({ inviteCode: z.string().trim().min(4).max(20), counted: z.boolean(), shareName: z.boolean() }).safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  try {
    await joinCohort(user.id, parsed.data.inviteCode, { counted: parsed.data.counted, shareName: parsed.data.shareName });
    refresh();
    return { ok: true, error: null };
  } catch (e) {
    return fail(e);
  }
}

export async function leaveCohortAction(cohortId: string): Promise<Result> {
  const user = await requireUser();
  await leaveCohort(user.id, id.parse(cohortId));
  refresh();
  return { ok: true, error: null };
}

export async function getCohortReport(cohortId: string) {
  const user = await requireUser();
  return cohortReport(user.id, id.parse(cohortId), new Date().toISOString().slice(0, 10));
}

export async function exportMyAwelData() {
  const user = await requireUser();
  return exportAwelData(user.id);
}

export async function deleteMyAwelData(confirmation: string): Promise<Result> {
  const user = await requireUser();
  if (confirmation !== "DELETE") return { ok: false, error: "invalid" };
  await deleteAwelData(user.id);
  refresh();
  return { ok: true, error: null };
}
