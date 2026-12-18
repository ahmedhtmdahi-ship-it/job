import db from "@/lib/db";
import { getFieldLibrary } from "@/lib/library";
import { checklistFor } from "./index";

/** The user's ticked items for one field, limited to ids that exist in today's checklist. */
export async function loadProgress(userId: string, fieldId: string): Promise<string[]> {
  const row = await db.fieldProgress.findUnique({ where: { userId_fieldId: { userId, fieldId } } });
  return row?.checked ?? [];
}

export async function saveProgress(userId: string, fieldId: string, checked: string[]) {
  const field = getFieldLibrary().fields.find((f) => f.id === fieldId);
  if (!field) throw new Error("notFound");
  const allowed = new Set(checklistFor(field).map((i) => i.id));
  const clean = [...new Set(checked)].filter((id) => allowed.has(id));
  await db.fieldProgress.upsert({
    where: { userId_fieldId: { userId, fieldId } },
    create: { userId, fieldId, checked: clean },
    update: { checked: clean },
  });
  return clean;
}

/** Fields the learner has started a checklist for, most recent first. */
export async function startedFields(userId: string): Promise<Array<{ fieldId: string; checked: string[] }>> {
  return db.fieldProgress.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, select: { fieldId: true, checked: true } });
}
