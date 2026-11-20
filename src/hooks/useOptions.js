import { useSelector } from 'react-redux';

const EMPTY = [];

/** Option lists served by GET /meta (backend config/enums.js), e.g. useOptions('ticketStatuses'). */
export const useOptions = (name) => useSelector((s) => s.meta.options?.[name]) || EMPTY;

/** { value → option } lookup for one list. */
export const optionMap = (list = []) => Object.fromEntries(list.map((o) => [o.value, o]));

export const optionLabel = (list, value) => list?.find((o) => o.value === value)?.label ?? value ?? '—';
