import { useSelector } from 'react-redux';
import { AtSign, Briefcase, Phone } from 'lucide-react';
import { Field, Input, Select } from '@/components/ui';
import { isEmail } from '@/utils/validation';

export const profileRules = {
  firstName: (v) => (!v?.trim() ? 'First name is required' : null),
  email: (v) => (!v?.trim() ? 'Email is required' : !isEmail(v) ? 'Enter a valid email address' : null),
};

/** Profile fields shared by the create wizard and the edit drawer. */
export default function UserFormFields({ values, errors = {}, onChange, autoFocus }) {
  const departments = useSelector((s) => s.meta.departments);
  const set = (field) => (e) => onChange(field, e?.target ? e.target.value : e);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="First name" required error={errors.firstName}>
        <Input value={values.firstName} onChange={set('firstName')} autoComplete="off" placeholder="Sara" data-autofocus={autoFocus || undefined} />
      </Field>
      <Field label="Last name" error={errors.lastName}>
        <Input value={values.lastName} onChange={set('lastName')} autoComplete="off" placeholder="Khan" />
      </Field>
      <Field label="Work email" required error={errors.email} className="sm:col-span-2" hint="They will use this to sign in.">
        <Input type="email" icon={AtSign} value={values.email} onChange={set('email')} autoComplete="off" placeholder="sara@airguardhealth.com" />
      </Field>
      <Field label="Job title" optional>
        <Input icon={Briefcase} value={values.jobTitle} onChange={set('jobTitle')} placeholder="Account Executive" />
      </Field>
      <Field label="Department" optional>
        <Select
          value={values.department || ''}
          onChange={set('department')}
          placeholder="Select department"
          options={[{ value: '', label: 'No department' }, ...departments.map((d) => ({ value: d, label: d }))]}
        />
      </Field>
      <Field label="Phone" optional className="sm:col-span-2">
        <Input type="tel" icon={Phone} value={values.phone} onChange={set('phone')} placeholder="+1 (312) 555-0142" />
      </Field>
    </div>
  );
}
