import type { ReactNode } from 'react';

export type Status = 'success' | 'info' | 'warning' | 'error';

const TONE: Record<Status, string> = {
  success: 'bg-success-bg text-success-text border-success/30',
  info: 'bg-info-bg text-info-text border-info/30',
  warning: 'bg-warning-bg text-warning-text border-warning/30',
  error: 'bg-error-bg text-error-text border-error/30',
};

const ICON: Record<Status, string> = { success: '✓', info: 'i', warning: '!', error: '!' };

/** Status pill. Colour is never the only signal: the label carries the meaning. */
export function Badge({ status, children }: { status: Status; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-caption font-medium ${TONE[status]}`}>
      <span aria-hidden="true">{ICON[status]}</span>
      {children}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.min(100, Math.max(0, value)));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-caption font-medium text-muted">
        <span>{label}</span>
        <span>{percent}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 rounded-full bg-subtle">
        <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function Alert({ status, children, onClose }: { status: Status; children: ReactNode; onClose?: () => void }) {
  return (
    <div role={status === 'error' ? 'alert' : 'status'} className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-body ${TONE[status]}`}>
      <span aria-hidden="true" className="font-bold">
        {ICON[status]}
      </span>
      <div className="flex-1 text-ink">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Đóng" className="rounded px-1 text-muted hover:text-ink">
          ✕
        </button>
      )}
    </div>
  );
}
