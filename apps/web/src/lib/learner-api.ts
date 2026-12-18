import { queryOptions } from '@tanstack/react-query';
import { api } from './api';
import type { LearnerClass, LearnerClassDetail } from './learner-dashboard';

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API responded with ${status}`);
  }
}

async function getJson<T>(path: string): Promise<T> {
  const res = await api(path);
  if (!res.ok) throw new ApiError(res.status);
  return (await res.json()) as T;
}

export const learnerClassesQuery = queryOptions({
  queryKey: ['learner', 'classes'],
  queryFn: () => getJson<LearnerClass[]>('/learner/classes'),
});

export const learnerClassQuery = (code: string) =>
  queryOptions({
    queryKey: ['learner', 'classes', code],
    queryFn: () => getJson<LearnerClassDetail>(`/learner/classes/${encodeURIComponent(code)}`),
  });

/** Same-origin URL of a lesson file; the API checks the session cookie and that the lesson is open to this learner. */
export const lessonFileUrl = (fileId: string) => `/api/lesson-files/${encodeURIComponent(fileId)}`;
