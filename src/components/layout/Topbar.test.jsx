import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { makeStore } from '@/test/fixtures';
import { ApiRequests } from '@/service/ApiRequests';
import { tokenStorage } from '@/utils/storage';
import Topbar from './Topbar';

vi.mock('@/service/ApiRequests', () => ({ ApiRequests: { logout: vi.fn() } }));

const renderTopbar = () =>
  render(
    <Provider store={makeStore()}>
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Topbar onMenuClick={() => {}} onSearchClick={() => {}} />} />
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );

beforeEach(() => {
  ApiRequests.logout.mockReset();
});

describe('Topbar sign out', () => {
  test('shows a blocking "Signing out" state, ignores repeat clicks, then goes to login', async () => {
    let finish;
    ApiRequests.logout.mockReturnValue(new Promise((r) => (finish = r)));
    vi.spyOn(tokenStorage, 'getRefresh').mockReturnValue('r');
    const user = userEvent.setup();
    renderTopbar();

    await user.click(screen.getByRole('button', { name: /root/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    expect(screen.getByRole('alertdialog', { name: 'Signing out' })).toBeInTheDocument();

    // try again while the request is still running
    await user.click(screen.getByRole('button', { name: /root/i }));
    const again = screen.queryByRole('menuitem', { name: 'Sign out' });
    if (again) await user.click(again);
    expect(ApiRequests.logout).toHaveBeenCalledTimes(1);

    finish({ data: {} });
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});
