import { getCurrentUser } from '@/lib/auth-helpers';
import ThreadNotesView from '@/components/ThreadNotesView';

export const metadata = { title: 'thread notes' };

export const dynamic = 'force-dynamic';

export default async function ThreadNotesPage() {
  const user = await getCurrentUser();
  return <ThreadNotesView signedIn={!!user} />;
}
