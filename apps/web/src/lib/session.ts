import { queryOptions } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { notFound, redirect } from '@tanstack/react-router';
import { api } from './api';

export type Role = 'SUPER_ADMIN' | 'CENTER_ADMIN' | 'SALES' | 'TEACHER' | 'STUDENT' | 'PARENT';

export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: 'Học sinh',
  PARENT: 'Phụ huynh',
  TEACHER: 'Giáo viên',
  SALES: 'Tư vấn tuyển sinh',
  CENTER_ADMIN: 'Quản lý trung tâm',
  SUPER_ADMIN: 'Quản trị hệ thống',
};

export interface SessionUser {
  id: string;
  username: string;
  fullName: string;
  roles: Role[];
  mustChangePassword: boolean;
}

/** The signed-in user, or null. The API checks the session on every call; this only decides what to show. */
export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async (): Promise<SessionUser | null> => {
    const res = await api('/auth/me');
    if (res.status === 401) return null;
    if (!res.ok) throw new Error(`API responded with ${res.status}`);
    return (await res.json()) as SessionUser;
  },
  staleTime: 5 * 60 * 1000,
});

/**
 * For a route's beforeLoad: sends visitors to log in, users with a temporary password to change it,
 * and hides the page (404) from users without one of `roles`. The API checks again on every call.
 */
export async function requireUser(queryClient: QueryClient, roles?: Role[]): Promise<SessionUser> {
  const user = await queryClient.ensureQueryData(sessionQuery);
  if (!user) throw redirect({ to: '/dang-nhap' });
  if (user.mustChangePassword) throw redirect({ to: '/doi-mat-khau' });
  if (roles && !roles.some((role) => user.roles.includes(role))) throw notFound();
  return user;
}

/** Staff views win for someone who also has a learner role, as on the API. */
export const isStaff = (user: SessionUser) => (['SUPER_ADMIN', 'CENTER_ADMIN', 'SALES', 'TEACHER'] as Role[]).some((role) => user.roles.includes(role));

/** May list students; mirrors @Roles on the API's StudentsController (agreed 2026-12-18). */
export const STUDENT_LIST_ROLES: Role[] = ['SUPER_ADMIN', 'CENTER_ADMIN', 'SALES'];
