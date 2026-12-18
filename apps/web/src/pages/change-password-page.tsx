import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { FormEvent } from 'react';
import { api } from '../lib/api';
import { BUSY_MESSAGE, changePasswordErrorMessage, NEW_PASSWORD_MAX, NEW_PASSWORD_MIN, validateNewPassword } from '../lib/auth-messages';
import { sessionQuery } from '../lib/session';
import { Button } from '../ui/button';
import { Alert } from '../ui/feedback';
import { TextField } from '../ui/field';
import { AuthCard } from './auth-card';

export function ChangePasswordPage({ mustChange }: { mustChange: boolean }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const change = useMutation({
    mutationFn: async ({ current, next, confirm }: { current: string; next: string; confirm: string }) => {
      const invalid = validateNewPassword(current, next, confirm);
      if (invalid) throw new Error(invalid);
      const res = await api('/auth/password', { method: 'POST', json: { currentPassword: current, newPassword: next } }).catch(() => null);
      if (!res) throw new Error(BUSY_MESSAGE);
      if (res.status === 401) {
        queryClient.setQueryData(sessionQuery.queryKey, null);
        void navigate({ to: '/dang-nhap' });
      }
      if (!res.ok) throw new Error(changePasswordErrorMessage(res.status));
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries(sessionQuery);
      void navigate({ to: '/' });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    change.mutate({ current: String(form.get('current')), next: String(form.get('next')), confirm: String(form.get('confirm')) });
  }

  return (
    <AuthCard title="Đổi mật khẩu">
      {mustChange && <p className="mb-4 text-body text-muted">Bạn đang dùng mật khẩu tạm. Hãy đặt mật khẩu mới để tiếp tục.</p>}
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField label="Mật khẩu hiện tại" name="current" type="password" autoComplete="current-password" maxLength={NEW_PASSWORD_MAX} required />
        <TextField label="Mật khẩu mới" name="next" type="password" autoComplete="new-password" minLength={NEW_PASSWORD_MIN} maxLength={NEW_PASSWORD_MAX} required />
        <TextField label="Nhập lại mật khẩu mới" name="confirm" type="password" autoComplete="new-password" maxLength={NEW_PASSWORD_MAX} required />
        {change.error && <Alert status="error">{change.error.message}</Alert>}
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? 'Đang lưu…' : 'Đổi mật khẩu'}
        </Button>
      </form>
    </AuthCard>
  );
}
