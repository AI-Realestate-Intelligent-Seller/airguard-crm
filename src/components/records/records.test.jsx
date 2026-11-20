import { describe, expect, test } from 'vitest';
import { render, screen } from '@testing-library/react';
import { contactPayload, emptyContactValue, validateContactValue } from './ContactPicker';
import { bookingAccess } from '@/pages/demos/components/useBookingActions';
import GrowthChart from '@/pages/newsletter/components/GrowthChart';
import { formatDuration, formatResponseTime, toLocalInput } from '@/utils/format';

const newContact = (fields) => ({ ...emptyContactValue, mode: 'new', fields: { ...emptyContactValue.fields, ...fields } });

describe('contact picker value', () => {
  test('existing contact → contactId; new contact → trimmed fields', () => {
    expect(contactPayload({ mode: 'search', contact: { id: 'c1' } })).toEqual({ contactId: 'c1' });
    expect(contactPayload(newContact({ firstName: ' Amina ', email: 'a@b.co ' })).contact).toMatchObject({ firstName: 'Amina', email: 'a@b.co' });
  });

  test('validation', () => {
    expect(validateContactValue(emptyContactValue)).toHaveProperty('contact');
    expect(validateContactValue(newContact({}))).toMatchObject({ firstName: expect.any(String), email: expect.any(String) });
    expect(validateContactValue(newContact({ firstName: 'A', email: 'nope' }))).toHaveProperty('email');
    expect(validateContactValue(newContact({ firstName: 'A', phone: '+1 555' }))).toEqual({});
  });
});

describe('booking access', () => {
  const exec = { permissions: ['demos:read', 'demos:update'] };
  test('actions follow status and permissions', () => {
    expect(bookingAccess(exec, { status: 'requested', ownerId: null })).toMatchObject({ schedule: true, complete: false, cancel: true, claim: true, assign: false, delete: false });
    expect(bookingAccess(exec, { status: 'scheduled', ownerId: 'x' })).toMatchObject({ complete: true, noShow: true, claim: false });
    expect(bookingAccess(exec, { status: 'completed' })).toMatchObject({ schedule: false, cancel: false, reopen: false });
    expect(bookingAccess({ permissions: ['*'] }, { status: 'cancelled' })).toMatchObject({ reopen: true, delete: true, assign: true });
    expect(bookingAccess({ permissions: ['demos:read'] }, { status: 'requested' }).schedule).toBe(false);
  });
});

describe('growth chart', () => {
  test('renders legend and the table view', () => {
    const series = [
      { date: '2026-11-08', subscribed: 2, unsubscribed: 0, total: 10 },
      { date: '2026-11-09', subscribed: 1, unsubscribed: 1, total: 10 },
    ];
    render(<GrowthChart series={series} showTable />);
    expect(screen.getByText('Total subscribers')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });
});

describe('format helpers', () => {
  test('durations and response times', () => {
    expect(formatDuration(90)).toBe('1 h 30 min');
    expect(formatResponseTime(45)).toBe('45 min');
    expect(formatResponseTime(150)).toBe('2.5 h');
    expect(formatResponseTime(null)).toBe('—');
    expect(toLocalInput(new Date(2026, 10, 12, 9, 5))).toBe('2026-11-12T09:05');
  });
});
