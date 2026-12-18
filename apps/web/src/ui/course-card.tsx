import type { ReactNode } from 'react';
import { ProgressBar } from './feedback';

export function CourseCard({ title, category, subtitle, progress, action }: { title: string; category: string; subtitle: string; progress: number; action?: ReactNode }) {
  return (
    <article className="flex gap-4 rounded-xl border border-line bg-white p-4">
      <div aria-hidden="true" className="hidden w-40 shrink-0 rounded-lg bg-subtle sm:block" />
      <div className="flex flex-1 flex-col gap-2">
        <span className="self-start rounded-md bg-subtle px-2 py-0.5 text-caption font-medium text-ink-2">{category}</span>
        <h3 className="text-h3 font-semibold">{title}</h3>
        <p className="text-body text-muted">{subtitle}</p>
        <div className="mt-auto flex items-end gap-4">
          <div className="flex-1">
            <ProgressBar value={progress} label="Tiến độ" />
          </div>
          {action}
        </div>
      </div>
    </article>
  );
}
