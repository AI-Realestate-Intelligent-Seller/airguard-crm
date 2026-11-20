import { useSelector } from 'react-redux';
import { Select } from '@/components/ui';
import { useStaff } from '@/hooks/useStaff';
import { roleColor } from '@/utils/colors';

/**
 * Owner / assignee picker: active members whose role grants `permission`.
 * value null = unassigned. Pass `includeMe` to label the signed-in user "(you)".
 */
export default function StaffSelect({ permission, value, onChange, placeholder = 'Unassigned', allowUnassigned = true, size, className, error, disabled, 'aria-label': ariaLabel, id }) {
  const { staff } = useStaff(permission);
  const me = useSelector((s) => s.auth.user);
  const options = [
    ...(allowUnassigned ? [{ value: '', label: 'Unassigned', description: 'No one owns this yet' }] : []),
    ...staff.map((u) => ({
      value: u.id,
      label: u.id === me?.id ? `${u.fullName} (you)` : u.fullName,
      description: [u.jobTitle, u.role?.name].filter(Boolean).join(' · '),
      dot: roleColor(u.role?.color).dot,
    })),
  ];
  return (
    <Select
      id={id}
      size={size}
      className={className}
      error={error}
      disabled={disabled}
      aria-label={ariaLabel}
      searchable={staff.length > 7}
      value={value || ''}
      onChange={(v) => onChange(v || null)}
      options={options}
      placeholder={placeholder}
    />
  );
}
