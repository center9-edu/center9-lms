import type { ReactNode } from 'react';

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-soft p-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-8 shadow-sm">
        <p className="mb-2 text-center text-body-lg font-bold text-navy">Center9Edu</p>
        <h1 className="mb-6 text-center text-h2 font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
