import { forwardRef, useState } from 'react';
import { Eye, EyeOff, KeyRound, Wand2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import { generatePassword, passwordStrength } from '@/utils/password';
import { Input } from './Field';
import { IconButton } from './Button';
import CopyButton from './CopyButton';

const meterColors = ['bg-navy-200', 'bg-danger-600', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-600'];

/** Password field with show/hide, optional generator + copy, and a strength meter. */
const PasswordInput = forwardRef(function PasswordInput({ value, onChange, generator, meter, error, ...props }, ref) {
  const [visible, setVisible] = useState(false);
  const { score, label } = passwordStrength(value);

  return (
    <div className="space-y-2">
      <Input
        ref={ref}
        type={visible ? 'text' : 'password'}
        icon={KeyRound}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        className={cn(generator ? 'pr-28' : 'pr-10', visible && 'font-mono tracking-wide')}
        trailing={
          <div className="flex items-center">
            {generator && value && <CopyButton value={value} label="Copy password" size="xs" />}
            {generator && (
              <IconButton
                icon={Wand2}
                label="Generate strong password"
                size="xs"
                onClick={() => {
                  onChange(generatePassword());
                  setVisible(true);
                }}
              />
            )}
            <IconButton icon={visible ? EyeOff : Eye} label={visible ? 'Hide password' : 'Show password'} size="xs" onClick={() => setVisible((v) => !v)} />
          </div>
        }
        {...props}
      />
      {meter && value && (
        <div className="flex items-center gap-3" aria-live="polite">
          <div className="flex flex-1 gap-1">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={cn('h-1 flex-1 rounded-full transition-colors duration-300', i <= score ? meterColors[score] : 'bg-mist-300')} />
            ))}
          </div>
          <span className="w-16 text-right text-xs font-medium text-muted">{label}</span>
        </div>
      )}
    </div>
  );
});

export default PasswordInput;
