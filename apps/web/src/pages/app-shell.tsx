import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, useNavigate } from '@tanstack/react-router';
import type { LinkProps } from '@tanstack/react-router';
import { api } from '../lib/api';
import { initialOf } from '../lib/names';
import { ROLE_LABELS, STUDENT_LIST_ROLES } from '../lib/session';
import type { Role, SessionUser } from '../lib/session';

interface NavItem {
  label: string;
  to: LinkProps['to'];
  /** Shown only to users with one of these roles; omitted = everyone signed in. */
  roles?: Role[];
}

// Each screen task adds its own entry here, with the same roles its route requires.
const NAV: NavItem[] = [
  { label: 'Tổng quan', to: '/' },
  { label: 'Học viên', to: '/hoc-vien', roles: STUDENT_LIST_ROLES },
];

export const visibleNav = (user: SessionUser) => NAV.filter((item) => !item.roles || item.roles.some((role) => user.roles.includes(role)));

function UserMenu({ user }: { user: SessionUser }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const logout = useMutation({
    // Revoke on the API; leave the screen even if it is unreachable (the cookie then expires on its own).
    mutationFn: () => api('/auth/logout', { method: 'POST' }).catch(() => undefined),
    onSettled: () => {
      queryClient.clear();
      void navigate({ to: '/dang-nhap' });
    },
  });

  // ponytail: native <details> dropdown, no menu library; it does not close on outside click.
  return (
    <details className="relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-2 py-1 hover:bg-subtle">
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-soft text-caption font-bold text-navy">
          {initialOf(user.fullName)}
        </span>
        <span className="hidden text-body font-medium sm:inline">{user.fullName}</span>
      </summary>
      <div className="absolute right-0 z-10 mt-2 w-56 rounded-xl border border-line bg-white p-2 shadow-lg">
        <p className="px-3 py-2 text-caption text-muted">{user.roles.map((role) => ROLE_LABELS[role]).join(', ')}</p>
        <Link to="/doi-mat-khau" className="block rounded-lg px-3 py-2 text-body hover:bg-subtle">
          Đổi mật khẩu
        </Link>
        <button
          type="button"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
          className="block w-full rounded-lg px-3 py-2 text-left text-body text-error-text hover:bg-error-bg disabled:opacity-50"
        >
          Đăng xuất
        </button>
      </div>
    </details>
  );
}

const NAV_LINK =
  'whitespace-nowrap rounded-lg px-3 py-2 text-body font-medium text-ink-2 hover:bg-subtle data-[status=active]:bg-soft data-[status=active]:text-brand';

/** Signed-in layout: header + role-based navigation (sidebar on wide screens, scrollable row on phones). */
export function AppShell({ user }: { user: SessionUser }) {
  const nav = visibleNav(user);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center justify-between border-b border-line bg-white px-4 sm:px-6">
        <Link to="/" className="text-body-lg font-bold text-navy">
          Center9Edu
        </Link>
        <UserMenu user={user} />
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <nav aria-label="Điều hướng chính" className="border-b border-line bg-white md:w-60 md:border-r md:border-b-0">
          <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-4">
            {nav.map((item) => (
              <li key={String(item.to)}>
                <Link to={item.to} activeOptions={{ exact: item.to === '/' }} className={`block ${NAV_LINK}`}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
