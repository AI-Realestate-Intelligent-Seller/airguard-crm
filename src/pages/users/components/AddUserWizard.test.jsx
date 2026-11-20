import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import AddUserWizard from './AddUserWizard';
import { makeStore, opsUser, roles } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/service/ApiRequests', () => ({ ApiRequests: { createUser: vi.fn() } }));

const setup = (opts) => {
  const user = userEvent.setup();
  const onCreated = vi.fn();
  render(
    <Provider store={makeStore(opts)}>
      <MemoryRouter>
        <AddUserWizard open onClose={() => {}} onCreated={onCreated} />
      </MemoryRouter>
    </Provider>
  );
  return { user, onCreated };
};

describe('AddUserWizard', () => {
  beforeEach(() => {
    vi.mocked(ApiRequests.createUser).mockReset();
  });

  test('validates each step, then creates the user and shows credentials', async () => {
    vi.mocked(ApiRequests.createUser).mockImplementation(async (body) => ({
      data: { id: 'new', ...body, fullName: 'Sara Khan', role: roles[2] },
    }));
    const { user, onCreated } = setup();

    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/first name/i), 'Sara');
    await user.type(screen.getByLabelText(/last name/i), 'Khan');
    await user.type(screen.getByLabelText(/work email/i), 'not-an-email');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/work email/i));
    await user.type(screen.getByLabelText(/work email/i), 'sara@airguard.local');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // step 2: role required
    await user.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText('Choose a role to continue')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /sales executive/i }));
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // step 3: generated password is valid
    const pw = screen.getByLabelText(/temporary password/i);
    expect(pw.value).toHaveLength(14);
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // review
    expect(screen.getByText('sara@airguard.local')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /create user/i }));

    expect(ApiRequests.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: 'Sara', lastName: 'Khan', email: 'sara@airguard.local', roleId: 'r-sales', isActive: true })
    );
    expect(await screen.findByText(/sara khan is all set/i)).toBeInTheDocument();
    expect(onCreated).toHaveBeenCalled();
  });

  test('duplicate email returns to step 1 with an inline error', async () => {
    vi.mocked(ApiRequests.createUser).mockRejectedValue({ response: { status: 409, data: { message: 'A user with this email already exists' } } });
    const { user } = setup();
    await user.type(screen.getByLabelText(/first name/i), 'Sara');
    await user.type(screen.getByLabelText(/work email/i), 'dupe@airguard.local');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.click(screen.getByRole('radio', { name: /sales executive/i }));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.click(screen.getByRole('button', { name: /continue/i }));
    await user.click(screen.getByRole('button', { name: /create user/i }));
    expect(await screen.findByText('A user with this email already exists')).toBeInTheDocument();
    expect(screen.getByLabelText(/work email/i)).toHaveValue('dupe@airguard.local');
  });

  test('non-super admins are not offered the Super Admin role', async () => {
    const { user } = setup({ user: opsUser });
    await user.type(screen.getByLabelText(/first name/i), 'Sara');
    await user.type(screen.getByLabelText(/work email/i), 's@airguard.local');
    await user.click(screen.getByRole('button', { name: /continue/i }));
    const group = screen.getByRole('radiogroup', { name: 'Role' });
    expect(within(group).queryByRole('radio', { name: /super admin/i })).not.toBeInTheDocument();
    expect(within(group).getAllByRole('radio')).toHaveLength(2);
  });
});
