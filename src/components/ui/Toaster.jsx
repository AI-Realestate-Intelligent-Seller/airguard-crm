import { Toaster as SonnerToaster } from 'sonner';
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';

const chip = (tone, Icon, spin) => (
  <span className={`flex size-8 items-center justify-center rounded-lg ${tone}`}>
    <Icon className={`size-4 ${spin ? 'animate-spin' : ''}`} strokeWidth={2.25} />
  </span>
);

/**
 * App-wide toasts (sonner), styled with the CRM theme: white card, tone chip, danger red on errors.
 * Use anywhere: import { toast } from 'sonner'; toast.success('Saved'), toast.error(…), toast.warning(…), toast.info(…).
 */
export default function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      duration={4000}
      visibleToasts={4}
      expand
      gap={10}
      offset={20}
      closeButton
      icons={{
        success: chip('bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200', CheckCircle2),
        error: chip('bg-danger-50 text-danger-600 ring-1 ring-danger-200', XCircle),
        warning: chip('bg-amber-50 text-amber-600 ring-1 ring-amber-200', AlertTriangle),
        info: chip('bg-navy-50 text-navy-700 ring-1 ring-navy-200', Info),
        loading: chip('bg-mist-200 text-navy-700', Loader2, true),
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'group pointer-events-auto relative flex w-[360px] max-w-[calc(100vw-2rem)] items-center gap-3 overflow-hidden rounded-xl border border-line bg-white py-3 pr-9 pl-3 font-sans shadow-pop ' +
            'before:absolute before:inset-y-0 before:left-0 before:w-1 data-[type=success]:before:bg-emerald-500 data-[type=error]:before:bg-danger-500 data-[type=warning]:before:bg-amber-500 data-[type=info]:before:bg-navy-700 data-[type=loading]:before:bg-navy-300',
          icon: 'shrink-0 m-0 size-8 flex items-center justify-center',
          content: 'min-w-0 flex-1',
          title: 'text-[13.5px] leading-snug font-semibold text-ink',
          description: 'mt-0.5 text-[12.5px] leading-snug text-muted',
          actionButton: 'shrink-0 rounded-md bg-navy-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-800',
          cancelButton: 'shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium text-navy-600 hover:bg-mist-100',
          closeButton:
            '!absolute !top-1/2 !right-2 !left-auto !-translate-y-1/2 !translate-x-0 flex size-6 cursor-pointer items-center justify-center rounded-md !border-0 !bg-transparent text-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:!bg-mist-100 hover:text-ink focus-visible:opacity-100',
        },
      }}
    />
  );
}
