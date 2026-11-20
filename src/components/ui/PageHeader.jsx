import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/** breadcrumbs: [{ label, to? }] */
export default function PageHeader({ title, description, actions, breadcrumbs, children }) {
  return (
    <div className="mb-6 animate-slide-up">
      {breadcrumbs?.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-xs font-medium text-muted">
          {breadcrumbs.map((b, i) => (
            <span key={b.label} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5 text-subtle" />}
              {b.to ? (
                <Link to={b.to} className="hover:text-ink">
                  {b.label}
                </Link>
              ) : (
                <span className="text-navy-700">{b.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      {(title || actions) && (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            {title && <h1 className="text-[26px] leading-tight font-semibold">{title}</h1>}
            {description && <p className="mt-1 max-w-2xl text-[13.5px] text-muted">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
