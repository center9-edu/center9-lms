// Student/parent dashboard data, derived from GET /learner/classes and /learner/classes/:code.
// No completion tracking exists yet: progress is sessions held over sessions planned (agreed 2026-12-18).
import { lessonOpenDay } from './lesson-schedule.ts';
import { vietnamDateTime } from './vietnam-time.ts';

type ClassStatus = 'DRAFT' | 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
type SessionStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

/** Mirrors the API's LearnerClassDto. */
export interface LearnerClass {
  code: string;
  name: string;
  status: ClassStatus;
  courseTitle: string;
  startDate: string | null;
  endDate: string | null;
  teachers: { fullName: string; role: string }[];
  /** The learner themself, or the parent's children in this class. */
  students: string[];
}

/** Mirrors the API's LearnerClassDetailDto. */
export interface LearnerClassDetail extends LearnerClass {
  sessions: {
    number: number | null;
    startsAt: string;
    endsAt: string;
    status: SessionStatus;
    lesson: { id: string; title: string; partNumber: number; partCount: number; unlocked: boolean } | null;
    attendance: { student: string; status: AttendanceStatus }[];
  }[];
  attendance: { student: string; attended: number; marked: number }[];
  openLessons: { id: string; title: string; files: { id: string; fileName: string; sizeBytes: number }[] }[];
}

export function classProgress({ sessions }: LearnerClassDetail) {
  const planned = sessions.filter((s) => s.status !== 'CANCELLED');
  const held = planned.filter((s) => s.status === 'COMPLETED').length;
  const lessons = new Set(planned.flatMap((s) => (s.lesson ? [s.lesson.id] : [])));
  const open = new Set(planned.flatMap((s) => (s.lesson?.unlocked ? [s.lesson.id] : [])));
  return {
    held,
    total: planned.length,
    percent: planned.length ? Math.round((held / planned.length) * 100) : 0,
    lessonsOpen: open.size,
    lessonCount: lessons.size,
  };
}

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Monday..Sunday (YYYY-MM-DD) of the Vietnam week containing `now`. */
export function vietnamWeek(now: Date): { from: string; to: string } {
  const today = vietnamDateTime(now.toISOString()).date;
  const sinceMonday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = addDays(today, -sinceMonday);
  return { from, to: addDays(from, 6) };
}

/** This week's sessions across classes, cancelled ones left out, in time order. */
export function sessionsThisWeek(classes: LearnerClassDetail[], now = new Date()) {
  const { from, to } = vietnamWeek(now);
  return classes
    .flatMap((c) => c.sessions.map((s) => ({ ...s, className: c.name, classCode: c.code })))
    .filter((s) => {
      const day = vietnamDateTime(s.startsAt).date;
      return s.status !== 'CANCELLED' && day >= from && day <= to;
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** One group per learner (a student has one; a parent, one per child), learners and classes in given order. */
export function byLearner<T extends LearnerClass>(classes: T[]): { learner: string; classes: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const c of classes) {
    for (const student of c.students) groups.set(student, [...(groups.get(student) ?? []), c]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b, 'vi')).map(([learner, list]) => ({ learner, classes: list }));
}

/** The class's lessons once each, in session order (cancelled sessions skipped), with the day each opens. */
export function lessonOutline({ sessions }: LearnerClassDetail) {
  const seen = new Map<string, { id: string; title: string; unlocked: boolean; opensOn: string | null }>();
  for (const s of sessions) {
    if (s.status === 'CANCELLED' || !s.lesson || seen.has(s.lesson.id)) continue;
    seen.set(s.lesson.id, { id: s.lesson.id, title: s.lesson.title, unlocked: s.lesson.unlocked, opensOn: lessonOpenDay(sessions, s.lesson.id) });
  }
  return [...seen.values()];
}

/** Previous and next open lesson around `lessonId`; locked lessons are skipped. */
export function adjacentLessons({ openLessons }: LearnerClassDetail, lessonId: string) {
  const index = openLessons.findIndex(({ id }) => id === lessonId);
  return { prev: openLessons[index - 1]?.id ?? null, next: index < 0 ? null : (openLessons[index + 1]?.id ?? null) };
}

/** "Học tiếp": the newest open lesson. */
export const continueLessonId = ({ openLessons }: LearnerClassDetail) => openLessons.at(-1)?.id ?? null;
