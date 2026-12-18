// Staff student list (task 9b), from GET /students.
import { matchesSearch } from './search.ts';

/** Mirrors the API's StudentClassDto. */
export interface StudentClass {
  code: string;
  name: string;
  courseTitle: string;
  classStatus: 'DRAFT' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  enrollmentStatus: 'ACTIVE' | 'COMPLETED' | 'DROPPED' | 'REMOVED';
  sessionsHeld: number;
  sessionsPlanned: number;
}

/** Mirrors the API's StudentSummaryDto. */
export interface StudentSummary {
  userId: string;
  username: string;
  fullName: string;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
  studentCode: string | null;
  schoolName: string | null;
  /** Newest enrollment first. */
  classes: StudentClass[];
}

export type StudentStatus = 'STUDYING' | 'COMPLETED' | 'LEFT' | 'UNASSIGNED';

export const STUDENT_STATUS: Record<StudentStatus, { label: string; tone: 'info' | 'success' | 'warning' | 'error' }> = {
  STUDYING: { label: 'Đang học', tone: 'info' },
  COMPLETED: { label: 'Hoàn thành', tone: 'success' },
  LEFT: { label: 'Đã nghỉ', tone: 'error' },
  UNASSIGNED: { label: 'Chưa xếp lớp', tone: 'warning' },
};

/**
 * Agreed 2026-12-18: studying = any ACTIVE enrollment; completed = only COMPLETED; left = only DROPPED/REMOVED;
 * unassigned = no enrollment. ponytail: a mix of COMPLETED and DROPPED (no rule given) reads as completed.
 */
export function studentStatus({ classes }: StudentSummary): StudentStatus {
  if (classes.length === 0) return 'UNASSIGNED';
  if (classes.some((c) => c.enrollmentStatus === 'ACTIVE')) return 'STUDYING';
  if (classes.some((c) => c.enrollmentStatus === 'COMPLETED')) return 'COMPLETED';
  return 'LEFT';
}

/** The classes being studied, or else the most recent one. */
export function shownClasses({ classes }: StudentSummary): StudentClass[] {
  const active = classes.filter((c) => c.enrollmentStatus === 'ACTIVE');
  return active.length ? active : classes.slice(0, 1);
}

export function studentStats(students: StudentSummary[]) {
  const statuses = students.map(studentStatus);
  return {
    total: students.length,
    active: statuses.filter((s) => s === 'STUDYING').length,
    unassigned: statuses.filter((s) => s === 'UNASSIGNED').length,
  };
}

export interface StudentFilter {
  query: string;
  /** '' = any. */
  status: StudentStatus | '';
  /** Course title; '' = any. */
  course: string;
}

export const filterStudents = (students: StudentSummary[], { query, status, course }: StudentFilter) =>
  students.filter(
    (s) =>
      matchesSearch([s.fullName, s.studentCode, s.username], query) &&
      (!status || studentStatus(s) === status) &&
      (!course || s.classes.some((c) => c.courseTitle === course)),
  );

const PAGE_SIZE = 20;

export function pageOf<T>(items: T[], requested: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, requested), pageCount);
  return { items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), page, pageCount };
}
