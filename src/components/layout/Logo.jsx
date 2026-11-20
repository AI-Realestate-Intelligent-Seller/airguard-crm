import { cn } from '@/utils/cn';
import logo from "../../../public/logo.png";

export function LogoMark({ className }) {
  return (
    <span className={cn('relative flex  shrink-0 items-center justify-center text-navy-950', className)}>
      <img src={logo} alt="AirGuard CRM" className="size-[50px]" />
    </span>
  );
}

export default function Logo({ collapsed, light = true }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      {!collapsed && (
        <span className={cn('font-display text-[15px] font-semibold tracking-wide whitespace-nowrap', light ? 'text-white' : 'text-ink')}>
          AIRGUARD <span className={cn('font-medium', light ? 'text-aqua-400' : 'text-aqua-700')}>CRM</span>
        </span>
      )}
    </span>
  );
}
