"use server";
import { z } from "zod";
import { requireUser } from "./shared";
import { loadProgress, saveProgress, startedFields } from "@/lib/readiness/service";

const fieldId = z.string().min(1).max(100);

export async function getReadiness(id: string) {
  const user = await requireUser();
  return loadProgress(user.id, fieldId.parse(id));
}

export async function setReadiness(raw: unknown) {
  const user = await requireUser();
  const parsed = z.object({ fieldId, checked: z.array(z.string().max(100)).max(100) }).safeParse(raw);
  if (!parsed.success) return { ok: false as const, error: "invalid" as const };
  try {
    const checked = await saveProgress(user.id, parsed.data.fieldId, parsed.data.checked);
    return { ok: true as const, checked };
  } catch {
    return { ok: false as const, error: "notFound" as const };
  }
}

export async function getStartedFields() {
  const user = await requireUser();
  return startedFields(user.id);
}
