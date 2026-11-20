import { History } from 'lucide-react';
import ActivityFeed from '@/components/activity/ActivityFeed';
import { EmptyState } from '@/components/ui';

/** Audit trail for one record (booking, ticket, book). */
export default function RecordTimeline({ items, loading }) {
  if (!loading && !items?.length) return <EmptyState icon={History} title="No history yet" compact />;
  return <ActivityFeed items={items || []} loading={loading} skeleton={3} />;
}
