import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { FormEvent } from 'react';
import { api } from '../lib/api';
import { BUSY_MESSAGE, loginErrorMessage } from '../lib/auth-messages';
import { sessionQuery } from '../lib/session';
import type { SessionUser } from '../lib/session';
import { Button } from '../ui/button';
import { Alert } from '../ui/feedback';
import { TextField } from '../ui/field';
import { AuthCard } from './auth-card';

export function LoginPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const login = useMutation({
    mutationFn: async (credentials: { username: string; password: string }) => {
      const res = await api('/auth/login', { method: 'POST', json: credentials }).catch(() => null);
      if (!res) throw new Error(BUSY_MESSAGE);
      if (!res.ok) throw new Error(loginErrorMessage(res.status));
      return (await res.json()) as SessionUser;
    },
    onSuccess: (user) => {
      queryClient.setQueryData(sessionQuery.queryKey, user);
      void navigate({ to: user.mustChangePassword ? '/doi-mat-khau' : '/' });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    login.mutate({ username: String(form.get('username')), password: String(form.get('password')) });
  }

  return (
    <AuthCard title="Đăng nhập">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField label="Tên đăng nhập" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={100} required />
        <TextField label="Mật khẩu" name="password" type="password" autoComplete="current-password" maxLength={128} required />
        {login.error && <Alert status="error">{login.error.message}</Alert>}
        <Button type="submit" disabled={login.isPending}>
          {login.isPending ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
      </form>
    </AuthCard>
  );
}
