import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUSY_MESSAGE, changePasswordErrorMessage, loginErrorMessage, validateNewPassword } from './auth-messages.ts';

test('login errors never reveal whether the username exists', () => {
  assert.equal(loginErrorMessage(401), loginErrorMessage(400));
  assert.match(loginErrorMessage(429), /15 phút/);
  assert.match(loginErrorMessage(403), /khoá/);
  assert.equal(loginErrorMessage(500), BUSY_MESSAGE);
});

test('new password is checked before the API call', () => {
  assert.match(validateNewPassword('', 'abcdefgh', 'abcdefgh')!, /nhập đủ/);
  assert.match(validateNewPassword('old', 'short', 'short')!, /từ 8 đến 128/);
  assert.match(validateNewPassword('old', 'x'.repeat(129), 'x'.repeat(129))!, /từ 8 đến 128/);
  assert.match(validateNewPassword('old', 'abcdefgh', 'abcdefgX')!, /chưa giống/);
  assert.match(validateNewPassword('abcdefgh', 'abcdefgh', 'abcdefgh')!, /khác/);
  assert.equal(validateNewPassword('old-pass', 'abcdefgh', 'abcdefgh'), null);
});

test('change-password API errors map to messages', () => {
  assert.match(changePasswordErrorMessage(403), /không đúng/);
  assert.match(changePasswordErrorMessage(401), /đăng nhập lại/);
  assert.equal(changePasswordErrorMessage(502), BUSY_MESSAGE);
});
