/**
 * First-gig readiness and a light honesty check for portfolio entries.
 * Ported from the tested light app (HATRIX apps/awel-shoghlana/js/core.js).
 * Pure functions: no DB, no network.
 */
import type { LibraryField } from "@/lib/library";

export const GENERAL_CHECKLIST: ReadonlyArray<{ id: string; text: string }> = [
  { id: "g-field", text: "اخترت مجال واحد أبدأ بيه وأركّز فيه" },
  { id: "g-two-pieces", text: "عندي شغلانتين على الأقل في البورتفوليو (حتى لو مشاريع تدريب)" },
  { id: "g-structure", text: "كل شغلانة مكتوب فيها: المشكلة، عملت إيه، بأي أدوات، والنتيجة" },
  { id: "g-feedback", text: "وريت شغلي لحد فاهم في المجال وخدت رأيه وعدّلت" },
  { id: "g-profile", text: "عملت بروفايل على منصة واحدة على الأقل أو صفحة بشغلي" },
  { id: "g-intro", text: "كتبت رسالة تعريف قصيرة عن نفسي أبعتها لأي عميل" },
  { id: "g-price", text: "حددت هاخد كام في أول شغلانة بعد ما شفت أسعار ناس في نفس مستوايا" },
  { id: "g-payment", text: "عندي طريقة استلام فلوس شغالة باسمي" },
  { id: "g-scam", text: "عارف علامات النصب: أي حد يطلب مني فلوس علشان يشغّلني ده نصّاب" },
];

export type ReadinessLevel = "early" | "close" | "ready";

export function checklistFor(field: LibraryField | null): Array<{ id: string; text: string }> {
  return [...GENERAL_CHECKLIST, ...(field ? field.checklist : [])];
}

export function readiness(
  field: LibraryField | null,
  checked: Record<string, boolean>,
): { done: number; total: number; pct: number; level: ReadinessLevel } {
  const items = checklistFor(field);
  const done = items.filter((it) => checked[it.id] === true).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const level: ReadinessLevel = pct >= 80 ? "ready" : pct >= 40 ? "close" : "early";
  return { done, total: items.length, pct, level };
}

/** Converts Arabic-Indic and Persian digits to ASCII. */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066b/g, ".")
    .replace(/\u066c/g, ",");
}

/** All numbers in a text, normalised ("1,200" -> "1200", "٤٠" -> "40"). */
export function findNumbers(text: string): string[] {
  const matches = normalizeDigits(text).match(/\d+(?:[.,]\d+)*/g) ?? [];
  return matches.map((n) =>
    /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(n) ? n.replace(/,/g, "") : n.replace(/,/g, "."),
  );
}

export type PortfolioEntryDraft = {
  title: string;
  problem: string;
  whatIDid: string;
  tools: string;
  result: string;
  evidence?: string;
  link?: string;
};

export type HonestyIssue =
  | { type: "missing"; field: keyof PortfolioEntryDraft }
  | { type: "unsupported-number"; field: "whatIDid" | "result"; number: string }
  | { type: "bad-link"; field: "link" };

const REQUIRED: Array<keyof PortfolioEntryDraft> = ["title", "problem", "whatIDid", "tools", "result"];

/**
 * Every number claimed in "what I did" or "result" must also appear in the evidence text.
 * The problem statement (a task brief) may contain numbers.
 */
export function honestyCheck(entry: PortfolioEntryDraft): { ok: boolean; issues: HonestyIssue[] } {
  const issues: HonestyIssue[] = [];
  for (const key of REQUIRED) {
    if (!String(entry[key] ?? "").trim()) issues.push({ type: "missing", field: key });
  }
  const evidence = new Set(findNumbers(entry.evidence ?? ""));
  for (const key of ["whatIDid", "result"] as const) {
    for (const n of findNumbers(entry[key] ?? "")) {
      if (!evidence.has(n)) issues.push({ type: "unsupported-number", field: key, number: n });
    }
  }
  const link = (entry.link ?? "").trim();
  if (link && !/^https?:\/\/\S+$/i.test(link)) issues.push({ type: "bad-link", field: "link" });
  return { ok: issues.length === 0, issues };
}
