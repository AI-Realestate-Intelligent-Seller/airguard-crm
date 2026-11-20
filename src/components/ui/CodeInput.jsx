import { useEffect, useRef } from 'react';
import { cn } from '@/utils/cn';

/**
 * 6-box one-time code input. Typing moves forward, Backspace moves back, pasting fills all boxes.
 * value: string of digits; onComplete fires when all boxes are filled.
 */
export default function CodeInput({ value, onChange, onComplete, length = 6, disabled, error, autoFocus, 'aria-label': ariaLabel = 'Verification code' }) {
  const refs = useRef([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const setAt = (index, digit) => {
    const next = digits.slice();
    next[index] = digit;
    const joined = next.join('').slice(0, length);
    onChange(joined);
    if (next.every(Boolean)) onComplete?.(joined);
  };

  const fill = (text, start = 0) => {
    const clean = text.replace(/\D/g, '').slice(0, length - start);
    if (!clean) return;
    const next = digits.slice();
    clean.split('').forEach((d, i) => {
      next[start + i] = d;
    });
    const joined = next.join('');
    onChange(joined);
    refs.current[Math.min(start + clean.length, length - 1)]?.focus();
    if (next.every(Boolean)) onComplete?.(joined);
  };

  return (
    <div className="flex justify-between gap-2" role="group" aria-label={ariaLabel}>
      {digits.map((d, i) => (
        <input
          // eslint-disable-next-line react/no-array-index-key
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          aria-label={`Digit ${i + 1}`}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '');
            if (v.length > 1) return fill(v, i); // autofill / paste into one box
            setAt(i, v);
            if (v && i < length - 1) refs.current[i + 1]?.focus();
            return undefined;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) {
              e.preventDefault();
              setAt(i - 1, '');
              refs.current[i - 1]?.focus();
            } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
            else if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => {
            e.preventDefault();
            fill(e.clipboardData.getData('text'), i);
          }}
          className={cn(
            'h-13 w-full min-w-0 rounded-xl border bg-white text-center font-mono text-[22px] font-semibold text-ink transition-shadow focus:border-navy-400 focus:shadow-ring focus:outline-none disabled:bg-mist-100',
            error ? 'border-danger-500' : 'border-line-strong',
            d && !error && 'border-navy-300'
          )}
        />
      ))}
    </div>
  );
}
