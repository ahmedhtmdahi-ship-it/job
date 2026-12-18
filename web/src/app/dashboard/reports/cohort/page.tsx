import {getTranslations} from 'next-intl/server';
import CohortReport, {type CohortReportLabels} from '@/components/reports/CohortReport';
import {cohortPayout} from '@/lib/metrics/cohort';
import {DEMO_AS_OF, DEMO_COHORT_NAME, DEMO_MEMBERS} from '@/lib/metrics/demoCohort';

export async function generateMetadata(){const t=await getTranslations('cohortReport');return {title:t('title')};}

export default async function Page(){
  const t=await getTranslations('cohortReport');
  const labels: CohortReportLabels = {
    title: t('title'),
    cohortLabel: t('cohortLabel'),
    asOfLabel: t('asOfLabel'),
    sizeLabel: t('sizeLabel'),
    window: t('window'),
    eligible: t('eligible'),
    paid: t('paid'),
    rate: t('rate'),
    d30: t('d30'),
    d60: t('d60'),
    d90: t('d90'),
    suppressed: t('suppressed'),
    demoBanner: t('demoBanner'),
    print: t('print'),
    notAvailable: t('notAvailable'),
  };
  return (
    <CohortReport
      demo
      cohortName={DEMO_COHORT_NAME}
      asOf={DEMO_AS_OF}
      result={cohortPayout(DEMO_MEMBERS, DEMO_AS_OF)}
      labels={labels}
    />
  );
}
