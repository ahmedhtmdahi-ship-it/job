import {getTranslations} from 'next-intl/server';
import {getMyCohorts} from '@/actions/cohort.actions';
import CohortsHub from '@/components/cohorts/CohortsHub';

export async function generateMetadata(){const t=await getTranslations('cohorts');return {title:t('title')};}

export default async function Page(){
  return <CohortsHub data={await getMyCohorts()}/>;
}
