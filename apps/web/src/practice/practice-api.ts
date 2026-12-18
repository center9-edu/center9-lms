import { queryOptions } from '@tanstack/react-query';
import { api } from '../lib/api';
import { ApiError } from '../lib/learner-api';
import { BUSY_MESSAGE, runErrorMessage } from '../lib/practice';
import type { ProblemDetail, ProblemSummary, RunMode, RunResult } from '../lib/practice';

async function getJson<T>(path: string): Promise<T> {
  const res = await api(path);
  if (!res.ok) throw new ApiError(res.status);
  return (await res.json()) as T;
}

// Public endpoints: no session needed (@Public() on the API).
export const problemsQuery = queryOptions({ queryKey: ['practice'], queryFn: () => getJson<ProblemSummary[]>('/coding-practice/problems'), staleTime: Infinity });

export const problemQuery = (slug: string) =>
  queryOptions({ queryKey: ['practice', slug], queryFn: () => getJson<ProblemDetail>(`/coding-practice/problems/${encodeURIComponent(slug)}`), staleTime: Infinity });

/** Throws an Error with a message for the child; the API rate-limits by IP. */
export async function runCode(slug: string, code: string, mode: RunMode): Promise<RunResult> {
  const res = await api(`/coding-practice/problems/${encodeURIComponent(slug)}/runs`, {
    method: 'POST',
    json: { code, mode },
    signal: AbortSignal.timeout(25_000),
  }).catch(() => null);
  if (!res) throw new Error(BUSY_MESSAGE);
  if (!res.ok) throw new Error(runErrorMessage(res.status));
  return (await res.json()) as RunResult;
}
