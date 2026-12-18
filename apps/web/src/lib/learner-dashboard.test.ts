import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adjacentLessons, byLearner, classProgress, continueLessonId, lessonOutline, sessionsThisWeek, vietnamWeek } from './learner-dashboard.ts';
import type { LearnerClass, LearnerClassDetail } from './learner-dashboard.ts';

const session = (startsAt: string, status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED', lessonId: string | null = null, unlocked = false) => ({
  number: 1,
  startsAt,
  endsAt: startsAt,
  status,
  lesson: lessonId ? { id: lessonId, title: `Bài ${lessonId}`, partNumber: 1, partCount: 1, unlocked } : null,
  attendance: [],
});

const detail = (sessions: LearnerClassDetail['sessions'], name = 'Web-01'): LearnerClassDetail => ({
  code: name,
  name,
  status: 'IN_PROGRESS',
  courseTitle: 'Web',
  startDate: null,
  endDate: null,
  teachers: [],
  students: ['An'],
  sessions,
  attendance: [],
  openLessons: [],
});

test('progress counts held sessions over the sessions that will happen; cancelled ones do not count', () => {
  const d = detail([
    session('2026-12-01T11:00:00Z', 'COMPLETED', 'a', true),
    session('2026-12-03T11:00:00Z', 'CANCELLED', 'b'),
    session('2026-12-05T11:00:00Z', 'COMPLETED', 'b', true),
    session('2026-12-08T11:00:00Z', 'SCHEDULED', 'c'),
  ]);
  assert.deepEqual(classProgress(d), { held: 2, total: 3, percent: 67, lessonsOpen: 2, lessonCount: 3 });
  assert.deepEqual(classProgress(detail([])), { held: 0, total: 0, percent: 0, lessonsOpen: 0, lessonCount: 0 });
});

test('the Vietnam week runs Monday to Sunday, in Vietnam time', () => {
  // Sunday 2026-12-20 23:30 in Vietnam is still the week of Monday 14th.
  assert.deepEqual(vietnamWeek(new Date('2026-12-20T16:30:00Z')), { from: '2026-12-14', to: '2026-12-20' });
  // 00:30 Monday in Vietnam is the new week, though it is still Sunday in UTC.
  assert.deepEqual(vietnamWeek(new Date('2026-12-20T17:30:00Z')), { from: '2026-12-21', to: '2026-12-27' });
});

test('this week keeps non-cancelled sessions of every class, in time order', () => {
  const now = new Date('2026-12-16T03:00:00Z');
  const a = detail([session('2026-12-18T11:00:00Z', 'SCHEDULED'), session('2026-12-21T11:00:00Z', 'SCHEDULED')], 'A');
  const b = detail([session('2026-12-14T01:00:00Z', 'COMPLETED'), session('2026-12-15T11:00:00Z', 'CANCELLED')], 'B');
  assert.deepEqual(
    sessionsThisWeek([a, b], now).map((s) => [s.className, s.startsAt]),
    [
      ['B', '2026-12-14T01:00:00Z'],
      ['A', '2026-12-18T11:00:00Z'],
    ],
  );
});

test('classes are grouped per learner, so a parent sees each child separately', () => {
  const c = (code: string, students: string[]): LearnerClass => ({ ...detail([], code), students });
  const groups = byLearner([c('X', ['An', 'Bình']), c('Y', ['Bình'])]);
  assert.deepEqual(
    groups.map((g) => [g.learner, g.classes.map((k) => k.code)]),
    [
      ['An', ['X']],
      ['Bình', ['X', 'Y']],
    ],
  );
});

test('the outline lists each lesson once, in session order, with the day a locked one opens', () => {
  const d = detail([
    session('2026-12-01T11:00:00Z', 'COMPLETED', 'a', true),
    session('2026-12-03T11:00:00Z', 'COMPLETED', 'a', true),
    session('2026-12-05T11:00:00Z', 'CANCELLED', 'x'),
    session('2026-12-08T11:00:00Z', 'SCHEDULED', 'b'),
  ]);
  assert.deepEqual(lessonOutline(d), [
    { id: 'a', title: 'Bài a', unlocked: true, opensOn: '01/12/2026' },
    { id: 'b', title: 'Bài b', unlocked: false, opensOn: '08/12/2026' },
  ]);
});

test('previous and next move between open lessons only; continue goes to the newest open one', () => {
  const d = { ...detail([]), openLessons: ['a', 'b', 'c'].map((id) => ({ id, title: id, files: [] })) };
  assert.deepEqual(adjacentLessons(d, 'b'), { prev: 'a', next: 'c' });
  assert.deepEqual(adjacentLessons(d, 'a'), { prev: null, next: 'b' });
  assert.deepEqual(adjacentLessons(d, 'c'), { prev: 'b', next: null });
  assert.equal(continueLessonId(d), 'c');
  assert.equal(continueLessonId(detail([])), null);
});
