import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getStaffAsyncThunk } from '@/redux/pagesSlices/staffSlice';

const EMPTY = [];

/** Active team members whose role grants `permission` (fetched once per permission). */
export function useStaff(permission) {
  const dispatch = useDispatch();
  const list = useSelector((s) => s.staff.byPermission[permission]) || EMPTY;
  const loading = useSelector((s) => !!s.staff.pending[permission]);
  useEffect(() => {
    if (permission) dispatch(getStaffAsyncThunk(permission));
  }, [dispatch, permission]);
  return { staff: list, loading };
}
