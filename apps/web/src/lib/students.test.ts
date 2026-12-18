import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterStudents, pageOf, shownClasses, studentStats, studentStatus } from './students.ts';
import type { StudentClass, StudentSummary } from './students.ts';

const klass = (code: string, enrollmentStatus: StudentClass['enrollmentStatus'], courseTitle = 'Python'): StudentClass => ({
  code,
  name: `Lớp ${code}`,
  courseTitle,
  classStatus: 'IN_PROGRESS',
  enrollmentStatus,
  sessionsHeld: 3,
  sessionsPlanned: 12,
});
const student = (fullName: string, classes: StudentClass[], studentCode: string | null = null): StudentSummary => ({
  userId: fullName,
  username: fullName,
  fullName,
  status: 'ACTIVE',
  studentCode,
  schoolName: null,
  classes,
});

test('status follows the agreed rule (2026-12-18)', () => {
  assert.equal(studentStatus(student('a', [klass('1', 'ACTIVE'), klass('2', 'DROPPED')])), 'STUDYING');
  assert.equal(studentStatus(student('b', [klass('1', 'COMPLETED'), klass('2', 'COMPLETED')])), 'COMPLETED');
  assert.equal(studentStatus(student('c', [klass('1', 'DROPPED'), klass('2', 'REMOVED')])), 'LEFT');
  assert.equal(studentStatus(student('d', [])), 'UNASSIGNED');
  // Neither rule fits (finished one class, dropped another): the finished class wins over leaving.
  assert.equal(studentStatus(student('e', [klass('1', 'COMPLETED'), klass('2', 'DROPPED')])), 'COMPLETED');
});

test('the table shows the classes being studied, else the most recent one', () => {
  assert.deepEqual(shownClasses(student('a', [klass('1', 'COMPLETED'), klass('2', 'ACTIVE'), klass('3', 'ACTIVE')])).map((c) => c.code), ['2', '3']);
  assert.deepEqual(shownClasses(student('b', [klass('1', 'COMPLETED'), klass('2', 'DROPPED')])).map((c) => c.code), ['1']);
  assert.deepEqual(shownClasses(student('c', [])), []);
});

test('stats: total, active (at least one class being studied), unassigned', () => {
  const list = [student('a', [klass('1', 'ACTIVE')]), student('b', [klass('1', 'COMPLETED')]), student('c', []), student('d', [])];
  assert.deepEqual(studentStats(list), { total: 4, active: 1, unassigned: 2 });
});

test('filter by search (accents optional, name or code), status and course', () => {
  const list = [student('Nguyễn Văn Minh', [klass('1', 'ACTIVE', 'Python')], 'HS0001'), student('Lê Bảo An', [klass('2', 'COMPLETED', 'Web')], 'HS0002'), student('Trần Đức', [])];
  const names = (f: Parameters<typeof filterStudents>[1]) => filterStudents(list, f).map((s) => s.fullName);
  assert.deepEqual(names({ query: 'minh', status: '', course: '' }), ['Nguyễn Văn Minh']);
  assert.deepEqual(names({ query: 'duc', status: '', course: '' }), ['Trần Đức']);
  assert.deepEqual(names({ query: 'hs0002', status: '', course: '' }), ['Lê Bảo An']);
  assert.deepEqual(names({ query: '', status: 'UNASSIGNED', course: '' }), ['Trần Đức']);
  assert.deepEqual(names({ query: '', status: '', course: 'Web' }), ['Lê Bảo An']);
});

test('pages of 20, the page clamped to what exists', () => {
  const items = Array.from({ length: 45 }, (_, i) => i);
  assert.deepEqual(pageOf(items, 1), { items: items.slice(0, 20), page: 1, pageCount: 3 });
  assert.deepEqual(pageOf(items, 3).items, [40, 41, 42, 43, 44]);
  assert.equal(pageOf(items, 9).page, 3);
  assert.deepEqual(pageOf([], 1), { items: [], page: 1, pageCount: 1 });
});
