import { randomBytes } from "crypto";
import db from "@/lib/db";
import { getFieldLibrary } from "@/lib/library";
import { checkCaseStudy, MAX_SECTION, type EntryIssue } from "./honesty";
import { templateFor } from "./templates";

export type EntryInput = {
  id?: string;
  version?: number;
  fieldId: string;
  title: string;
  sections: Record<string, string>;
  evidence: string;
};

export type SaveResult =
  | { ok: true; id: string }
  | { ok: false; error: "invalid" | "notFound" | "conflict" | "honesty"; issues?: EntryIssue[] };

export async function listEntries(userId: string) {
  return db.portfolioEntry.findMany({ where: { userId }, orderBy: { updatedAt: "desc" } });
}

/** Saves only entries that pass the honesty check; the check runs on the server, not just in the browser. */
export async function saveEntry(userId: string, input: EntryInput): Promise<SaveResult> {
  if (!getFieldLibrary().fields.some((f) => f.id === input.fieldId)) return { ok: false, error: "notFound" };
  const title = input.title.trim();
  if (!title || title.length > 160) return { ok: false, error: "invalid" };
  const sections: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.sections)) {
    if (typeof v !== "string" || v.length > MAX_SECTION) return { ok: false, error: "invalid" };
    sections[k] = v.trim();
  }
  const evidence = (input.evidence ?? "").trim().slice(0, MAX_SECTION);
  const check = checkCaseStudy(templateFor(input.fieldId), sections, evidence);
  if (!check.ok) return { ok: false, error: "honesty", issues: check.issues };

  if (!input.id) {
    const created = await db.portfolioEntry.create({ data: { userId, fieldId: input.fieldId, title, sections, evidence } });
    return { ok: true, id: created.id };
  }
  const updated = await db.portfolioEntry.updateMany({
    where: { id: input.id, userId, version: input.version ?? -1 },
    data: { fieldId: input.fieldId, title, sections, evidence, version: { increment: 1 } },
  });
  return updated.count ? { ok: true, id: input.id } : { ok: false, error: "conflict" };
}

export async function deleteEntry(userId: string, id: string) {
  const r = await db.portfolioEntry.deleteMany({ where: { id, userId } });
  return r.count === 1;
}

export async function setEntryPublic(userId: string, id: string, isPublic: boolean) {
  const r = await db.portfolioEntry.updateMany({ where: { id, userId }, data: { isPublic } });
  return r.count === 1;
}

function newSlug(): string {
  return `p-${randomBytes(6).toString("hex")}`;
}

/** The learner's public-page settings; created lazily, private by default, with an unguessable slug. */
export async function getProfile(userId: string) {
  const existing = await db.portfolioProfile.findUnique({ where: { userId } });
  if (existing) return existing;
  const user = await db.user.findUnique({ where: { id: userId }, select: { name: true } });
  return db.portfolioProfile.create({ data: { userId, slug: newSlug(), displayName: user?.name ?? "", isPublic: false } });
}

export async function updateProfile(userId: string, data: { isPublic: boolean; displayName: string }) {
  await getProfile(userId);
  return db.portfolioProfile.update({
    where: { userId },
    data: { isPublic: data.isPublic, displayName: data.displayName.trim().slice(0, 80) },
  });
}

/** Public page data: nothing unless the profile is public, and then only entries marked public. No evidence text. */
export async function publicPortfolio(slug: string) {
  const profile = await db.portfolioProfile.findUnique({ where: { slug } });
  if (!profile || !profile.isPublic) return null;
  const entries = await db.portfolioEntry.findMany({
    where: { userId: profile.userId, isPublic: true },
    orderBy: { updatedAt: "desc" },
    select: { id: true, fieldId: true, title: true, sections: true, updatedAt: true },
  });
  return { displayName: profile.displayName, entries };
}
