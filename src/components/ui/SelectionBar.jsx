import { X } from 'lucide-react';
import { IconButton } from './Button';

/** Bar shown while rows are selected: "3 selected", the actions, and a clear button. */
export default function SelectionBar({ count, noun = 'item', onClear, children }) {
  if (!count) return null;
  return (
    <div className="flex animate-fade-in flex-wrap items-center gap-2 border-b border-line bg-brand-50 px-5 py-2.5" role="region" aria-label="Selected rows">
      <IconButton icon={X} size="xs" label="Clear the selection" onClick={onClear} />
      <p className="mr-auto text-[13px] font-semibold text-navy-900 tabular">
        {count} {count === 1 ? noun : `${noun}s`} selected
      </p>
      {children}
    </div>
  );
}
