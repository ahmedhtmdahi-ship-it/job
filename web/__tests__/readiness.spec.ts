import { getFieldLibrary } from "@/lib/library";
import {
  checklistFor,
  findNumbers,
  GENERAL_CHECKLIST,
  honestyCheck,
  readiness,
} from "@/lib/readiness";

describe("readiness", () => {
  const field = getFieldLibrary().fields[0];

  it("combines general and field checklist items with unique ids", () => {
    const items = checklistFor(field);
    expect(items.length).toBe(GENERAL_CHECKLIST.length + field.checklist.length);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(checklistFor(null).length).toBe(GENERAL_CHECKLIST.length);
  });

  it("levels: early < 40%, close < 80%, ready >= 80%", () => {
    expect(readiness(field, {}).level).toBe("early");
    const all = Object.fromEntries(checklistFor(field).map((i) => [i.id, true]));
    expect(readiness(field, all)).toMatchObject({ pct: 100, level: "ready" });
    const half = Object.fromEntries(checklistFor(field).slice(0, Math.ceil(checklistFor(field).length / 2)).map((i) => [i.id, true]));
    expect(readiness(field, half).level).toBe("close");
  });
});

describe("honestyCheck", () => {
  const base = { title: "تنظيف شيت", problem: "اكتب 20 رد", whatIDid: "نضفته", tools: "Excel", result: "شلت ٤٠ سطر مكرر" };

  it("normalises Arabic-Indic digits and thousands separators", () => {
    expect(findNumbers("زودت ٣٠ في 2 شهر")).toEqual(["30", "2"]);
    expect(findNumbers("1,200 صف")).toEqual(["1200"]);
  });

  it("flags a claimed number that is not in the evidence", () => {
    const r = honestyCheck({ ...base, evidence: "" });
    expect(r.ok).toBe(false);
    expect(r.issues).toEqual([{ type: "unsupported-number", field: "result", number: "40" }]);
  });

  it("passes when the evidence carries the number; numbers in the task brief are allowed", () => {
    expect(honestyCheck({ ...base, evidence: "ملف قبل فيه 40 سطر مكرر" }).ok).toBe(true);
  });

  it("lists missing required fields and rejects non-http links", () => {
    const r = honestyCheck({ title: "", problem: "", whatIDid: "", tools: "", result: "", link: "javascript:alert(1)" });
    expect(r.issues.filter((i) => i.type === "missing")).toHaveLength(5);
    expect(r.issues.some((i) => i.type === "bad-link")).toBe(true);
  });
});
