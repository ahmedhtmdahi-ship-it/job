import type { CohortMember } from "@/lib/metrics/cohort";

export const DEMO_AS_OF = "2026-12-01";

export const DEMO_COHORT_NAME = "Demo cohort 2026";

export const DEMO_MEMBERS: CohortMember[] = [
  {
    id: "demo-1",
    enrolledAt: "2026-01-05",
    firstPaidAt: "2026-01-20",
    consent: true,
  },
  {
    id: "demo-2",
    enrolledAt: "2026-02-10",
    firstPaidAt: "2026-03-15",
    consent: true,
  },
  {
    id: "demo-3",
    enrolledAt: "2026-03-01",
    firstPaidAt: "2026-04-25",
    consent: true,
  },
  {
    id: "demo-4",
    enrolledAt: "2026-04-01",
    firstPaidAt: "2026-06-10",
    consent: true,
  },
  {
    id: "demo-5",
    enrolledAt: "2026-05-01",
    firstPaidAt: "2026-07-15",
    consent: true,
  },
  {
    id: "demo-6",
    enrolledAt: "2026-06-01",
    firstPaidAt: "2026-09-20",
    consent: true,
  },
  {
    id: "demo-7",
    enrolledAt: "2026-07-01",
    firstPaidAt: null,
    consent: true,
  },
  {
    id: "demo-8",
    enrolledAt: "2026-08-01",
    firstPaidAt: null,
    consent: true,
  },
  {
    id: "demo-9",
    enrolledAt: "2026-09-15",
    firstPaidAt: "2026-10-01",
    consent: true,
  },
  {
    id: "demo-10",
    enrolledAt: "2026-02-01",
    firstPaidAt: "2026-02-20",
    consent: false,
  },
  {
    id: "demo-11",
    enrolledAt: "2026-03-10",
    firstPaidAt: null,
    consent: false,
  },
  {
    id: "demo-12",
    enrolledAt: "2026-10-20",
    firstPaidAt: "2026-11-10",
    consent: false,
  },
];
