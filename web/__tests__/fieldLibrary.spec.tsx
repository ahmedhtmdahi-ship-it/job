import { render, screen, within } from "@testing-library/react";
import FieldLibraryView from "@/components/library/FieldLibraryView";
import defaultData from "@/lib/library/fields.default.json";
import { getFieldLibrary, InvalidLibraryError, parseFieldsJson, validateFieldsJson } from "@/lib/library";

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

describe("field library schema v1", () => {
  it("bundled default library validates and loads", () => {
    expect(validateFieldsJson(defaultData)).toEqual([]);
    const lib = getFieldLibrary();
    expect(lib.fields.length).toBeGreaterThanOrEqual(3);
    for (const f of lib.fields) {
      expect(f.skills.length).toBeGreaterThan(0);
      expect(f.starterProjects.length).toBeGreaterThan(0);
      for (const s of f.sources) expect(s.read_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("rejects money claims without sources, unsourced numbers, bad dates and unknown source ids", () => {
    const bad = clone(defaultData) as Record<string, any>;
    bad.fields[0].pay_evidence = [{ claim_ar: "المتوسط 5000 في الشهر", source_ids: [] }];
    bad.fields[1].summary_ar = "تكسب 300 في اليوم";
    bad.sources[0].read_date = "yesterday";
    bad.fields[2].source_ids = ["nope"];
    const problems = validateFieldsJson(bad);
    expect(problems.some((p) => p.startsWith("fields[0].pay_evidence[0]") && p.includes("at least one source"))).toBe(true);
    expect(problems.some((p) => p.startsWith("fields[1]") && p.includes("number without a source"))).toBe(true);
    expect(problems.some((p) => p.startsWith("sources[0]") && p.includes("read_date"))).toBe(true);
    expect(problems.some((p) => p.includes("unknown source nope"))).toBe(true);
    expect(() => parseFieldsJson(bad)).toThrow(InvalidLibraryError);
  });

  it("allows numbers in a where-to-find-work note only when that entry has a source", () => {
    const d = clone(defaultData) as Record<string, any>;
    d.fields[0].where_to_find_work = [{ name: "منصة", notes_ar: "عمولة 20%", source_ids: [] }];
    expect(validateFieldsJson(d).some((p) => p.includes("number without a source in notes_ar"))).toBe(true);
    d.fields[0].where_to_find_work[0].source_ids = [d.sources[0].id];
    expect(validateFieldsJson(d)).toEqual([]);
  });

  it("rejects non-object and wrong version input", () => {
    expect(validateFieldsJson(null)).toEqual(["root: not a JSON object"]);
    expect(validateFieldsJson({ ...clone(defaultData), version: 2 })).toContain("version: must be 1");
  });

  it("converts a research-team record with sourced pay claims and hours", () => {
    const lib = parseFieldsJson({
      version: 1,
      generated: "2026-12-18",
      sources: [{ id: "a", title: "مصدر", url: "https://example.org/x", read_date: "2026-12-18" }],
      fields: [
        {
          id: "x",
          name_ar: "مجال",
          summary_ar: "وصف",
          skills: [{ name_ar: "مهارة", level: "basic" }],
          starter_projects: [{ title_ar: "مشروع", deliverable_ar: "ملف", hours: 6 }],
          where_to_find_work: [{ name: "منصة", url: "https://example.org", notes_ar: "ملاحظة", source_ids: ["a"] }],
          pay_evidence: [{ claim_ar: "ادعاء فيه رقم 10", source_ids: ["a"] }],
          first_gig_checklist_ar: ["خطوة"],
          source_ids: ["a"],
        },
      ],
    });
    expect(lib.fields[0].starterProjects[0].hours).toBe(6);
    expect(lib.fields[0].skills[0]).toEqual({ name: "مهارة", level: "basic" });
    expect(lib.fields[0].payEvidence[0].sources[0].url).toBe("https://example.org/x");
    expect(lib.fields[0].checklist).toEqual([{ id: "x-c1", text: "خطوة" }]);
  });
});

describe("FieldLibraryView", () => {
  it("renders RTL, every field, and sources with read dates", () => {
    const lib = getFieldLibrary();
    const { container } = render(<FieldLibraryView library={lib} />);
    const section = container.querySelector("section")!;
    expect(section.getAttribute("dir")).toBe("rtl");
    for (const f of lib.fields) expect(screen.getByTestId(`field-${f.id}`)).toBeTruthy();
    expect(container.querySelectorAll("bdi").length).toBeGreaterThan(0);
    expect(container.querySelector("bdi")!.textContent).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const first = lib.sources[0];
    const links = screen.getAllByRole("link", { name: first.title });
    expect(links[0].getAttribute("href")).toBe(first.url);
    expect(links[0].getAttribute("rel")).toContain("noopener");
  });

  it("shows sourced pay evidence when present, and a no-numbers note when absent", () => {
    const lib = parseFieldsJson({
      version: 1,
      generated: "2026-12-18",
      sources: [{ id: "a", title: "مصدر الدخل", url: "https://example.org/pay", read_date: "2026-12-18" }],
      fields: [
        {
          id: "x", name_ar: "مجال", summary_ar: "وصف", skills: [{ name_ar: "م" }],
          starter_projects: [{ title_ar: "م", deliverable_ar: "م" }], where_to_find_work: [],
          pay_evidence: [{ claim_ar: "ادعاء موثّق", source_ids: ["a"] }], first_gig_checklist_ar: [],
        },
        {
          id: "y", name_ar: "مجال تاني", summary_ar: "وصف", skills: [{ name_ar: "م" }],
          starter_projects: [{ title_ar: "م", deliverable_ar: "م" }], where_to_find_work: [],
          pay_evidence: [], first_gig_checklist_ar: [],
        },
      ],
    });
    render(<FieldLibraryView library={lib} />);
    const pay = screen.getByTestId("pay-evidence");
    expect(within(pay).getByText("ادعاء موثّق")).toBeTruthy();
    expect(within(pay).getByRole("link", { name: "مصدر الدخل" })).toBeTruthy();
    expect(screen.getByText(/مفيش أرقام عن الأسعار أو الدخل/)).toBeTruthy();
  });
});
