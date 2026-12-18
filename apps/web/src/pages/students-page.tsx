import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { api } from '../lib/api';
import { ApiError } from '../lib/learner-api';
import { filterStudents, pageOf, shownClasses, STUDENT_STATUS, studentStats, studentStatus } from '../lib/students';
import type { StudentFilter, StudentStatus, StudentSummary } from '../lib/students';
import { Button } from '../ui/button';
import { Alert, Badge } from '../ui/feedback';
import { SelectField, TextField } from '../ui/field';

export type StudentsSearch = StudentFilter & { page: number };

const studentsQuery = {
  queryKey: ['students'],
  queryFn: async () => {
    const res = await api('/students');
    if (!res.ok) throw new ApiError(res.status);
    return (await res.json()) as StudentSummary[];
  },
};

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-body text-muted">{label}</p>
      <p className="text-h1 font-bold">{value.toLocaleString('vi-VN')}</p>
    </div>
  );
}

/** Mock 4 for admins and sales: who studies what. No birthdays, phones or staff notes in this table. */
export function StudentsPage({ search }: { search: StudentsSearch }) {
  const navigate = useNavigate({ from: '/hoc-vien' });
  const query = useQuery(studentsQuery);
  // Filters live in the URL, so back/forward and shared links keep them; any filter change goes back to page 1.
  const update = (changes: Partial<StudentsSearch>) => void navigate({ search: (prev) => ({ ...prev, page: 1, ...changes }), replace: true });

  if (query.isPending) return <p className="text-body text-muted">Đang tải…</p>;
  if (query.isError) return <Alert status="error">Không tải được danh sách học viên. Vui lòng thử lại sau ít phút.</Alert>;

  const students = query.data;
  const stats = studentStats(students);
  const courses = [...new Set(students.flatMap((s) => s.classes.map((c) => c.courseTitle)))].sort((a, b) => a.localeCompare(b, 'vi'));
  const filtered = filterStudents(students, search);
  const { items, page, pageCount } = pageOf(filtered, search.page);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-h2 font-semibold">Quản lý học viên</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Tổng học viên" value={stats.total} />
        <Stat label="Đang hoạt động" value={stats.active} />
        <Stat label="Chưa xếp lớp" value={stats.unassigned} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Tìm kiếm" type="search" placeholder="Tên, mã học viên…" defaultValue={search.query} onChange={(e) => update({ query: e.target.value })} />
        <SelectField label="Trạng thái" value={search.status} onChange={(e) => update({ status: e.target.value as StudentStatus | '' })}>
          <option value="">Tất cả</option>
          {(Object.keys(STUDENT_STATUS) as StudentStatus[]).map((s) => (
            <option key={s} value={s}>
              {STUDENT_STATUS[s].label}
            </option>
          ))}
        </SelectField>
        <SelectField label="Khoá học" value={search.course} onChange={(e) => update({ course: e.target.value })}>
          <option value="">Tất cả</option>
          {courses.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
      </div>

      <p role="status" className="text-body text-muted">
        {filtered.length.toLocaleString('vi-VN')} học viên
      </p>

      {/* Scrolls sideways on phones instead of squeezing the columns. */}
      <div className="overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-left text-body">
          <thead className="border-b border-line bg-page text-caption font-semibold text-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Họ và tên</th>
              <th scope="col" className="px-4 py-3">Khoá học</th>
              <th scope="col" className="px-4 py-3">Trạng thái</th>
              <th scope="col" className="px-4 py-3">Tiến độ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((s) => {
              const status = STUDENT_STATUS[studentStatus(s)];
              const shown = shownClasses(s);
              return (
                <tr key={s.userId}>
                  <td className="px-4 py-3">
                    <span className="font-medium">{s.fullName}</span>
                    {s.studentCode && <span className="block text-caption text-muted">{s.studentCode}</span>}
                  </td>
                  <td className="px-4 py-3">
                    {shown.length === 0 ? (
                      <span className="text-muted">—</span>
                    ) : (
                      shown.map((c) => (
                        <span key={c.code} className="block">
                          {c.courseTitle} <span className="text-caption text-muted">({c.code})</span>
                        </span>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge status={status.tone}>{status.label}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {shown.map((c) => (
                      <span key={c.code} className="block">
                        {c.sessionsPlanned ? `${c.sessionsHeld}/${c.sessionsPlanned} buổi (${Math.round((c.sessionsHeld / c.sessionsPlanned) * 100)}%)` : 'Chưa có lịch'}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-muted">
                  Không có học viên phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <nav aria-label="Phân trang" className="flex items-center justify-center gap-3">
          <Button variant="outline" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>
            ← Trước
          </Button>
          <span className="text-body text-muted">
            Trang {page}/{pageCount}
          </span>
          <Button variant="outline" disabled={page >= pageCount} onClick={() => update({ page: page + 1 })}>
            Sau →
          </Button>
        </nav>
      )}
    </div>
  );
}
