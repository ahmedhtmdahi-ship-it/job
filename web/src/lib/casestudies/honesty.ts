/**
 * Honesty check for a case study built from a template (wires src/lib/readiness rules into M6):
 * - required sections must be filled;
 * - link sections must be http(s) URLs;
 * - every number claimed outside the task brief must also appear in the evidence text.
 */
import { findNumbers } from "@/lib/readiness";
import { isBriefSection, isLinkSection, type CaseStudyTemplate } from "./templates";

export type EntryIssue =
  | { type: "missing"; key: string }
  | { type: "badLink"; key: string }
  | { type: "unsupportedNumber"; key: string; number: string }
  | { type: "unknownSection"; key: string };

export const MAX_SECTION = 2000;

export function checkCaseStudy(
  template: CaseStudyTemplate,
  values: Record<string, string>,
  evidence: string,
): { ok: boolean; issues: EntryIssue[] } {
  const issues: EntryIssue[] = [];
  const known = new Set(template.sections.map((s) => s.key));
  for (const key of Object.keys(values)) if (!known.has(key)) issues.push({ type: "unknownSection", key });
  const proven = new Set(findNumbers(evidence ?? ""));
  for (const s of template.sections) {
    const v = (values[s.key] ?? "").trim();
    if (!v) {
      if (s.required) issues.push({ type: "missing", key: s.key });
      continue;
    }
    if (isLinkSection(s.key)) {
      if (!/^https?:\/\/\S+$/i.test(v)) issues.push({ type: "badLink", key: s.key });
      continue;
    }
    if (isBriefSection(s.key)) continue;
    for (const n of findNumbers(v)) if (!proven.has(n)) issues.push({ type: "unsupportedNumber", key: s.key, number: n });
  }
  return { ok: issues.length === 0, issues };
}
