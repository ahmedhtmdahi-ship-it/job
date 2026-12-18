import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ redirect: vi.fn(() => { throw new Error("NEXT_REDIRECT"); }) }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import Page from "@/app/dashboard/reports/cohort/page";

describe("old demo cohort page", () => {
  it("redirects to the real cohorts page", () => {
    expect(() => Page()).toThrow("NEXT_REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith("/dashboard/cohorts");
  });
});
