import { AlertCircle, BarChart3, MessagesSquare, ShieldCheck } from 'lucide-react';
import Logo from '@/components/layout/Logo';

const highlights = [
  { icon: MessagesSquare, title: 'Every inquiry, answered', text: 'Route customer requests to the right person.' },
  { icon: BarChart3, title: 'A pipeline you can trust', text: 'Track deals from first call to delivery.' },
  { icon: ShieldCheck, title: 'Access by role', text: 'Each teammate sees exactly what they need.' },
];

/** Split layout shared by the guest pages (sign in, forgot password): brand panel + form column. */
export default function AuthShell({ children }) {
  return (
    <div className="grid min-h-full bg-mist-100 lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-aqua-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-48 -left-24 size-[420px] rounded-full bg-mist-200/10 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '28px 28px' }}
        />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative my-auto max-w-md">
          <h1 className="text-[40px] leading-[1.15] font-semibold text-white">
            Breathe <span className="text-aqua-400">easy.</span>
            <br />
            Run the whole team from one place.
          </h1>
          <ul className="mt-10 space-y-5">
            {highlights.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex animate-slide-up gap-4" style={{ animationDelay: `${150 + i * 90}ms`, animationFillMode: 'backwards' }}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-aqua-400 ring-1 ring-white/10">
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold text-white">{title}</span>
                  <span className="block text-sm text-navy-200">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-navy-300">© {new Date().getFullYear()} AirGuard Health · Internal use only</p>
      </aside>

      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[380px] animate-slide-up">
          <div className="mb-10 lg:hidden">
            <Logo light={false} />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

/** Error banner used above guest forms. */
export function FormAlert({ children }) {
  return (
    <div role="alert" className="flex animate-scale-in items-start gap-2.5 rounded-xl border border-danger-200 bg-danger-50 px-3.5 py-3 text-[13px] text-danger-900">
      <AlertCircle className="mt-px size-4 shrink-0 text-danger-600" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Round icon tile at the top of a guest step. */
export function StepIcon({ icon: Icon }) {
  return (
    <span className="flex size-12 items-center justify-center rounded-2xl bg-navy-900 text-aqua-400">
      <Icon className="size-6" />
    </span>
  );
}
