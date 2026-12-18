import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { learnerClassQuery, lessonFileUrl } from '../lib/learner-api';
import { adjacentLessons, lessonOutline } from '../lib/learner-dashboard';
import { buttonClass } from '../ui/button';
import { Alert } from '../ui/feedback';
import { PdfViewer } from '../ui/pdf-viewer';

const SMALL = 'h-8 px-3 text-caption';

/**
 * A lesson's PDFs for a student or parent (mock 2b), once the lesson is open in their class.
 * A locked or unknown lesson reads as not found; the API checks again when a file is opened.
 */
export function LearnerLessonPage({ code, lessonId }: { code: string; lessonId: string }) {
  const query = useQuery(learnerClassQuery(code));
  if (query.isPending) return <p className="text-body text-muted">Đang tải…</p>;
  if (query.isError) return <Alert status="error">Không tải được bài học. Vui lòng thử lại sau ít phút.</Alert>;

  const item = query.data;
  const lesson = item.openLessons.find(({ id }) => id === lessonId);
  if (!lesson) return <Alert status="warning">Bài học này chưa mở hoặc không tồn tại.</Alert>;
  const { prev, next } = adjacentLessons(item, lessonId);

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div>
          <Link to="/" className="text-body text-brand underline">
            ← Quay lại tổng quan
          </Link>
          <p className="mt-3 text-caption font-medium text-muted">
            {item.courseTitle} · {item.name}
          </p>
          <h1 className="text-h2 font-semibold">{lesson.title}</h1>
        </div>

        <nav aria-label="Chuyển bài" className="flex flex-wrap gap-2">
          {prev && (
            <Link to="/lop-hoc/$code/bai/$lessonId" params={{ code, lessonId: prev }} className={`${buttonClass('outline')} ${SMALL}`}>
              ← Bài trước
            </Link>
          )}
          {next && (
            <Link to="/lop-hoc/$code/bai/$lessonId" params={{ code, lessonId: next }} className={`${buttonClass('outline')} ${SMALL}`}>
              Bài tiếp →
            </Link>
          )}
        </nav>

        {lesson.files.length === 0 && <p className="rounded-xl border border-line bg-white p-6 text-body text-muted">Bài này chưa có bài giảng. Giáo viên sẽ bổ sung sau.</p>}
        {lesson.files.map((file, index) => {
          const viewerId = `pdf-${index}`;
          return (
            <section key={file.id} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-auto text-body-lg font-medium">{file.fileName}</h2>
                <button type="button" onClick={() => void document.getElementById(viewerId)?.requestFullscreen()} className={`${buttonClass('outline')} ${SMALL}`}>
                  Toàn màn hình
                </button>
                <a href={lessonFileUrl(file.id)} target="_blank" rel="noopener" className={`${buttonClass('outline')} ${SMALL}`}>
                  Mở tab mới
                </a>
                <a href={lessonFileUrl(file.id)} download={file.fileName} className={`${buttonClass('outline')} ${SMALL}`}>
                  Tải về
                </a>
              </div>
              <PdfViewer id={viewerId} src={lessonFileUrl(file.id)} title={file.fileName} />
            </section>
          );
        })}
      </div>

      <aside className="lg:w-80">
        <h2 className="mb-2 text-body-lg font-semibold">Nội dung lớp học</h2>
        <ol className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white">
          {lessonOutline(item).map((entry) => (
            <li key={entry.id}>
              {entry.unlocked ? (
                <Link
                  to="/lop-hoc/$code/bai/$lessonId"
                  params={{ code, lessonId: entry.id }}
                  className="block px-4 py-3 text-body text-ink-2 hover:bg-subtle data-[status=active]:bg-soft data-[status=active]:font-semibold data-[status=active]:text-brand"
                >
                  {entry.title}
                </Link>
              ) : (
                <p className="px-4 py-3 text-body text-muted">
                  <span className="sr-only">Chưa mở: </span>
                  🔒 {entry.title}
                  {entry.opensOn && <span className="block text-caption">Mở ngày {entry.opensOn}</span>}
                </p>
              )}
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
