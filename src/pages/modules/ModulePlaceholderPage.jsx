import { Card, EmptyState, PageHeader } from '@/components/ui';

/** Placeholder for CRM modules that are next on the roadmap. */
export default function ModulePlaceholderPage({ title, description, icon }) {
  return (
    <div>
      <PageHeader breadcrumbs={[{ label: 'Workspace' }, { label: title }]} title={title} description={description} />
      <Card className="animate-slide-up">
        <EmptyState
          icon={icon}
          title={`${title} is coming next`}
          description="Access to this module is already controlled by roles, so the right people will see it as soon as it ships."
        />
      </Card>
    </div>
  );
}
