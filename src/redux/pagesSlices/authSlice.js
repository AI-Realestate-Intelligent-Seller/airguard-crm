import { createSlice } from '@reduxjs/toolkit';
import { toast } from 'sonner';
import { ApiRequests } from '@/service/ApiRequests';
import { tokenStorage } from '@/utils/storage';
import { createApiThunk, thunkStatusState, addThunkStatusMatchers } from '@/helpers/asyncThunk';

// silent: the login form shows the error inline
export const loginAsyncThunk = createApiThunk(
  'auth/login',
  async ({ email, password }) => {
    const { data } = await ApiRequests.login({ email, password });
    // 2FA on: no tokens yet — the login page asks for the code
    if (data.twoFactorRequired) return { twoFactor: data };
    tokenStorage.set(data.tokens);
    return { user: data.user };
  },
  { silent: true }
);

/** Second sign-in step: { challengeToken, method, code } */
export const verifyLoginAsyncThunk = createApiThunk(
  'auth/verifyLogin',
  async (body) => {
    const { data } = await ApiRequests.verifyLogin(body);
    tokenStorage.set(data.tokens);
    return data.user;
  },
  { silent: true }
);

/** 2FA settings changes return the updated session user. */
export const confirmTotpAsyncThunk = createApiThunk('auth/confirmTotp', async (code) => {
  const { data } = await ApiRequests.confirmTotp(code);
  toast.success('Authenticator app turned on');
  return data;
}, { silent: true }); // errors are shown inside the dialog

export const confirmEmailTwoFactorAsyncThunk = createApiThunk('auth/confirmEmailTwoFactor', async (code) => {
  const { data } = await ApiRequests.confirmEmailTwoFactor(code);
  toast.success('Email codes turned on');
  return data;
}, { silent: true });

export const disableTwoFactorAsyncThunk = createApiThunk('auth/disableTwoFactor', async ({ method, password }) => {
  const { data } = await ApiRequests.disableTwoFactor(method, password);
  toast.success(method === 'totp' ? 'Authenticator app turned off' : 'Email codes turned off');
  return data;
}, { silent: true });

/** Restore the session on page load (silent: a missing/expired session is not an error). */
export const authenticateAsyncThunk = createApiThunk(
  'auth/authenticate',
  async () => {
    if (!tokenStorage.getAccess() && !tokenStorage.getRefresh()) return null;
    const { data } = await ApiRequests.getMe();
    return data;
  },
  { silent: true }
);

export const logoutAsyncThunk = createApiThunk(
  'auth/logout',
  async () => {
    const refreshToken = tokenStorage.getRefresh();
    try {
      if (refreshToken) await ApiRequests.logout({ refreshToken });
    } finally {
      tokenStorage.clear();
    }
    return true;
  },
  { silent: true }
);

export const updateMeAsyncThunk = createApiThunk('auth/updateMe', async (body) => {
  const { data } = await ApiRequests.updateMe(body);
  toast.success('Your profile was updated');
  return data;
});

/** Changing the password signs out every session (including this one) → back to login. */
export const uploadAvatarAsyncThunk = createApiThunk('auth/uploadAvatar', async (file) => {
  const { data } = await ApiRequests.uploadAvatar(file);
  toast.success('Profile picture updated');
  return data;
});

export const removeAvatarAsyncThunk = createApiThunk('auth/removeAvatar', async () => {
  const { data } = await ApiRequests.removeAvatar();
  toast.success('Profile picture removed');
  return data;
});

export const changePasswordAsyncThunk = createApiThunk('auth/changePassword', async (body) => {
  await ApiRequests.changePassword(body);
  tokenStorage.clear();
  toast.success('Password changed. Please sign in again.');
  return true;
});

const initialState = {
  user: null,
  initialized: false, // true once the first authenticate attempt finished
  ...thunkStatusState,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionExpired: (state) => {
      state.user = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginAsyncThunk.fulfilled, (state, { payload }) => {
        if (payload.user) state.user = payload.user;
      })
      .addCase(verifyLoginAsyncThunk.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(confirmTotpAsyncThunk.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(confirmEmailTwoFactorAsyncThunk.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(disableTwoFactorAsyncThunk.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(authenticateAsyncThunk.fulfilled, (state, { payload }) => {
        state.user = payload;
        state.initialized = true;
      })
      .addCase(authenticateAsyncThunk.rejected, (state) => {
        state.user = null;
        state.initialized = true;
      })
      .addCase(uploadAvatarAsyncThunk.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(removeAvatarAsyncThunk.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(updateMeAsyncThunk.fulfilled, (state, { payload }) => {
        state.user = payload;
      })
      .addCase(changePasswordAsyncThunk.fulfilled, (state) => {
        state.user = null;
      })
      .addMatcher(logoutAsyncThunk.settled, (state) => {
        state.user = null;
      });
    addThunkStatusMatchers(builder, 'auth');
  },
});

export const { sessionExpired } = authSlice.actions;
export default authSlice.reducer;
