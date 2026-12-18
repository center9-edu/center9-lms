import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../lib/api';
import { ATTENDANCE_OPTIONS, attendanceBody, saveAttendanceError } from '../lib/attendance-form';
import type { AttendanceSheet } from '../lib/attendance-form';
import { ApiError } from '../lib/learner-api';
import { formatSessionTime, vietnamDateTime } from '../lib/vietnam-time';
import { Button } from '../ui/button';
import { Alert, Badge } from '../ui/feedback';
import { controlClass } from '../ui/field';

const SESSION_STATUS = {
  SCHEDULED: { label: 'Đã lên lịch', tone: 'info' },
  COMPLETED: { label: 'Đã dạy', tone: 'success' },
  CANCELLED: { label: 'Đã huỷ', tone: 'error' },
} as const;

const sheetQuery = (id: string) => ({
  queryKey: ['attendance', id],
  queryFn: async () => {
    const res = await api(`/class-sessions/${encodeURIComponent(id)}/attendance`);
    if (!res.ok) throw new ApiError(res.status);
    return (await res.json()) as AttendanceSheet;
  },
});

/** One row per student with a status and a note; built for a phone held in class. */
function AttendanceForm({ sheet }: { sheet: AttendanceSheet }) {
  const queryClient = useQueryClient();
  const [statuses, setStatuses] = useState<Record<string, string>>(() => Object.fromEntries(sheet.students.map((s) => [s.enrollmentId, s.status ?? ''])));
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const res = await api(`/class-sessions/${encodeURIComponent(sheet.sessionId)}/attendance`, { method: 'PUT', json: attendanceBody(form) }).catch(() => null);
      if (!res?.ok) throw new Error(saveAttendanceError(res?.status ?? 0));
      return (await res.json()) as AttendanceSheet;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(['attendance', sheet.sessionId], saved);
      void queryClient.invalidateQueries({ queryKey: ['teaching'] });
    },
  });
  const unmarked = sheet.students.filter((s) => !statuses[s.enrollmentId]).length;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(new FormData(event.currentTarget));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => setStatuses(Object.fromEntries(sheet.students.map((s) => [s.enrollmentId, 'PRESENT'])))}>
          Có mặt tất cả
        </Button>
        <span role="status" className="text-body text-muted">
          {unmarked === 0 ? 'Đã chọn cho mọi học sinh.' : `Còn ${unmarked} học sinh chưa chọn.`}
        </span>
      </div>

      <ol className="flex flex-col gap-3">
        {sheet.students.map((student) => (
          <li key={student.enrollmentId} className="rounded-xl border border-line bg-white p-4">
            <input type="hidden" name="enrollmentId" value={student.enrollmentId} />
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2">
                <span className="font-semibold">{student.fullName}</span>{' '}
                <span className="text-caption text-muted">
                  {student.studentCode}
                  {student.enrollmentStatus !== 'ACTIVE' && ' · đã rời lớp'}
                </span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {ATTENDANCE_OPTIONS.map((option) => {
                  const checked = statuses[student.enrollmentId] === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-body ${checked ? 'border-brand bg-soft font-semibold text-brand' : 'border-line'}`}
                    >
                      <input
                        type="radio"
                        name={`status-${student.enrollmentId}`}
                        value={option.value}
                        checked={checked}
                        onChange={() => setStatuses((current) => ({ ...current, [student.enrollmentId]: option.value }))}
                        className="accent-brand"
                      />
                      {option.label}
                    </label>
                  );
                })}
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-caption text-muted">Ghi chú (không bắt buộc)</span>
                <input name={`note-${student.enrollmentId}`} maxLength={500} defaultValue={student.note ?? ''} className={controlClass} />
              </label>
            </fieldset>
          </li>
        ))}
      </ol>

      <label className="flex max-w-md flex-col gap-1">
        <span className="text-body font-medium text-ink-2">Người dạy buổi này</span>
        <select name="taughtBy" defaultValue="" className={controlClass}>
          {/* Left empty, the API keeps whoever is recorded; an ended session without one gets the main teacher. */}
          <option value="">{sheet.taughtBy ? `Giữ nguyên: ${sheet.taughtBy.fullName}` : 'Giáo viên chính (mặc định)'}</option>
          {sheet.teacherOptions.map((t) => (
            <option key={t.userId} value={t.userId}>
              {t.fullName} ({t.teacherCode})
            </option>
          ))}
        </select>
      </label>

      {save.isError && <Alert status="error">{save.error.message}</Alert>}
      {save.isSuccess && <Alert status="success">Đã lưu điểm danh.</Alert>}
      <Button type="submit" className="self-start" disabled={save.isPending}>
        {save.isPending ? 'Đang lưu…' : 'Lưu điểm danh'}
      </Button>
    </form>
  );
}

/** A session's details and attendance (task 7c). The API decides who may edit (`editable`). */
export function SessionPage({ sessionId }: { sessionId: string }) {
  const query = useQuery(sheetQuery(sessionId));
  if (query.isPending) return <p className="text-body text-muted">Đang tải…</p>;
  if (query.isError) {
    const notFound = query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 400);
    return <Alert status="error">{notFound ? 'Không tìm thấy buổi học.' : 'Không tải được buổi học. Vui lòng thử lại sau ít phút.'}</Alert>;
  }

  const sheet = query.data;
  const status = SESSION_STATUS[sheet.status];
  const opens = vietnamDateTime(sheet.opensAt);
  const notice =
    sheet.status === 'CANCELLED'
      ? 'Buổi này đã nghỉ, không điểm danh.'
      : new Date() < new Date(sheet.opensAt)
        ? `Điểm danh mở lúc ${opens.time} ngày ${opens.date.split('-').reverse().join('/')} (15 phút trước giờ học).`
        : 'Bạn đang xem điểm danh. Chỉ giáo viên của lớp được điểm danh.';

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <Link to="/" className="text-body text-brand underline">
          ← Quay lại tổng quan
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-h2 font-semibold">Buổi học lớp {sheet.classCode}</h1>
          <Badge status={status.tone}>{status.label}</Badge>
        </div>
        <p className="mt-1 text-body text-muted">
          {formatSessionTime(sheet.startsAt, sheet.endsAt)}
          {sheet.taughtBy && ` · Người dạy: ${sheet.taughtBy.fullName}`}
        </p>
      </div>

      <section aria-label="Danh sách học sinh" className="flex flex-col gap-3">
        <h2 className="text-h3 font-semibold">Học sinh ({sheet.students.length})</h2>
        {sheet.students.length === 0 ? (
          <p className="text-body text-muted">Lớp chưa có học sinh.</p>
        ) : sheet.editable ? (
          <AttendanceForm key={sheet.sessionId} sheet={sheet} />
        ) : (
          <>
            <Alert status="info">{notice}</Alert>
            <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-white">
              {sheet.students.map((s) => {
                const mark = ATTENDANCE_OPTIONS.find((o) => o.value === s.status);
                return (
                  <li key={s.enrollmentId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="flex-1 text-body">
                      <span className="font-medium">{s.fullName}</span> <span className="text-caption text-muted">{s.studentCode}</span>
                      {s.note && <span className="block text-caption text-muted">{s.note}</span>}
                    </span>
                    {mark ? <Badge status={mark.tone}>{mark.label}</Badge> : <span className="text-caption text-muted">Chưa điểm danh</span>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
