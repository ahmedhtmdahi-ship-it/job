import {getTranslations} from 'next-intl/server';
import {notFound} from 'next/navigation';
import CohortReport, {type CohortReportLabels} from '@/components/reports/CohortReport';
import {getAuditTrail, getCohortReport} from '@/actions/cohort.actions';
import ExportCsvButton from '@/components/cohorts/ExportCsvButton';

export async function generateMetadata(){const t=await getTranslations('cohortReport');return {title:t('title')};}

// Real cohort report: counts only; names only for learners who opted in; amounts never shown.
export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const t=await getTranslations('cohortReport');
  const c=await getTranslations('cohorts');
  const o=await getTranslations('outcomes');
  let report;
  try { report=await getCohortReport(id); }
  catch(error){ if(error instanceof Error && error.message==='notFound') notFound(); throw error; }
  const trail=await getAuditTrail(id);
  const labels: CohortReportLabels = {
    title:t('title'),cohortLabel:t('cohortLabel'),asOfLabel:t('asOfLabel'),sizeLabel:t('sizeLabel'),window:t('window'),
    eligible:t('eligible'),paid:t('paid'),rate:t('rate'),d30:t('d30'),d60:t('d60'),d90:t('d90'),
    suppressed:t('suppressed'),demoBanner:t('demoBanner'),print:t('print'),notAvailable:t('notAvailable'),
  };
  return (
    <div dir="rtl" data-testid="cohort-report-page">
      <div className="hidden space-y-1 px-6 pt-6 print:block" data-testid="funder-print-header">
        <p className="text-lg font-semibold">{c('printHeading')}</p>
        <p className="text-sm">{c('printNote')}</p>
      </div>
      <CohortReport demo={false} cohortName={`${report.cohortName} — ${report.institutionName}`} asOf={report.asOf} result={report.payout} labels={labels}/>
      <section className="space-y-2 px-6 pb-6">
        <p className="text-sm">{c('startDate')}: <bdi dir="ltr">{report.startDate}</bdi>{report.graduationDate ? <> · {c('graduationDate')}: <bdi dir="ltr">{report.graduationDate}</bdi></> : null}</p>
        <p className="text-sm">{c('enrolledLabel')}: {report.enrolled}</p>
        <div className="space-y-2 print:hidden" data-testid="roster-section">
          <h2 className="text-lg font-semibold">{c('rosterTitle')}</h2>
          {report.roster.length===0 ? <p className="text-muted-foreground">{c('empty')}</p> : (
            <ul className="list-disc ps-5">
              {report.roster.map((r,i)=><li key={`${r.name}-${i}`}>{r.name} — {c(`stage_${r.stage}`)}</li>)}
            </ul>
          )}
        </div>
        {report.funnel ? (
          <>
            <h2 className="text-lg font-semibold">{c('funnelTitle')}</h2>
            <p className="text-muted-foreground text-sm">{c('funnelNote')}</p>
            <ol className="list-decimal ps-5" data-testid="funnel">
              {(['applied','responded','interviewed','hired','paid'] as const).map((st)=>(
                <li key={st}>{o(`stage_${st}`)}: {report.funnel![st]}</li>
              ))}
            </ol>
          </>
        ) : null}
        <ExportCsvButton cohortId={report.cohortId}/>
        <div className="space-y-2 print:hidden">
        <h2 className="text-lg font-semibold">{c('auditTitle')}</h2>
        <ul className="text-muted-foreground list-disc ps-5 text-sm" data-testid="audit-trail">
          {trail.map((a,i)=>(
            <li key={i}>
              <bdi dir="ltr">{a.createdAt.toISOString().slice(0,16).replace('T',' ')}</bdi> UTC — {c(`audit_${a.action}`)} — {a.suppressed?c('auditSuppressed'):c('auditCounts',{counted:a.countedLearners,names:a.namesShown})}
            </li>
          ))}
        </ul>
        </div>
      </section>
    </div>
  );
}
