import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, createRoute, createRouter, notFound, Outlet, redirect } from '@tanstack/react-router';
import { isStaff, requireUser, sessionQuery, STUDENT_LIST_ROLES } from './lib/session';
import { AppShell } from './pages/app-shell';
import { ChangePasswordPage } from './pages/change-password-page';
import { HomePage } from './pages/home-page';
import { LearnerLessonPage } from './pages/learner-lesson-page';
import { LoginPage } from './pages/login-page';
import { SessionPage } from './pages/session-page';
import { StudentsPage } from './pages/students-page';
import type { StudentsSearch } from './pages/students-page';
import { STUDENT_STATUS } from './lib/students';
import type { StudentStatus } from './lib/students';
import { PracticeLayout, ProblemListPage, ProblemPage } from './practice/practice-pages';
import { UiKitPage } from './ui-kit-page';

const rootRoute = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Outlet,
  notFoundComponent: () => (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <p className="text-h3 font-semibold">Không tìm thấy trang.</p>
    </main>
  ),
});

// Pathless layout for every signed-in page: one session check, shared shell.
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  beforeLoad: async ({ context }) => ({ user: await requireUser(context.queryClient) }),
  component: function App() {
    return <AppShell user={appRoute.useRouteContext().user} />;
  },
});

const indexRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/',
  component: function Index() {
    return <HomePage user={indexRoute.useRouteContext().user} />;
  },
});

// Learners only: staff read lessons on the curriculum pages (not rebuilt yet), Word files included.
const learnerLessonRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/lop-hoc/$code/bai/$lessonId',
  beforeLoad: ({ context }) => {
    if (isStaff(context.user)) throw notFound();
  },
  component: function LearnerLesson() {
    const { code, lessonId } = learnerLessonRoute.useParams();
    return <LearnerLessonPage code={code} lessonId={lessonId} />;
  },
});

// Teachers and assistants of the class mark attendance here; the API checks who may read or edit.
const sessionRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/buoi-hoc/$sessionId',
  beforeLoad: ({ context }) => {
    if (!context.user.roles.includes('TEACHER')) throw notFound();
  },
  component: function Session() {
    return <SessionPage sessionId={sessionRoute.useParams().sessionId} />;
  },
});

const text = (value: unknown) => (typeof value === 'string' ? value : '');

// Agreed 2026-12-18: admins and every sales person; mirrors @Roles on the API's StudentsController.
const studentsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/hoc-vien',
  validateSearch: (search: Record<string, unknown>): StudentsSearch => ({
    query: text(search.query),
    status: Object.hasOwn(STUDENT_STATUS, text(search.status)) ? (text(search.status) as StudentStatus) : '',
    course: text(search.course),
    page: Number(search.page) || 1,
  }),
  beforeLoad: ({ context }) => {
    if (!STUDENT_LIST_ROLES.some((role) => context.user.roles.includes(role))) throw notFound();
  },
  component: function Students() {
    return <StudentsPage search={studentsRoute.useSearch()} />;
  },
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dang-nhap',
  beforeLoad: async ({ context }) => {
    if (await context.queryClient.ensureQueryData(sessionQuery)) throw redirect({ to: '/' });
  },
  component: LoginPage,
});

// Reachable with a temporary password, unlike every other signed-in page.
const changePasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/doi-mat-khau',
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData(sessionQuery);
    if (!user) throw redirect({ to: '/dang-nhap' });
    return { user };
  },
  component: function ChangePassword() {
    return <ChangePasswordPage mustChange={changePasswordRoute.useRouteContext().user.mustChangePassword} />;
  },
});

// Public coding practice: no session check, outside the shell (center9-website links here).
const practiceRoute = createRoute({ getParentRoute: () => rootRoute, path: '/luyen-tap', component: PracticeLayout });
const practiceListRoute = createRoute({ getParentRoute: () => practiceRoute, path: '/', component: ProblemListPage });
const practiceProblemRoute = createRoute({
  getParentRoute: () => practiceRoute,
  path: '$slug',
  component: function Problem() {
    return <ProblemPage slug={practiceProblemRoute.useParams().slug} />;
  },
});

// Design-system catalogue for developers; not part of production builds.
const uiKitRoute = createRoute({ getParentRoute: () => rootRoute, path: '/ui', component: UiKitPage });

const routes = [appRoute.addChildren([indexRoute, learnerLessonRoute, sessionRoute, studentsRoute]), loginRoute, changePasswordRoute, practiceRoute.addChildren([practiceListRoute, practiceProblemRoute])];

// ponytail: code-based routes, no file-routing plugin; switch when the route list gets long.
export const createAppRouter = (queryClient: QueryClient) =>
  createRouter({ routeTree: rootRoute.addChildren(import.meta.env.DEV ? [...routes, uiKitRoute] : routes), context: { queryClient } });

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
