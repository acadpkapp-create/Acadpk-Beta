import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase-server';
import AnalyticsClient from './analytics-client';

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  // Fetch complete institute profile including branding & stamps
  const { data: institute } = await supabase
    .from('institutes')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  return (
    <AnalyticsClient 
      instituteId={institute?.id || null} 
      instituteName={institute?.name || 'AcadPK Portal'} 
      instituteProfile={institute || null}
    />
  );
}