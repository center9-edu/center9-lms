import { queryOptions } from '@tanstack/react-query';
import { api } from './api';
import { ApiError } from './learner-api';
import type { TeachingSession } from './teacher-dashboard';

export const teachingSessionsQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ['teaching', 'sessions', from, to],
    queryFn: async () => {
      const res = await api(`/teaching/sessions?from=${from}&to=${to}`);
      if (!res.ok) throw new ApiError(res.status);
      return (await res.json()) as TeachingSession[];
    },
  });
