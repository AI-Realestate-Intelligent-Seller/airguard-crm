import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConversationThread, MessageComposer, replyAllCc } from './Conversation';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
import { toast } from 'sonner';

const contact = { firstName: 'Nadia', email: 'nadia@hospital.test' };
const statuses = [
  { value: 'open', label: 'Open' },
  { value: 'pending', label: 'Waiting on customer' },
];

describe('reply-all suggestions', () => {
  test('copies whoever was on the latest email (not the customer, not internal notes)', () => {
    const messages = [
      { id: 1, authorType: 'staff', channel: 'email', emailCc: ['old@x.test'] },
      { id: 2, authorType: 'customer', channel: 'email', emailFrom: 'ali@hospital.test', emailCc: ['Nadia@hospital.test', 'finance@hospital.test'] },
      { id: 3, authorType: 'staff', isInternal: true, body: 'note' },
    ];
    expect(replyAllCc(messages, contact.email)).toEqual(['finance@hospital.test', 'ali@hospital.test']);
    expect(replyAllCc([{ id: 1, authorType: 'customer', channel: 'web' }], contact.email)).toEqual([]);
  });
});

describe('Cc / Bcc on replies', () => {
  test('pre-fills reply-all Cc, adds Bcc, sends both and reports the count', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn(async (body) => ({ payload: { email: { to: contact.email, cc: body.cc, bcc: body.bcc, sent: true } } }));
    render(<MessageComposer record={{ status: 'open', contact }} statuses={statuses} onSend={onSend} copies suggestedCc={['ali@hospital.test']} />);

    expect(screen.getByText('ali@hospital.test')).toBeInTheDocument(); // Cc open and filled
    const bcc = screen.getByRole('textbox', { name: /bcc recipients/i });
    await user.type(bcc, 'boss@airguard.test, nope{Enter}');
    expect(screen.getByText('boss@airguard.test')).toBeInTheDocument();
    expect(screen.getByText(/not an email address: nope/i)).toBeInTheDocument();
    await user.clear(bcc);
    // the customer can't be copied
    await user.type(screen.getByRole('textbox', { name: /^cc recipients/i }), 'nadia@hospital.test{Enter}');
    expect(screen.getByText('The customer already gets this reply')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Message' }), 'Quote attached.');
    await user.click(screen.getByRole('button', { name: /send reply/i }));
    expect(onSend).toHaveBeenCalledWith(expect.objectContaining({ kind: 'reply', body: 'Quote attached.', cc: ['ali@hospital.test'], bcc: ['boss@airguard.test'], status: 'pending' }));
    expect(toast.success).toHaveBeenCalledWith('Reply emailed to nadia@hospital.test and 2 others');
  });

  test('hidden until asked for; never offered for notes or customers without email', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<MessageComposer record={{ status: 'open', contact }} statuses={statuses} onSend={vi.fn()} copies />);
    expect(screen.queryByRole('textbox', { name: /cc recipients/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add cc \/ bcc/i }));
    expect(screen.getByRole('textbox', { name: /^cc recipients/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /internal note/i }));
    expect(screen.queryByRole('textbox', { name: /cc recipients/i })).not.toBeInTheDocument();

    rerender(<MessageComposer record={{ status: 'open', contact: { firstName: 'X' } }} statuses={statuses} onSend={vi.fn()} copies />);
    expect(screen.queryByRole('button', { name: /add cc \/ bcc/i })).not.toBeInTheDocument();
  });

  test('the thread shows who was copied and who else wrote in', () => {
    render(
      <ConversationThread
        contact={contact}
        messages={[
          { id: 'a', authorType: 'staff', author: { firstName: 'Sara' }, body: 'Quote attached.', channel: 'email', emailCc: ['ali@hospital.test'], emailBcc: ['boss@airguard.test'], createdAt: '2026-11-11T10:00:00Z' },
          { id: 'b', authorType: 'customer', body: 'Approved.', channel: 'email', emailFrom: 'ali@hospital.test', createdAt: '2026-11-11T11:00:00Z' },
        ]}
      />
    );
    expect(screen.getByText('Cc: ali@hospital.test')).toBeInTheDocument();
    expect(screen.getByText('Bcc: boss@airguard.test')).toBeInTheDocument();
    expect(screen.getAllByText('ali@hospital.test')[0]).toBeInTheDocument(); // sender shown instead of the customer's name
  });
});
