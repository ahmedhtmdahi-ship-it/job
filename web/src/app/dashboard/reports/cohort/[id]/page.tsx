import {getTranslations} from 'next-intl/server';
import {notFound} from 'next/navigation';
import CohortReport, {type CohortReportLabels} from '@/components/reports/CohortReport';
import {getCohortReport} from '@/actions/cohort.actions';

export async function generateMetadata(){const t=await getTranslations('cohortReport');return {title:t('title')};}

// Real cohort report: counts only; names only for learners who opted in; amounts never shown.
export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const t=await getTranslations('cohortReport');
  const c=await getTranslations('cohorts');
  let report;
  try { report=await getCohortReport(id); }
  catch(error){ if(error instanceof Error && error.message==='notFound') notFound(); throw error; }
  const labels: CohortReportLabels = {
    title:t('title'),cohortLabel:t('cohortLabel'),asOfLabel:t('asOfLabel'),sizeLabel:t('sizeLabel'),window:t('window'),
    eligible:t('eligible'),paid:t('paid'),rate:t('rate'),d30:t('d30'),d60:t('d60'),d90:t('d90'),
    suppressed:t('suppressed'),demoBanner:t('demoBanner'),print:t('print'),notAvailable:t('notAvailable'),
  };
  return (
    <div dir="rtl">
      <CohortReport demo={false} cohortName={`${report.cohortName} — ${report.institutionName}`} asOf={report.asOf} result={report.payout} labels={labels}/>
      <section className="space-y-2 px-6 pb-6">
        <p className="text-sm">{c('enrolledLabel')}: {report.enrolled}</p>
        <h2 className="text-lg font-semibold">{c('rosterTitle')}</h2>
        {report.roster.length===0 ? <p className="text-muted-foreground">{c('empty')}</p> : (
          <ul className="list-disc ps-5">
            {report.roster.map((r,i)=><li key={`${r.name}-${i}`}>{r.name} — {c(`stage_${r.stage}`)}</li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
