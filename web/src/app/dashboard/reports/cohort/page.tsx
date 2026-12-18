import { redirect } from "next/navigation";

// The old demo report (fake data) is replaced by real cohorts. src/lib/metrics/demoCohort.ts stays
// because __tests__/cohortReport.spec.tsx still uses it as fixture data.
export default function Page() {
  redirect("/dashboard/cohorts");
}
