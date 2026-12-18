"use server";
import { z } from "zod";
import { requireUser } from "./shared";
import { getFieldLibrary } from "@/lib/library";
import { buildIdeasPrompt, MAX_INTEREST, parseIdeas, type FieldIdea, type RejectedIdea } from "@/lib/ideas/core";
import { callIdeasModel } from "@/lib/ideas/provider";

export async function generateFieldIdeas(
  raw: unknown,
): Promise<{ ok: true; ideas: FieldIdea[]; rejected: RejectedIdea[] } | { ok: false; error: "invalid" | "notFound" | "providerUnavailable" | "noValidIdeas" }> {
  const user = await requireUser();
  const parsed = z.object({ fieldId: z.string().min(1).max(100), interest: z.string().max(MAX_INTEREST).default("") }).safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const field = getFieldLibrary().fields.find((f) => f.id === parsed.data.fieldId);
  if (!field) return { ok: false, error: "notFound" };
  const { system, prompt } = buildIdeasPrompt(field, parsed.data.interest);
  let text: string;
  try {
    text = await callIdeasModel(user.id, system, prompt);
  } catch {
    return { ok: false, error: "providerUnavailable" };
  }
  const result = parseIdeas(text, field);
  if (result.ideas.length === 0) return { ok: false, error: "noValidIdeas" };
  return { ok: true, ...result };
}
