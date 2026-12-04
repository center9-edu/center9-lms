'use client';

import dynamic from 'next/dynamic';

// PDF.js needs the browser, so PdfDocument loads only there (and only on pages that show a PDF).
const PdfDocument = dynamic(() => import('./pdf-document'), { ssr: false });

/** The frame lives here, so "Toàn màn hình" (which targets `id`) works before PDF.js has loaded. */
export function PdfViewer({ id, src, title }: { id: string; src: string; title: string }) {
  return (
    <div
      id={id}
      className="mt-4 box-border flex h-[80vh] flex-col overflow-hidden rounded-xl border border-solid border-border bg-surface [&:fullscreen]:h-screen [&:fullscreen]:rounded-none"
    >
      <PdfDocument src={src} title={title} />
    </div>
  );
}
