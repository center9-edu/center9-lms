import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, Outlet } from '@tanstack/react-router';
import { lazy, Suspense, useState } from 'react';
import { ApiError } from '../lib/learner-api';
import { explainError, summarize, testLabel, VERDICT_LABELS } from '../lib/practice';
import type { ProblemDetail, RunMode, TestResult } from '../lib/practice';
import { Button, buttonClass } from '../ui/button';
import { Alert, Badge } from '../ui/feedback';
import { problemQuery, problemsQuery, runCode } from './practice-api';
import { markCompleted, useCompletedSlugs } from './progress';

// CodeMirror loads only on a problem page.
const CodeEditor = lazy(() => import('./code-editor'));

/** Public, no login: the marketing site (center9-website) links here. Built-time, public value: not a secret. */
const TRIAL_SIGNUP_URL = import.meta.env.VITE_TRIAL_SIGNUP_URL;

const LOAD_ERROR = 'Không tải được bài tập. Em thử tải lại trang sau ít phút nhé.';

export function PracticeLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="flex items-center gap-4 border-b border-line px-6 py-3">
        <Link to="/luyen-tap" className="font-bold text-navy">
          Center9Edu <span className="ml-2 font-normal text-muted">Luyện tập Python</span>
        </Link>
        <Link to="/" className="ml-auto text-body font-semibold text-brand underline">
          Vào LMS
        </Link>
      </header>
      <Outlet />
    </div>
  );
}

export function ProblemListPage() {
  const query = useQuery(problemsQuery);
  const completed = useCompletedSlugs();
  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-10">
      <h1 className="mb-2 text-h1 font-bold">Thử viết code Python ngay trên trình duyệt</h1>
      <p className="mb-8 text-body-lg text-muted">Không cần cài đặt, không cần đăng nhập. Hãy bắt đầu từ bài đầu tiên, nếu bí đã có gợi ý giúp em!</p>
      {query.isPending && <p className="text-muted">Đang tải…</p>}
      {query.isError && <Alert status="error">{LOAD_ERROR}</Alert>}
      <ol className="flex flex-col gap-3">
        {query.data?.map((problem, index) => (
          <li key={problem.slug}>
            <Link to="/luyen-tap/$slug" params={{ slug: problem.slug }} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-4 hover:border-brand">
              <span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-full bg-soft font-bold text-brand">
                {index + 1}
              </span>
              <span className="flex flex-[1_1_14rem] flex-col">
                <span className="font-semibold">{problem.title}</span>
                <span className="text-body text-muted">{problem.summary}</span>
              </span>
              <Badge status="info">{problem.level}</Badge>
              {completed.includes(problem.slug) && <span className="text-body font-semibold text-success-text">✓ Đã xong</span>}
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}

function OutputBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="mt-2 mb-0.5 text-caption text-muted">{label}</p>
      <pre className="rounded-md bg-subtle px-2.5 py-2 text-body whitespace-pre-wrap wrap-anywhere">{text || '(không có gì)'}</pre>
    </div>
  );
}

const OUTPUT_GRID = 'mb-2 grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-2';

function TestRow({ test, label }: { test: TestResult; label: string }) {
  const explanation = test.errorOutput ? explainError(test.errorOutput) : undefined;
  return (
    <li className="rounded-lg border border-line px-3 py-2">
      <p className={test.verdict === 'passed' ? 'text-success-text' : 'text-error-text'}>
        <strong>{label}:</strong> {VERDICT_LABELS[test.verdict]}
      </p>
      {!test.hidden && test.verdict !== 'passed' && (
        <>
          {explanation && <p className="my-1.5">{explanation}</p>}
          <div className={OUTPUT_GRID}>
            <OutputBlock label="Dữ liệu vào" text={test.input ?? ''} />
            <OutputBlock label="Kết quả mong muốn" text={test.expectedOutput ?? ''} />
            <OutputBlock label="Chương trình của em in ra" text={test.actualOutput ?? ''} />
          </div>
          {test.errorOutput && <OutputBlock label="Thông báo lỗi của Python" text={test.errorOutput} />}
        </>
      )}
    </li>
  );
}

function Workspace({ problem, nextSlug }: { problem: ProblemDetail; nextSlug?: string }) {
  const [code, setCode] = useState(problem.starterCode);
  const [editorKey, setEditorKey] = useState(0);
  const [hintsShown, setHintsShown] = useState(0);
  const run = useMutation({
    mutationFn: ({ mode }: { mode: RunMode }) => runCode(problem.slug, code, mode),
    onSuccess: (result, { mode }) => {
      if (mode === 'submit' && result.passedCount === result.totalCount) markCompleted(problem.slug);
    },
  });
  const mode = run.variables?.mode;
  const solved = run.data && mode === 'submit' && run.data.passedCount === run.data.totalCount;

  return (
    <main className="grid min-h-0 flex-1 grid-cols-1 min-[56rem]:grid-cols-[minmax(20rem,2fr)_minmax(0,3fr)]">
      <section aria-labelledby="problem-title" className="border-b border-line px-6 pt-5 pb-8 wrap-anywhere min-[56rem]:border-r min-[56rem]:border-b-0">
        <Link to="/luyen-tap" className="text-body text-brand underline">
          ← Danh sách bài
        </Link>
        <h1 id="problem-title" className="mt-3 mb-1 text-h2 font-bold">
          {problem.title}
        </h1>
        <Badge status="info">{problem.level}</Badge>
        {problem.statement.map((paragraph) => (
          <p key={paragraph} className="my-4">
            {paragraph}
          </p>
        ))}
        <h2 className="mt-6 mb-2 text-body-lg font-bold">Ví dụ</h2>
        {problem.examples.map((example, index) => (
          <div key={example.input} className={OUTPUT_GRID}>
            <OutputBlock label={`Ví dụ ${index + 1}: dữ liệu vào`} text={example.input} />
            <OutputBlock label="Kết quả in ra" text={example.output} />
          </div>
        ))}
        <h2 className="mt-6 mb-2 text-body-lg font-bold">Gợi ý</h2>
        {problem.hints.slice(0, hintsShown).map((hint) => (
          <p key={hint} className="my-4 border-l-[3px] border-brand bg-soft px-3 py-2">
            {hint}
          </p>
        ))}
        {hintsShown < problem.hints.length && (
          <Button variant="outline" onClick={() => setHintsShown(hintsShown + 1)}>
            {hintsShown === 0 ? 'Xem gợi ý' : 'Xem gợi ý tiếp theo'}
          </Button>
        )}
      </section>

      <section aria-label="Viết và chạy code" className="flex min-w-0 flex-col gap-2 px-6 pt-5 pb-8">
        <Suspense fallback={<p className="text-muted">Đang tải ô viết code…</p>}>
          <CodeEditor key={editorKey} initialCode={problem.starterCode} onChange={setCode} />
        </Suspense>
        <p className="text-caption text-muted">Phím Tab dùng để thụt đầu dòng. Muốn rời ô code bằng bàn phím: nhấn Esc rồi Tab.</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate({ mode: 'run' })}>
            {run.isPending && mode === 'run' ? 'Đang chạy...' : 'Chạy thử'}
          </Button>
          <Button disabled={run.isPending} onClick={() => run.mutate({ mode: 'submit' })}>
            {run.isPending && mode === 'submit' ? 'Đang chấm...' : 'Nộp bài'}
          </Button>
          <button
            type="button"
            disabled={run.isPending}
            onClick={() => {
              setCode(problem.starterCode);
              setEditorKey((key) => key + 1);
            }}
            className="rounded-lg px-3 py-2 text-body text-muted underline disabled:opacity-60"
          >
            Khôi phục code ban đầu
          </button>
        </div>

        <div className="min-h-6" aria-live="polite">
          {run.isError && <Alert status="error">{run.error.message}</Alert>}
          {run.data && mode && (
            <>
              <p className={`my-2 rounded-lg px-3.5 py-2.5 font-semibold ${solved ? 'bg-success-bg text-success-text' : 'bg-subtle'}`}>{summarize(run.data, mode)}</p>
              <ul className="mb-3 flex flex-col gap-2">
                {run.data.tests.map((test, index) => (
                  <TestRow key={index} test={test} label={testLabel(run.data.tests, index)} />
                ))}
              </ul>
            </>
          )}
          {solved && (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {nextSlug ? (
                <Link to="/luyen-tap/$slug" params={{ slug: nextSlug }} className={buttonClass()}>
                  Làm bài tiếp theo
                </Link>
              ) : (
                <p>Em đã làm hết các bài thử rồi, giỏi lắm!</p>
              )}
              {TRIAL_SIGNUP_URL && (
                <a href={TRIAL_SIGNUP_URL} className={buttonClass('outline')}>
                  Đăng ký học thử
                </a>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export function ProblemPage({ slug }: { slug: string }) {
  const problem = useQuery(problemQuery(slug));
  const problems = useQuery(problemsQuery);
  if (problem.isPending) return <p className="p-6 text-muted">Đang tải…</p>;
  if (problem.isError) {
    const missing = problem.error instanceof ApiError && problem.error.status === 404;
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <Alert status={missing ? 'warning' : 'error'}>{missing ? 'Không tìm thấy bài này.' : LOAD_ERROR}</Alert>
      </main>
    );
  }
  const position = problems.data?.findIndex((p) => p.slug === slug) ?? -1;
  // The key resets the workspace (code, hints, results) when moving to another problem.
  return <Workspace key={slug} problem={problem.data} nextSlug={position >= 0 ? problems.data?.[position + 1]?.slug : undefined} />;
}
