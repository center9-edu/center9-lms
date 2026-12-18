// Vietnamese messages for auth responses. Pure functions so they can be tested with node:test.

export const BUSY_MESSAGE = 'Hệ thống đang bận. Vui lòng thử lại sau ít phút.';

/** Mirrors the API's changePasswordSchema. */
export const NEW_PASSWORD_MIN = 8;
export const NEW_PASSWORD_MAX = 128;

export function loginErrorMessage(status: number): string {
  if (status === 400 || status === 401) return 'Tên đăng nhập hoặc mật khẩu không đúng.';
  if (status === 429) return 'Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.';
  if (status === 403) return 'Tài khoản này đang bị khoá. Vui lòng liên hệ trung tâm.';
  return BUSY_MESSAGE;
}

/** Checks the form before calling the API; returns a message, or null when it may be sent. */
export function validateNewPassword(current: string, next: string, confirm: string): string | null {
  if (!current || !next) return 'Vui lòng nhập đủ mật khẩu hiện tại và mật khẩu mới.';
  if (next.length < NEW_PASSWORD_MIN || next.length > NEW_PASSWORD_MAX) {
    return `Mật khẩu mới cần có từ ${NEW_PASSWORD_MIN} đến ${NEW_PASSWORD_MAX} ký tự.`;
  }
  if (next !== confirm) return 'Hai lần nhập mật khẩu mới chưa giống nhau.';
  if (next === current) return 'Mật khẩu mới cần khác mật khẩu hiện tại.';
  return null;
}

export function changePasswordErrorMessage(status: number): string {
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (status === 403) return 'Mật khẩu hiện tại không đúng.';
  if (status === 400) return `Mật khẩu mới cần có từ ${NEW_PASSWORD_MIN} đến ${NEW_PASSWORD_MAX} ký tự và khác mật khẩu hiện tại.`;
  return BUSY_MESSAGE;
}
