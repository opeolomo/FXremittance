import type { HTMLAttributes } from 'react';
import type { FieldDef } from '../domain/types';
import { AlertIcon } from './icons';

export function TextField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  placeholder,
  type = 'text',
  inputMode,
  autoComplete,
  optional,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  type?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  autoComplete?: string;
  optional?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label} {optional && <span className="font-normal text-faint">(optional)</span>}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        className={`input ${error ? 'input-error' : ''}`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
      />
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 flex items-center gap-1 text-xs font-medium text-danger">
          <AlertIcon className="size-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  error,
  placeholder = 'Select…',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  error?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <select
        id={id}
        className={`input appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 20 20%22 fill=%22%2364748b%22><path d=%22M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.06l3.71-3.83a.75.75 0 1 1 1.08 1.04l-4.25 4.39a.75.75 0 0 1-1.08 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z%22/></svg>')] bg-[length:1.25rem] bg-[right_0.75rem_center] bg-no-repeat pr-10 ${error ? 'input-error' : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-danger">
          <AlertIcon className="size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Renders a configured payout field definition. */
export function DynamicField({
  field,
  value,
  onChange,
  onBlur,
  error,
}: {
  field: FieldDef;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  error?: string;
}) {
  const id = `f-${field.name}`;
  if (field.type === 'select' && field.options) {
    return <SelectField id={id} label={field.label} value={value} onChange={onChange} options={field.options} error={error} />;
  }
  const numeric = field.validator && ['digits', 'nuban', 'ukAccount', 'ukSortCode', 'abaRouting', 'usAccount', 'clabe', 'caTransit', 'caInstitution', 'caAccount'].includes(field.validator);
  return (
    <TextField
      id={id}
      label={field.label}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      error={error}
      hint={field.hint}
      placeholder={field.placeholder}
      type={field.type === 'email' ? 'email' : field.type === 'tel' ? 'tel' : 'text'}
      inputMode={numeric ? 'numeric' : field.type === 'tel' ? 'tel' : undefined}
      autoComplete="off"
      optional={field.optional}
    />
  );
}
