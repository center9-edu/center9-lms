import { useQueries, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { learnerClassesQuery, learnerClassQuery } from '../lib/learner-api';
import { greeting } from '../lib/greeting';
import { byLearner, classProgress, continueLessonId, sessionsThisWeek } from '../lib/learner-dashboard';
import type { SessionUser } from '../lib/session';
import { formatSessionTime } from '../lib/vietnam-time';
import { buttonClass } from '../ui/button';
import { CourseCard } from '../ui/course-card';
import { Alert, ProgressBar } from '../ui/feedback';

const LOAD_ERROR = 'Không tải được dữ liệu. Vui lòng thử lại sau ít phút.';

/** Dashboard for students and parents (mock 2a), limited to what the API provides today. */
export function LearnerDashboardPage({ user }: { user: SessionUser }) {
  const list = useQuery(learnerClassesQuery);
  // ponytail: one detail request per class (learners have 1–3); add a learner week-schedule endpoint if this grows.
  const details = useQueries({
    queries: (list.data ?? []).map((c) => learnerClassQuery(c.code)),
  });

  const loaded = details.flatMap((q) => (q.data ? [q.data] : []));
  const failed = list.isError || details.some((q) => q.isError);
  const loading = list.isPending || details.some((q) => q.isPending);
  const progress = loaded.map(classProgress);
  const held = progress.reduce((sum, p) => sum + p.held, 0);
  const total = progress.reduce((sum, p) => sum + p.total, 0);
  const week = sessionsThisWeek(loaded);
  const isParent = user.roles.includes('PARENT');

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-6">
        <h1 className="text-h2 font-semibold">{greeting(user.fullName)}!</h1>
        {total > 0 && <ProgressBar value={(held / total) * 100} label={`Đã học ${held}/${total} buổi`} />}
        <p className="text-body text-muted">{list.data ? `${list.data.length} lớp đang theo học` : ' '}</p>
      </section>

      {failed && <Alert status="error">{LOAD_ERROR}</Alert>}
      {loading && !failed && <p className="text-body text-muted">Đang tải…</p>}

      {list.data?.length === 0 && <p className="text-body text-muted">Chưa có lớp học nào.</p>}

      {byLearner(loaded).map((group) => (
        <section key={group.learner} className="flex flex-col gap-4">
          <h2 className="text-h3 font-semibold">{isParent ? `Lớp của ${group.learner}` : 'Lớp học của tôi'}</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {group.classes.map((c) => {
              const p = classProgress(c);
              const att = c.attendance.find((a) => a.student === group.learner);
              const lessonId = continueLessonId(c);
              return (
                <CourseCard
                  key={c.code}
                  category={c.courseTitle}
                  title={c.name}
                  subtitle={[`Bài ${p.lessonsOpen}/${p.lessonCount}`, `Đã học ${p.held}/${p.total} buổi`, att && `Chuyên cần ${att.attended}/${att.marked}`]
                    .filter(Boolean)
                    .join(' · ')}
                  progress={p.percent}
                  action={
                    lessonId && (
                      <Link to="/lop-hoc/$code/bai/$lessonId" params={{ code: c.code, lessonId }} className={buttonClass()}>
                        Học tiếp →
                      </Link>
                    )
                  }
                />
              );
            })}
          </div>
        </section>
      ))}

      {loaded.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-h3 font-semibold">Lịch học tuần này</h2>
          {week.length === 0 ? (
            <p className="text-body text-muted">Tuần này không có buổi học.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white">
              {week.map((s) => (
                <li key={`${s.classCode}-${s.startsAt}`} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:gap-4">
                  <span className="text-body font-medium sm:w-64">{formatSessionTime(s.startsAt, s.endsAt)}</span>
                  <span className="text-body text-ink-2">
                    {s.className}
                    {s.lesson && ` · ${s.lesson.title}`}
                    {s.status === 'COMPLETED' && <span className="text-muted"> (đã học)</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
