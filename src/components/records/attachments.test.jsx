import { beforeAll, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Attachments, { formatBytes } from './Attachments';
import { ConversationThread } from './Conversation';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeAll(() => {
  URL.createObjectURL = vi.fn(() => 'blob:mock');
  URL.revokeObjectURL = vi.fn();
});

const files = [
  { id: 'a1', filename: 'floor-plan.pdf', mimeType: 'application/pdf', size: 245760, available: true },
  { id: 'a2', filename: 'site.jpg', mimeType: 'image/jpeg', size: 51200, available: true },
  { id: 'a3', filename: 'photos.zip', mimeType: 'application/zip', size: 9437184, available: false, skippedReason: 'Larger than 4 MB: open it in the mailbox' },
];

describe('email attachments', () => {
  test('sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(245760)).toBe('240 KB');
    expect(formatBytes(9437184)).toBe('9 MB');
  });

  test('lists files, previews images, downloads through the API, flags files that were not imported', async () => {
    const user = userEvent.setup();
    const load = vi.fn(async () => ({ data: new Blob(['x']) }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<Attachments attachments={files} load={load} />);

    expect(screen.getByText('floor-plan.pdf')).toBeInTheDocument();
    expect(screen.getByText('240 KB')).toBeInTheDocument();
    expect(screen.getByText('9 MB · not imported')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /download photos.zip/i })).not.toBeInTheDocument();
    await waitFor(() => expect(load).toHaveBeenCalledWith(files[1])); // image thumbnail

    await user.click(screen.getByRole('button', { name: /download floor-plan.pdf/i }));
    expect(load).toHaveBeenCalledWith(files[0]);
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  test('shown under a received email in the conversation', () => {
    render(<ConversationThread contact={{ firstName: 'Amina' }} loadAttachment={vi.fn(async () => ({ data: new Blob() }))} messages={[{ id: 'm1', authorType: 'customer', channel: 'email', body: 'See attached', createdAt: '2026-11-11T10:00:00Z', attachments: [files[0]] }]} />);
    expect(screen.getByRole('button', { name: /open floor-plan.pdf/i })).toBeInTheDocument();
  });
});
