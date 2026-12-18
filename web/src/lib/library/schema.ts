/**
 * Field knowledge library — schema v1 (shared with hatrix-team research output
 * `docs/awel-shoghlana/library/fields.json` and the light app in HATRIX `apps/awel-shoghlana`).
 *
 * Rule (HATRIX): any number about money/income must live in `pay_evidence` with at
 * least one source; free text such as summaries or notes must not carry numbers.
 */

export type LibrarySource = {
  id: string;
  title: string;
  url: string;
  read_date: string;
  check_note_ar?: string;
};

export type FieldsJsonV1 = {
  version: 1;
  generated: string;
  note_ar?: string;
  sources: LibrarySource[];
  fields: Array<{
    id: string;
    name_ar: string;
    summary_ar: string;
    good_for_ar?: string;
    skills: Array<{ name_ar: string; level?: string }>;
    starter_projects: Array<{
      title_ar: string;
      brief_ar?: string;
      deliverable_ar: string;
      hours?: number | null;
    }>;
    where_to_find_work: Array<{
      name: string;
      url?: string | null;
      notes_ar?: string;
      source_ids?: string[];
    }>;
    pay_evidence: Array<{ claim_ar: string; source_ids: string[] }>;
    first_gig_checklist_ar: string[];
    warnings_ar?: string[];
    source_ids?: string[];
  }>;
};

export type LibraryField = {
  id: string;
  name: string;
  summary: string;
  goodFor: string;
  skills: Array<{ name: string; level: string | null }>;
  starterProjects: Array<{
    title: string;
    brief: string;
    deliverable: string;
    hours: number | null;
  }>;
  whereToFindWork: Array<{
    name: string;
    url: string | null;
    notes: string;
    sources: LibrarySource[];
  }>;
  payEvidence: Array<{ claim: string; sources: LibrarySource[] }>;
  checklist: Array<{ id: string; text: string }>;
  warnings: string[];
  sources: LibrarySource[];
};

export type FieldLibrary = {
  version: 1;
  generated: string;
  note: string;
  sources: LibrarySource[];
  fields: LibraryField[];
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HTTP_RE = /^https?:\/\//;
const DIGIT_RE = /[0-9\u0660-\u0669\u06F0-\u06F9]/;

function isStr(x: unknown): x is string {
  return typeof x === "string" && x.trim().length > 0;
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return x !== null && typeof x === "object" && !Array.isArray(x);
}

/** Returns a list of human-readable problems; empty means valid. */
export function validateFieldsJson(input: unknown): string[] {
  const errors: string[] = [];
  const err = (path: string, msg: string) => errors.push(`${path}: ${msg}`);
  if (!isRecord(input)) return ["root: not a JSON object"];
  const d = input;
  if (d.version !== 1) err("version", "must be 1");
  if (!isStr(d.generated) || !DATE_RE.test(d.generated)) err("generated", "must be YYYY-MM-DD");
  if (!Array.isArray(d.sources)) err("sources", "must be an array");
  if (!Array.isArray(d.fields) || d.fields.length === 0) err("fields", "must be a non-empty array");
  if (errors.length) return errors;

  const srcIds = new Set<string>();
  (d.sources as unknown[]).forEach((s, i) => {
    const p = `sources[${i}]`;
    if (!isRecord(s) || !isStr(s.id)) return err(p, "missing id");
    if (srcIds.has(s.id)) err(p, `duplicate id ${s.id}`);
    srcIds.add(s.id);
    if (!isStr(s.title)) err(p, "missing title");
    if (!isStr(s.url) || !HTTP_RE.test(s.url)) err(p, "url must start with http(s)://");
    if (!isStr(s.read_date) || !DATE_RE.test(s.read_date)) err(p, "read_date must be YYYY-MM-DD");
  });

  const checkRefs = (p: string, ids: unknown, required: boolean) => {
    if (!Array.isArray(ids)) return err(p, "source_ids must be an array");
    if (required && ids.length === 0) err(p, "needs at least one source");
    ids.forEach((id) => {
      if (typeof id !== "string" || !srcIds.has(id)) err(p, `unknown source ${String(id)}`);
    });
  };

  const fieldIds = new Set<string>();
  (d.fields as unknown[]).forEach((f, i) => {
    const p = `fields[${i}]`;
    if (!isRecord(f) || !isStr(f.id)) return err(p, "missing id");
    if (fieldIds.has(f.id)) err(p, `duplicate id ${f.id}`);
    fieldIds.add(f.id);
    if (!isStr(f.name_ar)) err(p, "missing name_ar");
    if (!isStr(f.summary_ar)) err(p, "missing summary_ar");

    if (!Array.isArray(f.skills) || f.skills.length === 0) err(p, "skills must be non-empty");
    else f.skills.forEach((s, j) => { if (!isRecord(s) || !isStr(s.name_ar)) err(`${p}.skills[${j}]`, "missing name_ar"); });

    if (!Array.isArray(f.starter_projects) || f.starter_projects.length === 0) err(p, "starter_projects must be non-empty");
    else f.starter_projects.forEach((sp, j) => {
      const q = `${p}.starter_projects[${j}]`;
      if (!isRecord(sp) || !isStr(sp.title_ar)) return err(q, "missing title_ar");
      if (!isStr(sp.deliverable_ar)) err(q, "missing deliverable_ar");
      if (sp.hours !== null && sp.hours !== undefined && !(typeof sp.hours === "number" && sp.hours > 0)) err(q, "hours must be a positive number or null");
    });

    if (!Array.isArray(f.where_to_find_work)) err(p, "where_to_find_work must be an array");
    else f.where_to_find_work.forEach((w, j) => {
      const q = `${p}.where_to_find_work[${j}]`;
      if (!isRecord(w) || !isStr(w.name)) return err(q, "missing name");
      if (w.url !== null && w.url !== undefined && w.url !== "" && !(isStr(w.url) && HTTP_RE.test(w.url))) err(q, "url must start with http(s)://");
      checkRefs(q, w.source_ids ?? [], false);
      const hasSource = Array.isArray(w.source_ids) && w.source_ids.length > 0;
      if (isStr(w.notes_ar) && DIGIT_RE.test(w.notes_ar) && !hasSource) err(q, "number without a source in notes_ar");
    });

    if (!Array.isArray(f.pay_evidence)) err(p, "pay_evidence must be an array (may be empty)");
    else f.pay_evidence.forEach((pe, j) => {
      const q = `${p}.pay_evidence[${j}]`;
      if (!isRecord(pe) || !isStr(pe.claim_ar)) return err(q, "missing claim_ar");
      checkRefs(q, pe.source_ids, true);
    });

    if (!Array.isArray(f.first_gig_checklist_ar) || !f.first_gig_checklist_ar.every(isStr)) err(p, "first_gig_checklist_ar must be an array of strings");
    checkRefs(p, f.source_ids ?? [], false);
    for (const t of [f.summary_ar, f.good_for_ar]) {
      if (isStr(t) && DIGIT_RE.test(t)) err(p, "number without a source in summary/good_for (move it to pay_evidence)");
    }
  });
  return errors;
}

export class InvalidLibraryError extends Error {
  constructor(public readonly problems: string[]) {
    super(`fields.json is invalid:\n${problems.join("\n")}`);
    this.name = "InvalidLibraryError";
  }
}

/** Validates and converts schema v1 into the shape the UI uses. Throws InvalidLibraryError. */
export function parseFieldsJson(input: unknown): FieldLibrary {
  const problems = validateFieldsJson(input);
  if (problems.length) throw new InvalidLibraryError(problems);
  const d = input as FieldsJsonV1;
  const byId = new Map(d.sources.map((s) => [s.id, s] as const));
  const srcs = (ids: string[] | undefined) => (ids ?? []).map((id) => byId.get(id)!);
  return {
    version: 1,
    generated: d.generated,
    note: d.note_ar ?? "",
    sources: d.sources,
    fields: d.fields.map((f) => ({
      id: f.id,
      name: f.name_ar,
      summary: f.summary_ar,
      goodFor: f.good_for_ar ?? "",
      skills: f.skills.map((s) => ({ name: s.name_ar, level: s.level ?? null })),
      starterProjects: f.starter_projects.map((p) => ({
        title: p.title_ar,
        brief: p.brief_ar ?? "",
        deliverable: p.deliverable_ar,
        hours: typeof p.hours === "number" ? p.hours : null,
      })),
      whereToFindWork: f.where_to_find_work.map((w) => ({
        name: w.name,
        url: w.url ? w.url : null,
        notes: w.notes_ar ?? "",
        sources: srcs(w.source_ids),
      })),
      payEvidence: f.pay_evidence.map((pe) => ({ claim: pe.claim_ar, sources: srcs(pe.source_ids) })),
      checklist: f.first_gig_checklist_ar.map((text, i) => ({ id: `${f.id}-c${i + 1}`, text })),
      warnings: f.warnings_ar ?? [],
      sources: srcs(f.source_ids),
    })),
  };
}
