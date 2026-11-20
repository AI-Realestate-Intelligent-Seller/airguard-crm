import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { IconButton } from './Button';

export default function CopyButton({ value, label = 'Copy', size = 'sm' }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };
  return <IconButton icon={copied ? Check : Copy} label={copied ? 'Copied' : label} size={size} onClick={copy} className={copied ? 'text-emerald-600' : undefined} />;
}
