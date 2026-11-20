import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-navy-900 text-aqua-400">
        <Compass className="size-7" />
      </span>
      <p className="font-display text-6xl font-semibold text-ink">404</p>
      <p className="text-muted">We couldn’t find that page.</p>
      <Link to="/dashboard" className="rounded-lg bg-navy-900 px-4 py-2 text-[13.5px] font-medium text-white hover:bg-navy-800">
        Back to dashboard
      </Link>
    </div>
  );
}
