/**
 * Case-study templates, schema v1 (hatrix-team docs/awel-shoghlana/templates/case_study_templates.json):
 * {"version":1,"templates":[{"field_id","title_ar","sections":[{"key","label_ar","hint_ar","required"}]}]}
 * Falls back to a built-in generic template for any field without one.
 */
import defaultData from "./templates.default.json";

export type TemplateSection = { key: string; label_ar: string; hint_ar: string; required: boolean };
export type CaseStudyTemplate = { field_id: string; title_ar: string; sections: TemplateSection[] };

const KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;

export const FALLBACK_TEMPLATE: Omit<CaseStudyTemplate, "field_id"> = {
  title_ar: "دراسة حالة",
  sections: [
    { key: "problem", label_ar: "المشكلة أو الطلب", hint_ar: "إيه اللي كان محتاج يتحل؟ لو المشروع تدريب قول كده.", required: true },
    { key: "what_i_did", label_ar: "أنا عملت إيه", hint_ar: "الخطوات اللي عملتها إنت بنفسك، بالترتيب.", required: true },
    { key: "tools", label_ar: "الأدوات اللي استخدمتها", hint_ar: "اللي استخدمته فعلًا بس.", required: true },
    { key: "result", label_ar: "النتيجة", hint_ar: "طلع إيه في الآخر؟ أي رقم لازم تقدر تثبته.", required: true },
    { key: "evidence_link", label_ar: "رابط الدليل", hint_ar: "رابط للشغل نفسه (لازم يبدأ بـ https://).", required: false },
  ],
};

export function validateTemplates(input: unknown): string[] {
  const errors: string[] = [];
  if (!input || typeof input !== "object") return ["root: not an object"];
  const d = input as { version?: unknown; templates?: unknown };
  if (d.version !== 1) errors.push("version: must be 1");
  if (!Array.isArray(d.templates)) return [...errors, "templates: must be an array"];
  const seen = new Set<string>();
  d.templates.forEach((t, i) => {
    const p = `templates[${i}]`;
    const tt = t as Partial<CaseStudyTemplate>;
    if (!tt || typeof tt.field_id !== "string" || !tt.field_id) return errors.push(`${p}: missing field_id`);
    if (seen.has(tt.field_id)) errors.push(`${p}: duplicate field_id ${tt.field_id}`);
    seen.add(tt.field_id);
    if (typeof tt.title_ar !== "string" || !tt.title_ar.trim()) errors.push(`${p}: missing title_ar`);
    if (!Array.isArray(tt.sections) || tt.sections.length === 0) return errors.push(`${p}: sections must be non-empty`);
    const keys = new Set<string>();
    tt.sections.forEach((s, j) => {
      const q = `${p}.sections[${j}]`;
      if (!s || typeof s.key !== "string" || !KEY_RE.test(s.key)) return errors.push(`${q}: key must match ${KEY_RE}`);
      if (keys.has(s.key)) errors.push(`${q}: duplicate key ${s.key}`);
      keys.add(s.key);
      if (typeof s.label_ar !== "string" || !s.label_ar.trim()) errors.push(`${q}: missing label_ar`);
      if (typeof s.hint_ar !== "string") errors.push(`${q}: hint_ar must be a string`);
      if (typeof s.required !== "boolean") errors.push(`${q}: required must be boolean`);
    });
  });
  return errors;
}

let cache: Map<string, CaseStudyTemplate> | null = null;

function loaded(): Map<string, CaseStudyTemplate> {
  if (cache) return cache;
  const problems = validateTemplates(defaultData);
  if (problems.length) throw new Error(`case_study_templates.json is invalid:\n${problems.join("\n")}`);
  cache = new Map((defaultData as { templates: CaseStudyTemplate[] }).templates.map((t) => [t.field_id, t]));
  return cache;
}

export function templateFor(fieldId: string): CaseStudyTemplate {
  return loaded().get(fieldId) ?? { field_id: fieldId, ...FALLBACK_TEMPLATE };
}

/** Sections whose value must be a URL. */
export function isLinkSection(key: string): boolean {
  return key === "link" || key.endsWith("_link");
}

/** Sections that describe the task brief: numbers there are allowed (they are not claims). */
export function isBriefSection(key: string): boolean {
  return key === "problem" || key === "context" || key === "brief";
}
