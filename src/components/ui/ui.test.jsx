import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { Button, ConfirmDialog, Select } from '@/components/ui';
import PermissionMatrix from '@/components/roles/PermissionMatrix';
import { makeStore } from '@/test/fixtures';

describe('Button', () => {
  test('loading disables the button', () => {
    render(<Button loading>Save</Button>);
    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled();
  });
});

describe('Select', () => {
  function Harness() {
    const [v, setV] = useState('a');
    return (
      <Select aria-label="Fruit" value={v} onChange={setV} options={[{ value: 'a', label: 'Apple' }, { value: 'b', label: 'Banana' }, { value: 'c', label: 'Cherry', description: 'Red' }]} />
    );
  }
  test('opens with keyboard and selects with arrows + Enter', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const combo = screen.getByRole('combobox', { name: 'Fruit' });
    expect(combo).toHaveTextContent('Apple');
    combo.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(combo).toHaveTextContent('Cherry');
  });
  test('click an option', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('combobox'));
    await user.click(screen.getByRole('option', { name: /banana/i }));
    expect(screen.getByRole('combobox')).toHaveTextContent('Banana');
  });
});

describe('ConfirmDialog', () => {
  test('requires typing the confirmation text', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<ConfirmDialog open onClose={() => {}} onConfirm={onConfirm} title="Delete?" confirmLabel="Delete" confirmText="sara@x.io" />);
    const btn = screen.getByRole('button', { name: 'Delete' });
    expect(btn).toBeDisabled();
    await user.type(screen.getByLabelText(/to confirm/i), 'SARA@x.io');
    expect(btn).toBeEnabled();
    await user.click(btn);
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe('PermissionMatrix', () => {
  function Harness({ initial, spy }) {
    const [v, setV] = useState(initial);
    return (
      <PermissionMatrix
        value={v}
        onChange={(next) => {
          spy(next);
          setV(next);
        }}
      />
    );
  }
  test('granting an action also grants View; removing View clears the module', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(
      <Provider store={makeStore()}>
        <Harness initial={['dashboard:read']} spy={spy} />
      </Provider>
    );
    await user.click(screen.getByRole('checkbox', { name: 'Edit Sales' }));
    expect(spy).toHaveBeenLastCalledWith(expect.arrayContaining(['sales:read', 'sales:update']));
    await user.click(screen.getByRole('checkbox', { name: 'View Sales' }));
    expect(spy.mock.lastCall[0].filter((p) => p.startsWith('sales:'))).toEqual([]);
    await user.click(screen.getByRole('checkbox', { name: 'All Users permissions' }));
    expect(spy.mock.lastCall[0]).toEqual(expect.arrayContaining(['users:read', 'users:create', 'users:update', 'users:delete']));
  });
  test('read-only + wildcard display', () => {
    render(
      <Provider store={makeStore()}>
        <PermissionMatrix value={['sales:*']} />
      </Provider>
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Allowed')).toHaveLength(5);
  });
});
