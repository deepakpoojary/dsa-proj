import { getCurrentUser } from '@/lib/auth-helpers';
import ApplicationsView from '@/components/ApplicationsView';

export const metadata = { title: 'job applications' };

export const dynamic = 'force-dynamic';

export default async function ApplicationsPage() {
  const user = await getCurrentUser();
  return <ApplicationsView signedIn={!!user} />;
}
