import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  db: {
    portfolioEntry: { create: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), deleteMany: vi.fn() },
    portfolioProfile: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
    user: { findUnique: vi.fn() },
  },
  save: vi.fn(),
  setPublic: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ default: mocks.db }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }), notFound: () => { throw new Error("NEXT_NOT_FOUND"); } }));
vi.mock("@/actions/portfolio.actions", () => ({
  savePortfolioEntry: mocks.save,
  deletePortfolioEntry: vi.fn(),
  setPortfolioEntryPublic: mocks.setPublic,
  setPortfolioProfile: vi.fn(),
}));

import templatesData from "@/lib/casestudies/templates.default.json";
import { checkCaseStudy } from "@/lib/casestudies/honesty";
import { FALLBACK_TEMPLATE, templateFor, validateTemplates } from "@/lib/casestudies/templates";
import { publicPortfolio, saveEntry } from "@/lib/casestudies/service";
import PortfolioBuilder from "@/components/casestudies/PortfolioBuilder";
import PublicPortfolio from "@/app/p/[slug]/page";
import { getFieldLibrary } from "@/lib/library";

const field = getFieldLibrary().fields[0];
const good = {
  problem: "شيت فيه 300 صف (بيانات تدريب)",
  what_i_did: "شلت التكرار ووحدت التواريخ",
  tools: "Excel",
  result: "شلت 40 صف مكرر",
  evidence_link: "https://example.test/before-after",
};

describe("case-study templates (schema v1)", () => {
  it("hatrix-team templates validate and cover every library field", () => {
    expect(validateTemplates(templatesData)).toEqual([]);
    for (const f of getFieldLibrary().fields) expect(templateFor(f.id).title_ar).not.toBe(FALLBACK_TEMPLATE.title_ar);
  });

  it("unknown fields fall back to the built-in template; bad files are rejected", () => {
    expect(templateFor("nope").sections.map((s) => s.key)).toContain("what_i_did");
    expect(validateTemplates({ version: 2, templates: [] })).toContain("version: must be 1");
    expect(validateTemplates({ version: 1, templates: [{ field_id: "x", title_ar: "t", sections: [{ key: "Bad Key", label_ar: "l", hint_ar: "", required: true }] }] })[0]).toContain("key must match");
  });
});

describe("honesty check on case studies", () => {
  const t = templateFor(field.id);

  it("numbers in the task brief are fine; claimed numbers need evidence", () => {
    const r = checkCaseStudy(t, good, "");
    expect(r.issues).toEqual([{ type: "unsupportedNumber", key: "result", number: "40" }]);
    expect(checkCaseStudy(t, good, "ملف قبل فيه 40 صف مكرر").ok).toBe(true);
  });

  it("required sections, link format and unknown sections are enforced", () => {
    const r = checkCaseStudy(t, { ...good, tools: " ", evidence_link: "javascript:alert(1)", hacked: "x" }, "40");
    expect(r.issues).toEqual(expect.arrayContaining([
      { type: "unknownSection", key: "hacked" },
      { type: "missing", key: "tools" },
      { type: "badLink", key: "evidence_link" },
    ]));
  });
});

describe("portfolio service", () => {
  beforeEach(() => vi.resetAllMocks());

  it("refuses to save an entry that fails the honesty check (server side)", async () => {
    const r = await saveEntry("alice", { fieldId: field.id, title: "تنظيف", sections: good, evidence: "" });
    expect(r).toEqual({ ok: false, error: "honesty", issues: [{ type: "unsupportedNumber", key: "result", number: "40" }] });
    expect(mocks.db.portfolioEntry.create).not.toHaveBeenCalled();
  });

  it("creates private entries for the owner; updates use the version", async () => {
    mocks.db.portfolioEntry.create.mockResolvedValue({ id: "e1" });
    expect(await saveEntry("alice", { fieldId: field.id, title: " تنظيف ", sections: good, evidence: "40 صف" })).toEqual({ ok: true, id: "e1" });
    expect(mocks.db.portfolioEntry.create.mock.calls[0][0].data).toMatchObject({ userId: "alice", title: "تنظيف" });
    expect(mocks.db.portfolioEntry.create.mock.calls[0][0].data.isPublic).toBeUndefined();
    mocks.db.portfolioEntry.updateMany.mockResolvedValue({ count: 0 });
    expect(await saveEntry("alice", { id: "e1", version: 1, fieldId: field.id, title: "x", sections: good, evidence: "40" })).toEqual({ ok: false, error: "conflict" });
    expect(mocks.db.portfolioEntry.updateMany.mock.calls[0][0].where).toEqual({ id: "e1", userId: "alice", version: 1 });
  });

  it("rejects unknown fields and blank titles", async () => {
    expect((await saveEntry("alice", { fieldId: "nope", title: "x", sections: good, evidence: "40" })).ok).toBe(false);
    expect(await saveEntry("alice", { fieldId: field.id, title: "  ", sections: good, evidence: "40" })).toEqual({ ok: false, error: "invalid" });
  });

  it("public page data: nothing for a private profile; only public entries, never evidence", async () => {
    mocks.db.portfolioProfile.findUnique.mockResolvedValue({ userId: "alice", slug: "p-abc", isPublic: false, displayName: "A" });
    expect(await publicPortfolio("p-abc")).toBeNull();
    mocks.db.portfolioProfile.findUnique.mockResolvedValue({ userId: "alice", slug: "p-abc", isPublic: true, displayName: "A" });
    mocks.db.portfolioEntry.findMany.mockResolvedValue([]);
    await publicPortfolio("p-abc");
    const q = mocks.db.portfolioEntry.findMany.mock.calls[0][0];
    expect(q.where).toEqual({ userId: "alice", isPublic: true });
    expect(q.select.evidence).toBeUndefined();
  });
});

describe("PortfolioBuilder", () => {
  beforeEach(() => vi.resetAllMocks());
  const data = { entries: [], profile: { id: "pp1", userId: "alice", slug: "p-abc", displayName: "A", isPublic: false, updatedAt: new Date() } };

  it("shows template sections in Arabic and blocks an unsupported number before calling the server", async () => {
    render(<PortfolioBuilder data={data} initialFieldId={field.id} origin="http://localhost" />);
    fireEvent.change(screen.getByLabelText("اسم الشغلانة"), { target: { value: "تنظيف شيت" } });
    for (const s of templateFor(field.id).sections) {
      const el = document.getElementById(`pf-${s.key}`) as HTMLInputElement;
      fireEvent.change(el, { target: { value: (good as Record<string, string>)[s.key] ?? "" } });
    }
    fireEvent.click(screen.getByRole("button", { name: "ضيف للبورتفوليو" }));
    expect((await screen.findByRole("alert")).textContent).toContain("الرقم 40");
    expect(mocks.save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("الدليل على الأرقام"), { target: { value: "ملف قبل فيه 40 صف مكرر" } });
    mocks.save.mockResolvedValue({ ok: true, id: "e1" });
    fireEvent.click(screen.getByRole("button", { name: "ضيف للبورتفوليو" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalled());
    expect(mocks.save.mock.calls[0][0]).toMatchObject({ fieldId: field.id, title: "تنظيف شيت", evidence: "ملف قبل فيه 40 صف مكرر" });
    expect(await screen.findByRole("status")).toBeTruthy();
  });

  it("making one entry public answers immediately and rolls back if the server refuses", async () => {
    const entry = { id: "e1", userId: "alice", fieldId: field.id, title: "شغلانة", sections: good, evidence: "40", isPublic: false, version: 1, createdAt: new Date(), updatedAt: new Date() };
    mocks.setPublic.mockResolvedValue({ ok: false });
    render(<PortfolioBuilder data={{ ...data, entries: [entry] }} initialFieldId={field.id} origin="http://localhost" />);
    const box = screen.getByLabelText("تظهر في صفحتي العامة") as HTMLInputElement;
    fireEvent.click(box);
    expect(box.checked).toBe(true);
    await waitFor(() => expect(mocks.setPublic).toHaveBeenCalledWith("e1", true));
    await waitFor(() => expect(box.checked).toBe(false));
  });

  it("the public page is off by default and shows no link", () => {
    render(<PortfolioBuilder data={data} initialFieldId={field.id} origin="http://localhost" />);
    expect((screen.getByLabelText("افتح صفحتي العامة") as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByText(/\/p\/p-abc/)).toBeNull();
  });
});

describe("public portfolio page", () => {
  beforeEach(() => vi.resetAllMocks());

  it("renders public entries RTL, links safely, and 404s for a private profile", async () => {
    mocks.db.portfolioProfile.findUnique.mockResolvedValue({ userId: "alice", slug: "p-abc", isPublic: true, displayName: "متدربة" });
    mocks.db.portfolioEntry.findMany.mockResolvedValue([{ id: "e1", fieldId: field.id, title: "تنظيف شيت", sections: good, updatedAt: new Date() }]);
    const ui = await PublicPortfolio({ params: Promise.resolve({ slug: "p-abc" }) });
    const { container } = render(ui);
    expect(container.querySelector("main")!.getAttribute("dir")).toBe("rtl");
    expect(screen.getByRole("heading", { name: "متدربة" })).toBeTruthy();
    const link = screen.getByRole("link", { name: good.evidence_link });
    expect(link.getAttribute("rel")).toContain("noopener");
    mocks.db.portfolioProfile.findUnique.mockResolvedValue({ userId: "alice", slug: "p-abc", isPublic: false, displayName: "x" });
    await expect(PublicPortfolio({ params: Promise.resolve({ slug: "p-abc" }) })).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(PublicPortfolio({ params: Promise.resolve({ slug: "../etc" }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
