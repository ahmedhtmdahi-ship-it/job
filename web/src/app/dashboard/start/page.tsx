import { getMyCohorts } from "@/actions/cohort.actions";
import { getStartedFields } from "@/actions/readiness.actions";
import StartFlow from "@/components/onboarding/StartFlow";

export const metadata = { title: "ابدأ هنا — أول شغلانة" };

export default async function Page() {
  const [started, cohorts] = await Promise.all([getStartedFields(), getMyCohorts()]);
  return <StartFlow started={started} joinedCount={cohorts.joined.length} />;
}
