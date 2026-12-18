import {getTranslations} from 'next-intl/server';
import {notFound} from 'next/navigation';
import {getProposalData} from '@/actions/proposal.actions';
import {getOutcome} from '@/actions/outcome.actions';
import ProposalEditor from '@/components/proposals/ProposalEditor';
import OutcomeTracker from '@/components/outcomes/OutcomeTracker';
import {toIsoDay} from '@/lib/outcomes/lifecycle';
export async function generateMetadata(){const t=await getTranslations('proposals');return {title:t('title')};}
export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  try {
    const data=await getProposalData(id);
    const editor=<ProposalEditor key={`${data.proposal.version}-${data.proposal.updatedAt.toISOString()}-${data.profileHash}`} data={data}/>;
    if(!data.proposal.appliedAt) return editor;
    const {outcome,appliedAt}=await getOutcome(id);
    const initial={
      appliedAt:toIsoDay(appliedAt),
      respondedAt:toIsoDay(outcome?.respondedAt),
      interviewedAt:toIsoDay(outcome?.interviewedAt),
      hiredAt:toIsoDay(outcome?.hiredAt),
      paidAt:toIsoDay(outcome?.paidAt),
      paidAmount:outcome?.paidAmount??null,
      paidCurrency:outcome?.paidCurrency??null,
      verificationMethod:outcome?.verificationMethod??null,
      verificationNote:outcome?.verificationNote??'',
      version:outcome?.version??0,
    };
    return <>{editor}<div className="p-4"><OutcomeTracker key={initial.version} opportunityId={id} initial={initial} today={new Date().toISOString().slice(0,10)}/></div></>;
  } catch(error) {
    if(error instanceof Error && error.message==='notFound') notFound();
    throw error;
  }
}
