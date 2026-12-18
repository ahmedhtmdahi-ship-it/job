"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "./shared";
import { auditTrail, cohortReportCsv, createCohort, joinCohort, leaveCohort, myCohorts, viewCohortReport } from "@/lib/cohorts/service";
import { deleteAwelData, exportAwelData } from "@/lib/privacy/awelData";
import { deleteAccount } from "@/lib/privacy/deleteAccount";

const id = z.string().min(1).max(100);
const refresh = () => revalidatePath("/dashboard/cohorts");
type Result = { ok: true; error: null } | { ok: false; error: string };
const fail = (e: unknown): Result => ({ ok: false, error: e instanceof Error && /^(notFound|badDate|badName|forbidden)$/.test(e.message) ? e.message : "failed" });

export async function getMyCohorts() {
  const user = await requireUser();
  return myCohorts(user.id);
}

export async function createCohortAction(raw: unknown): Promise<Result> {
  const user = await requireUser();
  const parsed = z
    .object({ institutionName: z.string().trim().min(1).max(120), cohortName: z.string().trim().min(1).max(120), startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), graduationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().or(z.literal("").transform(() => null)) })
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

const today = () => new Date().toISOString().slice(0, 10);

/** Owner-only; every call is written to the institution audit log. */
export async function getCohortReport(cohortId: string) {
  const user = await requireUser();
  return viewCohortReport(user.id, id.parse(cohortId), today());
}

export async function exportCohortCsv(cohortId: string): Promise<{ ok: true; csv: string; filename: string } | { ok: false; error: string }> {
  const user = await requireUser();
  try {
    const report = await viewCohortReport(user.id, id.parse(cohortId), today(), "export_csv");
    return { ok: true, csv: cohortReportCsv(report), filename: `cohort-report-${report.asOf}.csv` };
  } catch (e) {
    return fail(e) as { ok: false; error: string };
  }
}

export async function getAuditTrail(cohortId: string) {
  const user = await requireUser();
  return auditTrail(user.id, id.parse(cohortId));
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

export async function deleteMyAccount(confirmation: string) {
  const user = await requireUser();
  if (confirmation !== "DELETE") return { ok: false as const, error: "invalid" as const };
  return deleteAccount(user.id);
}
