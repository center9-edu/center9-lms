import type { SessionUser } from '../lib/session';
import { isStaff } from '../lib/session';
import { LearnerDashboardPage } from './learner-dashboard-page';
import { TeacherDashboardPage } from './teacher-dashboard-page';

/** Teachers/assistants and learners get their dashboards; other staff a placeholder (agreed 2026-12-18). */
export function HomePage({ user }: { user: SessionUser }) {
  if (user.roles.includes('TEACHER')) return <TeacherDashboardPage user={user} />;
  if (!isStaff(user) && user.roles.some((role) => role === 'STUDENT' || role === 'PARENT')) {
    return <LearnerDashboardPage user={user} />;
  }
  return <h1 className="text-h1 font-bold">Chào {user.fullName}!</h1>;
}
