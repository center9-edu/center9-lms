// Teacher/assistant dashboard data from GET /teaching/sessions.
import { vietnamWeek } from './learner-dashboard.ts';
import { vietnamDateTime } from './vietnam-time.ts';

/** Mirrors the API's TeachingSessionDto. */
export interface TeachingSession {
  id: string;
  number: number | null;
  startsAt: string;
  endsAt: string;
  opensAt: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  lesson: { id: string; title: string; partNumber: number; partCount: number } | null;
  class: { code: string; name: string; courseTitle: string; myRole: 'MAIN_TEACHER' | 'ASSISTANT' };
  studentCount: number;
  markedCount: number;
}

/** Agreed 2026-12-18: open (15 min before start), not cancelled, and some active student still unmarked. */
export const needsAttendance = (s: TeachingSession, now: Date) =>
  s.status !== 'CANCELLED' && s.studentCount > 0 && s.markedCount < s.studentCount && now >= new Date(s.opensAt);

const LOOKBACK_DAYS = 30;

/** The 30 days ending this Vietnam week's Sunday: this week, plus earlier sessions still waiting for attendance (API max: 31). */
export function attendanceRange(now: Date) {
  const week = vietnamWeek(now);
  const from = new Date(`${week.to}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - (LOOKBACK_DAYS - 1));
  return { from: from.toISOString().slice(0, 10), to: week.to, week };
}

export function teacherSummary(sessions: TeachingSession[], now = new Date()) {
  const { week } = attendanceRange(now);
  const today = vietnamDateTime(now.toISOString()).date;
  const live = sessions.filter((s) => s.status !== 'CANCELLED');
  const dayOf = (s: TeachingSession) => vietnamDateTime(s.startsAt).date;
  return {
    // Classes with a session in the range, and their active students (a student in two classes counts twice).
    classCount: new Set(sessions.map((s) => s.class.code)).size,
    studentCount: [...new Map(sessions.map((s) => [s.class.code, s.studentCount])).values()].reduce((a, b) => a + b, 0),
    today: live.filter((s) => dayOf(s) === today),
    week: live.filter((s) => dayOf(s) >= week.from && dayOf(s) <= week.to),
    toMark: sessions.filter((s) => needsAttendance(s, now)),
  };
}
