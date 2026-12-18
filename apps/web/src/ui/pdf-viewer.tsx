import { lazy, Suspense } from 'react';

// PDF.js is large: load it only on pages that show a PDF.
const PdfDocument = lazy(() => import('./pdf-document'));

/** The frame lives here, so "Toàn màn hình" (which targets `id`) works before PDF.js has loaded. */
export function PdfViewer({ id, src, title }: { id: string; src: string; title: string }) {
  return (
    <div id={id} className="flex h-[80vh] flex-col overflow-hidden rounded-xl border border-line bg-subtle [&:fullscreen]:h-screen [&:fullscreen]:rounded-none">
      <Suspense fallback={<p className="p-6 text-center text-muted">Đang tải trình xem tài liệu…</p>}>
        <PdfDocument src={src} title={title} />
      </Suspense>
    </div>
  );
}
