import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUSY_MESSAGE, explainError, parseCompleted, runErrorMessage, summarize, testLabel } from './practice.ts';
import type { TestResult } from './practice.ts';

test('Python errors get a child-friendly explanation', () => {
  assert.match(explainError('  File "x", line 2\nIndentationError: expected an indented block')!, /thụt đầu dòng/);
  assert.match(explainError("NameError: name 'x' is not defined")!, /tên biến/);
  assert.equal(explainError('Something else'), undefined);
});

test('summary depends on mode and how many passed', () => {
  assert.match(summarize({ passedCount: 4, totalCount: 4, tests: [] }, 'submit'), /cả 4 test/);
  assert.match(summarize({ passedCount: 2, totalCount: 2, tests: [] }, 'run'), /Nộp bài/);
  assert.match(summarize({ passedCount: 1, totalCount: 3, tests: [] }, 'submit'), /còn 2 test/);
  assert.match(summarize({ passedCount: 0, totalCount: 3, tests: [] }, 'run'), /Chưa đúng/);
});

test('samples and hidden tests are numbered separately', () => {
  const t = (hidden: boolean): TestResult => ({ verdict: 'passed', hidden });
  const tests = [t(false), t(false), t(true), t(true)];
  assert.deepEqual(
    tests.map((_, i) => testLabel(tests, i)),
    ['Ví dụ 1', 'Ví dụ 2', 'Test ẩn 1', 'Test ẩn 2'],
  );
});

test('run errors map to messages', () => {
  assert.match(runErrorMessage(429), /một phút/);
  assert.match(runErrorMessage(400), /trống hoặc quá dài/);
  assert.equal(runErrorMessage(503), BUSY_MESSAGE);
});

test('stored progress is read leniently', () => {
  assert.deepEqual(parseCompleted(null), []);
  assert.deepEqual(parseCompleted('a,,b,a'), ['a', 'b']);
});
