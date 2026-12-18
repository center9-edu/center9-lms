import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { greeting } from '../lib/greeting';
import type { SessionUser } from '../lib/session';
import { attendanceRange, teacherSummary } from '../lib/teacher-dashboard';
import type { TeachingSession } from '../lib/teacher-dashboard';
import { teachingSessionsQuery } from '../lib/teaching-api';
import { formatSessionTime } from '../lib/vietnam-time';
import { Alert, Badge } from '../ui/feedback';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-body text-muted">{label}</p>
      <p className="text-h1 font-bold">{value}</p>
    </div>
  );
}

function SessionList({ sessions, empty, marking }: { sessions: TeachingSession[]; empty: string; marking?: boolean }) {
  if (sessions.length === 0) return <p className="text-body text-muted">{empty}</p>;
  return (
    <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white">
      {sessions.map((s) => (
        <li key={s.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
          <Link to="/buoi-hoc/$sessionId" params={{ sessionId: s.id }} className="text-body font-medium text-brand underline sm:w-64">
            {formatSessionTime(s.startsAt, s.endsAt)}
          </Link>
          <span className="flex-1 text-body text-ink-2">
            {s.class.name}
            {s.lesson && ` · ${s.lesson.title}`}
            {s.class.myRole === 'ASSISTANT' && <span className="text-muted"> (trợ giảng)</span>}
          </span>
          {marking && (
            <Badge status="warning">
              Đã điểm danh {s.markedCount}/{s.studentCount}
            </Badge>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Dashboard for teachers and assistants (mock 3a): their own classes only. Grading waits for its own spec (task 8). */
export function TeacherDashboardPage({ user }: { user: SessionUser }) {
  const range = attendanceRange(new Date());
  const query = useQuery(teachingSessionsQuery(range.from, range.to));
  const summary = query.data && teacherSummary(query.data);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h2 font-semibold">{greeting(user.fullName)}!</h1>
      {query.isPending && <p className="text-body text-muted">Đang tải…</p>}
      {query.isError && <Alert status="error">Không tải được lịch dạy. Vui lòng thử lại sau ít phút.</Alert>}
      {summary && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Lớp đang dạy" value={summary.classCount} />
            <Stat label="Học sinh" value={summary.studentCount} />
            <Stat label="Buổi hôm nay" value={summary.today.length} />
            <Stat label="Cần điểm danh" value={summary.toMark.length} />
          </div>
          <section className="flex flex-col gap-3">
            <h2 className="text-h3 font-semibold">Buổi cần điểm danh</h2>
            <SessionList sessions={summary.toMark} empty="Đã điểm danh đủ các buổi." marking />
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-h3 font-semibold">Lịch dạy tuần này</h2>
            <SessionList sessions={summary.week} empty="Tuần này không có buổi dạy." />
          </section>
        </>
      )}
    </div>
  );
}
