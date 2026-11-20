/** Turn an axios error into a human-readable message. */
export const getErrorMessage = (error) => {
  if (error?.code === 'ERR_NETWORK') return 'Server is unavailable. Please try again.';
  return error?.response?.data?.message || error?.message || 'Something went wrong';
};
