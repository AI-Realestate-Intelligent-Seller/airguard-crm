import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { History, SearchX } from 'lucide-react';
import { Card, CardBody, EmptyState, PageHeader, Pagination, SearchInput, Select } from '@/components/ui';
import ActivityFeed from '@/components/activity/ActivityFeed';
import { activityFilterOptions } from '@/components/activity/activityMeta';
import { getActivityAsyncThunk } from '@/redux/pagesSlices/activitySlice';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

const RANGES = [
  { value: '', label: 'Any time' },
  { value: '1', label: 'Last 24 hours' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
];

export default function ActivityPage() {
  const dispatch = useDispatch();
  const { list, loadings } = useSelector((s) => s.activity);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [range, setRange] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const q = useDebouncedValue(search, 300);

  useEffect(() => setPage(1), [q, action, range, limit]);

  useEffect(() => {
    const params = { page, limit };
    if (q) params.search = q;
    if (action) params.action = action;
    if (range) params.from = new Date(Date.now() - Number(range) * 86400000).toISOString();
    dispatch(getActivityAsyncThunk(params));
  }, [dispatch, page, limit, q, action, range]);

  const filtered = q || action || range;

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'Activity log' }]}
        title="Activity log"
        description="A tamper-proof audit trail of sign-ins and every change to users and roles."
      />
      <Card className="animate-slide-up">
        <div className="flex flex-col gap-3 border-b border-line bg-surface-muted/60 px-5 py-3 md:flex-row md:items-center">
          <SearchInput value={search} onChange={setSearch} placeholder="Search people or descriptions…" className="md:max-w-sm" aria-label="Search activity" />
          <div className="flex flex-wrap gap-2">
            <Select size="sm" className="w-52" aria-label="Activity type" value={action} onChange={setAction} options={activityFilterOptions} />
            <Select size="sm" className="w-40" aria-label="Time range" value={range} onChange={setRange} options={RANGES} />
          </div>
        </div>
        <CardBody className="py-6">
          {!loadings.getActivity && !list.results.length ? (
            <EmptyState icon={filtered ? SearchX : History} title={filtered ? 'Nothing matches these filters' : 'No activity yet'} description="Sign-ins and changes made in the CRM show up here." compact />
          ) : (
            <div className={loadings.getActivity && list.results.length ? 'opacity-60 transition-opacity' : undefined}>
              <ActivityFeed items={list.results} loading={loadings.getActivity && !list.results.length} skeleton={8} />
            </div>
          )}
        </CardBody>
        <div className="border-t border-line">
          <Pagination {...list} onPageChange={setPage} onLimitChange={setLimit} pageSizes={[25, 50, 100]} />
        </div>
      </Card>
    </div>
  );
}
