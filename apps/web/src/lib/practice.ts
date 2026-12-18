// Public coding practice (/luyen-tap): types mirror apps/api/src/coding-practice; pure helpers for the workspace.

export interface ProblemSummary {
  slug: string;
  title: string;
  level: string;
  summary: string;
}

export interface ProblemDetail extends ProblemSummary {
  statement: string[];
  hints: string[];
  starterCode: string;
  examples: { input: string; output: string }[];
}

export type RunMode = 'run' | 'submit';
export type TestVerdict = 'passed' | 'wrong_answer' | 'time_limit' | 'runtime_error';

export interface TestResult {
  verdict: TestVerdict;
  hidden: boolean;
  input?: string;
  expectedOutput?: string;
  actualOutput?: string;
  errorOutput?: string;
}

export interface RunResult {
  passedCount: number;
  totalCount: number;
  tests: TestResult[];
}

export const VERDICT_LABELS: Record<TestVerdict, string> = {
  passed: '✓ Đạt',
  wrong_answer: '✗ Kết quả chưa đúng',
  time_limit: '✗ Chạy quá lâu, có thể vòng lặp chưa dừng',
  runtime_error: '✗ Chương trình gặp lỗi',
};

const ERROR_EXPLANATIONS: [string, string][] = [
  ['IndentationError', 'Có dòng code chưa thụt đầu dòng đúng. Hãy kiểm tra khoảng trắng ở đầu dòng.'],
  ['TabError', 'Có dòng code chưa thụt đầu dòng đúng. Hãy kiểm tra khoảng trắng ở đầu dòng.'],
  ['SyntaxError', 'Python chưa hiểu cách viết này. Hãy kiểm tra dấu ngoặc, dấu hai chấm và dấu ngoặc kép.'],
  ['NameError', 'Có tên biến chưa được tạo hoặc bị viết sai chính tả.'],
  ['TypeError', 'Em đang dùng sai kiểu dữ liệu, ví dụ cộng chữ với số. Thử đổi kiểu bằng int() hoặc str().'],
  ['ValueError', 'Python không đổi được giá trị này, ví dụ đổi chữ thành số bằng int().'],
  ['ZeroDivisionError', 'Máy tính không thể chia cho 0.'],
  ['EOFError', 'Chương trình đang đọc nhiều input() hơn dữ liệu được cho.'],
];

export const explainError = (errorOutput: string) => ERROR_EXPLANATIONS.find(([name]) => errorOutput.includes(name))?.[1];

export function summarize(result: RunResult, mode: RunMode): string {
  const remaining = result.totalCount - result.passedCount;
  if (remaining === 0) {
    return mode === 'submit' ? `Tuyệt vời! Em đã vượt qua cả ${result.totalCount} test.` : 'Các ví dụ đều đúng rồi! Bấm Nộp bài để thử thêm các test ẩn nhé.';
  }
  return result.passedCount > 0 ? `Gần đúng rồi, còn ${remaining} test chưa đạt. Cố lên nhé!` : 'Chưa đúng lắm. Em xem lại từng test bên dưới rồi thử lại nhé!';
}

/** "Ví dụ 2" / "Test ẩn 1": numbered separately among sample and hidden tests. */
export function testLabel(tests: TestResult[], index: number): string {
  const hidden = tests[index]?.hidden ?? false;
  const number = tests.slice(0, index + 1).filter((test) => test.hidden === hidden).length;
  return hidden ? `Test ẩn ${number}` : `Ví dụ ${number}`;
}

export const BUSY_MESSAGE = 'Hệ thống chấm bài đang bận. Em thử lại sau ít phút nhé.';

export function runErrorMessage(status: number): string {
  if (status === 429) return 'Em chạy hơi nhanh rồi! Đợi khoảng một phút rồi thử lại nhé.';
  if (status === 400) return 'Code của em đang trống hoặc quá dài. Em kiểm tra lại nhé.';
  return BUSY_MESSAGE;
}

/** Completed slugs as stored in localStorage ("a,b"), without blanks or repeats. */
export const parseCompleted = (stored: string | null) => [...new Set((stored ?? '').split(',').filter(Boolean))];
