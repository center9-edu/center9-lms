'use client';

import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useEffect, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { Icon } from '../ui/icons';
import { SMALL_OUTLINE_BUTTON } from '../ui/styles';

// Must be set in the module that renders <Document> (react-pdf README). pdfjs-dist and react-pdf are pinned to
// matching versions in package.json: the worker must be the exact pdfjs-dist version react-pdf uses.
pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const FIT_WIDTH = ZOOM_LEVELS.indexOf(1);
const ZOOM_BUTTON = `${SMALL_OUTLINE_BUTTON} disabled:cursor-not-allowed disabled:opacity-50`;
// The file is fetched when the viewer is this close to the screen, like the old iframe's loading="lazy".
const FETCH_MARGIN = '50% 0px';
// Pages this close to the visible area are drawn; the rest are empty boxes of the same size. A drawn page holds a
// canvas of several MB (an A4 page on a tablet is about 11 MB), so a long file must not draw every page.
const DRAW_MARGIN = '100% 0px';
// A phone at 3x draws 2.25 times the pixels of 2x for no visible gain at lesson-slide sizes.
const MAX_PIXEL_RATIO = 2;

interface Pages {
  count: number;
  /** Height over width of the first page, used for every page's box. */
  ratio: number;
}

/**
 * Renders a PDF with PDF.js inside PdfViewer's frame, so it reads the same on phones and tablets as on a computer
 * (Android Chrome shows nothing in an iframe). Pages fill the width at 100%. Client only (PdfViewer turns SSR off).
 */
export default function PdfDocument({ src, title }: { src: string; title: string }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [width, setWidth] = useState(0);
  const [pages, setPages] = useState<Pages>();
  const [drawn, setDrawn] = useState<ReadonlySet<number>>(new Set());
  const [zoom, setZoom] = useState(FIT_WIDTH);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: FETCH_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Re-draw at the new width when the window turns, resizes or goes full screen.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry?.contentRect.width ?? 0)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const ready = pages !== undefined && width > 0;
  useEffect(() => {
    const root = scrollRef.current;
    if (!root || !ready) return;
    const observer = new IntersectionObserver(
      (entries) =>
        setDrawn((current) => {
          const next = new Set(current);
          for (const entry of entries) {
            const pageNumber = Number(entry.target.getAttribute('data-page'));
            if (entry.isIntersecting) next.add(pageNumber);
            else next.delete(pageNumber);
          }
          return next;
        }),
      { root, rootMargin: DRAW_MARGIN },
    );
    for (const box of root.querySelectorAll('[data-page]')) observer.observe(box);
    return () => observer.disconnect();
  }, [ready]);

  function measure(pdf: PDFDocumentProxy) {
    void pdf.getPage(1).then((first) => {
      const viewport = first.getViewport({ scale: 1 });
      setPages({ count: pdf.numPages, ratio: viewport.height / viewport.width });
    });
  }

  const zoomLevel = ZOOM_LEVELS[zoom] ?? 1;
  const percent = Math.round(zoomLevel * 100);
  const pageWidth = Math.floor(width * zoomLevel);
  const pixelRatio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio);
  return (
    <>
      <div className="flex items-center gap-2 border-0 border-b border-solid border-border bg-white px-3 py-2">
        <span className="text-sm text-muted" aria-live="polite">
          {pages ? `${pages.count} trang` : 'Đang tải tài liệu…'}
        </span>
        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Thu phóng">
          <button type="button" className={ZOOM_BUTTON} disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} aria-label="Thu nhỏ">
            <Icon name="minus" className="size-4" />
          </button>
          <button
            type="button"
            className={`${ZOOM_BUTTON} min-w-16 justify-center`}
            disabled={zoom === FIT_WIDTH}
            onClick={() => setZoom(FIT_WIDTH)}
            aria-label={`${percent}%, bấm để vừa khung`}
          >
            {percent}%
          </button>
          <button type="button" className={ZOOM_BUTTON} disabled={zoom === ZOOM_LEVELS.length - 1} onClick={() => setZoom(zoom + 1)} aria-label="Phóng to">
            <Icon name="plus" className="size-4" />
          </button>
        </div>
      </div>
      {/* Focusable so the keyboard can scroll it. A stable gutter keeps the width from changing when the scrollbar
          comes and goes, which would otherwise re-draw the pages back and forth. */}
      <div ref={scrollRef} tabIndex={0} role="region" aria-label={title} className="min-h-0 flex-1 overflow-auto p-3 [scrollbar-gutter:stable] sm:p-4">
        {near && (
          // suspense={false} (inherited by Page): with Suspense, a page mounting on scroll suspends up to next/dynamic's
          // boundary, which hides this scroll box and resets it to the top; and a load error would replace the whole
          // lesson page with app/error.tsx instead of showing `error` here.
          <Document
            file={src}
            suspense={false}
            onLoadSuccess={measure}
            loading={<p className="m-0 p-6 text-center text-muted">Đang tải tài liệu…</p>}
            error={
              <p role="alert" className="m-0 rounded-xl bg-danger-surface px-4 py-3 text-danger">
                Không mở được tài liệu trên trang. Bấm &quot;Mở tab mới&quot; hoặc &quot;Tải về&quot; để xem.
              </p>
            }
          >
            {ready &&
              Array.from({ length: pages.count }, (_, index) => (
                // ponytail: every box takes the first page's shape; a file mixing page sizes shifts a little as it draws.
                <div
                  key={index}
                  data-page={index + 1}
                  style={{ width: pageWidth, height: Math.round(pageWidth * pages.ratio) }}
                  className="mx-auto mb-4 overflow-hidden rounded-md bg-white shadow-card last:mb-0"
                >
                  {drawn.has(index + 1) && <Page pageNumber={index + 1} width={pageWidth} devicePixelRatio={pixelRatio} loading={null} />}
                </div>
              ))}
          </Document>
        )}
      </div>
    </>
  );
}
