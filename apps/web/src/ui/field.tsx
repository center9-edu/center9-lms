import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

export const controlClass =
  'w-full rounded-lg border border-line bg-white px-3 py-2 text-body text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-4 focus:ring-soft aria-invalid:border-error aria-invalid:ring-error-bg disabled:bg-subtle disabled:text-muted';

/** Label + control + error message, wired with ids so screen readers announce the error. */
function Field({ label, error, children }: { label: string; error?: string; children: (id: string, errorId?: string) => ReactNode }) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-body font-medium text-ink-2">
        {label}
      </label>
      {children(id, errorId)}
      {error && (
        <p id={errorId} className="text-caption font-medium text-error-text">
          {error}
        </p>
      )}
    </div>
  );
}

type Common = { label: string; error?: string };

export function TextField({ label, error, className = '', ...props }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} error={error}>
      {(id, errorId) => <input id={id} aria-invalid={!!error} aria-describedby={errorId} className={`${controlClass} ${className}`} {...props} />}
    </Field>
  );
}

export function SelectField({ label, error, className = '', ...props }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} error={error}>
      {(id, errorId) => <select id={id} aria-invalid={!!error} aria-describedby={errorId} className={`${controlClass} ${className}`} {...props} />}
    </Field>
  );
}

export function TextareaField({ label, error, className = '', ...props }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} error={error}>
      {(id, errorId) => <textarea id={id} rows={3} aria-invalid={!!error} aria-describedby={errorId} className={`${controlClass} ${className}`} {...props} />}
    </Field>
  );
}

/** Checkbox, radio, or (with role="switch") a toggle. Native inputs keep keyboard and screen-reader behavior. */
export function Choice({ label, type = 'checkbox', ...props }: { label: string; type?: 'checkbox' | 'radio' | 'switch' } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const isSwitch = type === 'switch';
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-body text-ink-2 has-disabled:cursor-not-allowed has-disabled:opacity-50">
      <input
        type={isSwitch ? 'checkbox' : type}
        role={isSwitch ? 'switch' : undefined}
        className={
          isSwitch
            ? 'relative h-5 w-9 cursor-pointer appearance-none rounded-full bg-line transition-colors before:absolute before:top-0.5 before:left-0.5 before:size-4 before:rounded-full before:bg-white before:transition-transform checked:bg-brand checked:before:translate-x-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand'
            : 'size-4 accent-brand'
        }
        {...props}
      />
      {label}
    </label>
  );
}
