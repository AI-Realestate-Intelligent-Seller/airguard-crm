import { AtSign, Globe, Hand, MessageCircle, PenLine, Phone, Share2 } from 'lucide-react';
import { Tooltip } from '@/components/ui';
import { optionLabel, useOptions } from '@/hooks/useOptions';

const CHANNEL_ICONS = { web: Globe, email: AtSign, phone: Phone, whatsapp: MessageCircle, social: Share2, walk_in: Hand, manual: PenLine };

/** Small icon for how the inquiry arrived. */
export function ChannelIcon({ channel, className = 'size-3.5' }) {
  const channels = useOptions('inquiryChannels');
  const Icon = CHANNEL_ICONS[channel] || PenLine;
  return (
    <Tooltip content={optionLabel(channels, channel)}>
      <Icon className={className} aria-label={optionLabel(channels, channel)} />
    </Tooltip>
  );
}

export const inquiryPath = (q) => `/inquiries/${q.inbox?.key || 'all'}/${q.id}`;
