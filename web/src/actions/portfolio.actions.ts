"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "./shared";
import {
  deleteEntry,
  getProfile,
  listEntries,
  saveEntry,
  setEntryPublic,
  updateProfile,
  type SaveResult,
} from "@/lib/casestudies/service";

const id = z.string().min(1).max(100);
const refresh = () => revalidatePath("/dashboard/case-studies");

export async function getPortfolioData() {
  const user = await requireUser();
  const [entries, profile] = await Promise.all([listEntries(user.id), getProfile(user.id)]);
  return { entries, profile };
}

const entrySchema = z.object({
  id: id.optional(),
  version: z.number().int().positive().optional(),
  fieldId: z.string().min(1).max(100),
  title: z.string().max(160),
  sections: z.record(z.string(), z.string().max(2000)),
  evidence: z.string().max(2000).default(""),
});

export async function savePortfolioEntry(raw: unknown): Promise<SaveResult> {
  const user = await requireUser();
  const parsed = entrySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const result = await saveEntry(user.id, parsed.data);
  if (result.ok) refresh();
  return result;
}

export async function deletePortfolioEntry(entryId: string) {
  const user = await requireUser();
  const ok = await deleteEntry(user.id, id.parse(entryId));
  refresh();
  return { ok };
}

export async function setPortfolioEntryPublic(entryId: string, isPublic: boolean) {
  const user = await requireUser();
  const ok = await setEntryPublic(user.id, id.parse(entryId), isPublic === true);
  refresh();
  return { ok };
}

export async function setPortfolioProfile(raw: unknown) {
  const user = await requireUser();
  const parsed = z.object({ isPublic: z.boolean(), displayName: z.string().max(80) }).safeParse(raw);
  if (!parsed.success) return { ok: false as const };
  await updateProfile(user.id, parsed.data);
  refresh();
  return { ok: true as const };
}
