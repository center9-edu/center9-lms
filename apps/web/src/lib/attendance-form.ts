/**
 * The API body for an attendance form: one `enrollmentId` field per student on the sheet, and for each a
 * `status-<id>` radio and a `note-<id>` box. A student without a chosen status is left out, so it is not cleared.
 */
export function attendanceBody(formData: FormData): {
  records: { enrollmentId: string; status: string; note: string | null }[];
  taughtBy?: string;
} {
  const text = (name: string) => String(formData.get(name) ?? '').trim();
  const records = formData.getAll('enrollmentId').flatMap((value) => {
    const enrollmentId = String(value);
    const status = text(`status-${enrollmentId}`);
    return status ? [{ enrollmentId, status, note: text(`note-${enrollmentId}`) || null }] : [];
  });
  const taughtBy = text('taughtBy');
  return taughtBy ? { records, taughtBy } : { records };
}

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'EXCUSED' | 'ABSENT';

/** In the order offered on the form; the first is "present". */
export const ATTENDANCE_OPTIONS: { value: AttendanceStatus; label: string; tone: 'success' | 'warning' | 'info' | 'error' }[] = [
  { value: 'PRESENT', label: 'Có mặt', tone: 'success' },
  { value: 'LATE', label: 'Đi muộn', tone: 'warning' },
  { value: 'EXCUSED', label: 'Vắng có phép', tone: 'info' },
  { value: 'ABSENT', label: 'Vắng', tone: 'error' },
];

/** Mirrors the API's AttendanceSheetDto. */
export interface AttendanceSheet {
  sessionId: string;
  classCode: string;
  startsAt: string;
  endsAt: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  opensAt: string;
  editable: boolean;
  taughtBy: { userId: string; fullName: string } | null;
  teacherOptions: { userId: string; teacherCode: string; fullName: string }[];
  students: {
    enrollmentId: string;
    studentCode: string;
    fullName: string;
    enrollmentStatus: string;
    status: AttendanceStatus | null;
    note: string | null;
  }[];
}

export function saveAttendanceError(status: number): string {
  const messages: Record<number, string> = {
    400: 'Chưa lưu được: danh sách học sinh vừa thay đổi hoặc ghi chú dài quá 500 ký tự. Vui lòng tải lại trang.',
    403: 'Chỉ giáo viên của lớp được điểm danh.',
    404: 'Không tìm thấy buổi học hoặc giáo viên dạy thay. Vui lòng tải lại trang.',
    409: 'Chưa lưu được: chưa tới giờ điểm danh, buổi đã nghỉ, lớp đã kết thúc, hoặc giáo viên dạy thay đã bị khoá tài khoản.',
  };
  return messages[status] ?? 'Hệ thống đang bận. Vui lòng thử lại sau ít phút.';
}
