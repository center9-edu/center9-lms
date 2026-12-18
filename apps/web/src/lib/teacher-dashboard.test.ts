import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attendanceRange, needsAttendance, teacherSummary } from './teacher-dashboard.ts';
import type { TeachingSession } from './teacher-dashboard.ts';

const at = (local: string) => new Date(`${local}+07:00`).toISOString();
const s = (id: string, start: string, over: Partial<TeachingSession> = {}): TeachingSession => ({
  id,
  number: 1,
  startsAt: at(start),
  endsAt: at(start),
  opensAt: new Date(new Date(at(start)).getTime() - 15 * 60_000).toISOString(),
  status: 'SCHEDULED',
  lesson: null,
  class: { code: 'LH0001', name: 'Python', courseTitle: 'Python', myRole: 'MAIN_TEACHER' },
  studentCount: 10,
  markedCount: 0,
  ...over,
});

test('a session needs attendance once it opens, until every active student is marked; never when cancelled or empty', () => {
  const now = new Date(at('2026-12-16T18:00'));
  assert.equal(needsAttendance(s('a', '2026-12-16T18:10'), now), true); // opens 17:55
  assert.equal(needsAttendance(s('b', '2026-12-16T18:20'), now), false); // opens 18:05
  assert.equal(needsAttendance(s('c', '2026-12-10T18:00', { status: 'COMPLETED', markedCount: 9 }), now), true);
  assert.equal(needsAttendance(s('d', '2026-12-10T18:00', { status: 'COMPLETED', markedCount: 10 }), now), false);
  assert.equal(needsAttendance(s('e', '2026-12-10T18:00', { status: 'CANCELLED' }), now), false);
  assert.equal(needsAttendance(s('f', '2026-12-10T18:00', { studentCount: 0 }), now), false);
});

test('one request covers this week and the 30 days before it', () => {
  assert.deepEqual(attendanceRange(new Date(at('2026-12-16T10:00'))), { from: '2026-11-21', to: '2026-12-20', week: { from: '2026-12-14', to: '2026-12-20' } });
});

test('summary: classes, today, this week (cancelled left out) and what needs attendance', () => {
  const now = new Date(at('2026-12-16T18:00'));
  const sessions = [
    s('old', '2026-12-01T18:00', { status: 'COMPLETED', class: { code: 'LH0002', name: 'Web', courseTitle: 'Web', myRole: 'ASSISTANT' } }),
    s('mon', '2026-12-14T18:00', { status: 'COMPLETED', markedCount: 10 }),
    s('wed', '2026-12-16T18:00'),
    s('wedx', '2026-12-16T08:00', { status: 'CANCELLED' }),
    s('fri', '2026-12-18T18:00'),
  ];
  const summary = teacherSummary(sessions, now);
  assert.equal(summary.classCount, 2);
  assert.equal(summary.studentCount, 20);
  assert.deepEqual(summary.today.map((x) => x.id), ['wed']);
  assert.deepEqual(summary.week.map((x) => x.id), ['mon', 'wedx', 'wed', 'fri'].filter((id) => id !== 'wedx'));
  assert.deepEqual(summary.toMark.map((x) => x.id), ['old', 'wed']);
});
