// Local development only: fills an empty database with fake test accounts, all sharing one known password.
// Run with `pnpm db:seed` right after a reset; it refuses to touch a database that already has accounts.
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Role } from '@center9/database';
import { hashPassword } from '../auth/password.js';
import { weeklySessions } from '../classes/schedule.js';
import { PrismaService } from '../prisma.service.js';

const SEED_PASSWORD = 'qwer1234';
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** [lesson title, part count (sessions it takes), sample PDF file names]. */
type SeedLesson = [string, number, string[]?];
interface SeedCourse {
  title: string;
  slug: string;
  description: string;
  subject: 'SCRATCH' | 'PYTHON' | 'WEB' | 'ROBOTICS';
  level: 'BASIC' | 'INTERMEDIATE' | 'ADVANCED';
  createdBy: string;
  archived?: boolean;
  chapters: [string, SeedLesson[]][];
}

// Sample curriculum, one course per subject and every level, so each filter and badge on /chuong-trinh shows
// something. The Python course must keep 10 parts: class LH0001 below has 10 sessions.
const SEED_COURSES: SeedCourse[] = [
  {
    title: 'Lập trình Python Cơ bản',
    slug: 'lap-trinh-python-co-ban',
    description: 'Khoá học mẫu: làm quen Python qua 10 buổi, từ biến, điều kiện, vòng lặp đến hàm và một trò chơi nhỏ.',
    subject: 'PYTHON',
    level: 'BASIC',
    createdBy: 'gv.lan',
    chapters: [
      ['Làm quen với Python', [
        ['Bài 1: Python là gì? Chương trình đầu tiên', 1, ['Slide bài 1.pdf', 'Hướng dẫn cài đặt Python.pdf']],
        ['Bài 2: Biến và kiểu dữ liệu', 2, ['Slide bài 2.pdf', 'Bài tập về nhà bài 2.pdf']],
      ]],
      ['Điều kiện và vòng lặp', [
        ['Bài 3: Câu lệnh if', 2, ['Slide bài 3.pdf', 'Bài tập về nhà bài 3.pdf']],
        ['Bài 4: Vòng lặp for và while', 2, ['Slide bài 4.pdf']],
      ]],
      ['Hàm và dự án nhỏ', [
        ['Bài 5: Hàm', 1, ['Slide bài 5.pdf']],
        ['Bài 6: Dự án trò chơi đoán số', 2, ['Đề bài dự án đoán số.pdf']],
      ]],
    ],
  },
  {
    title: 'Python Nâng cao: Thuật toán và Cấu trúc dữ liệu',
    slug: 'python-nang-cao-thuat-toan',
    description: 'Khoá học mẫu cho học sinh đã vững Python: danh sách, từ điển, đệ quy, sắp xếp và tìm kiếm qua các bài toán thi đấu.',
    subject: 'PYTHON',
    level: 'ADVANCED',
    createdBy: 'gv.nam',
    chapters: [
      ['Cấu trúc dữ liệu', [
        ['Bài 1: Danh sách và chuỗi nâng cao', 2, ['Slide bài 1.pdf']],
        ['Bài 2: Từ điển và tập hợp', 2],
      ]],
      ['Thuật toán', [
        ['Bài 3: Đệ quy', 2, ['Slide bài 3.pdf', 'Bài tập đệ quy.pdf']],
        ['Bài 4: Sắp xếp và tìm kiếm nhị phân', 3],
        ['Bài 5: Luyện đề thi tin học trẻ', 3],
      ]],
    ],
  },
  {
    title: 'Scratch Sáng tạo: Làm trò chơi đầu tiên',
    slug: 'scratch-sang-tao',
    description: 'Khoá học mẫu cho học sinh tiểu học: kéo thả khối lệnh, tạo nhân vật, hoạt hình và trò chơi bắt táo.',
    subject: 'SCRATCH',
    level: 'BASIC',
    createdBy: 'gv.lan',
    chapters: [
      ['Khám phá Scratch', [
        ['Bài 1: Làm quen giao diện Scratch', 1, ['Slide bài 1.pdf']],
        ['Bài 2: Nhân vật và chuyển động', 1, ['Slide bài 2.pdf']],
        ['Bài 3: Âm thanh và hội thoại', 1],
      ]],
      ['Trò chơi đầu tiên', [
        ['Bài 4: Sự kiện và điều khiển bằng bàn phím', 2, ['Phiếu bài tập bài 4.pdf']],
        ['Bài 5: Biến điểm số', 1],
        ['Bài 6: Dự án trò chơi bắt táo', 2, ['Đề bài dự án bắt táo.pdf']],
      ]],
    ],
  },
  {
    title: 'Scratch Nâng cao: Kể chuyện tương tác',
    slug: 'scratch-nang-cao-ke-chuyen',
    description: 'Khoá học mẫu: dùng thông điệp, nhân bản và danh sách để làm truyện tranh và trò chơi nhiều màn.',
    subject: 'SCRATCH',
    level: 'INTERMEDIATE',
    createdBy: 'gv.lan',
    chapters: [
      ['Kỹ thuật nâng cao', [
        ['Bài 1: Phát và nhận thông điệp', 1, ['Slide bài 1.pdf']],
        ['Bài 2: Nhân bản nhân vật', 2],
        ['Bài 3: Danh sách', 2],
      ]],
      ['Dự án cuối khoá', [['Bài 4: Truyện tranh tương tác nhiều màn', 3]]],
    ],
  },
  {
    title: 'Thiết kế Web với HTML & CSS',
    slug: 'thiet-ke-web-html-css',
    description: 'Khoá học mẫu: tự làm trang web giới thiệu bản thân, từ thẻ HTML, CSS đến bố cục Flexbox và đăng lên mạng.',
    subject: 'WEB',
    level: 'INTERMEDIATE',
    createdBy: 'gv.nam',
    chapters: [
      ['HTML', [
        ['Bài 1: Trang web hoạt động thế nào?', 1, ['Slide bài 1.pdf']],
        ['Bài 2: Thẻ HTML, liên kết và hình ảnh', 2, ['Slide bài 2.pdf', 'Bảng tra cứu thẻ HTML.pdf']],
      ]],
      ['CSS', [
        ['Bài 3: Màu sắc, phông chữ và khoảng cách', 2],
        ['Bài 4: Bố cục với Flexbox', 2, ['Slide bài 4.pdf']],
      ]],
      ['Dự án', [['Bài 5: Trang web giới thiệu bản thân', 3, ['Đề bài dự án web cá nhân.pdf']]]],
    ],
  },
  {
    title: 'Robotics với micro:bit',
    slug: 'robotics-microbit',
    description: 'Khoá học mẫu: lập trình bo mạch micro:bit, đọc cảm biến và điều khiển xe robot dò line.',
    subject: 'ROBOTICS',
    level: 'BASIC',
    createdBy: 'gv.nam',
    chapters: [
      ['Làm quen micro:bit', [
        ['Bài 1: Bo mạch micro:bit và MakeCode', 1, ['Slide bài 1.pdf', 'An toàn khi dùng thiết bị.pdf']],
        ['Bài 2: Đèn LED và nút bấm', 1],
        ['Bài 3: Cảm biến nhiệt độ và ánh sáng', 2],
      ]],
      ['Xe robot', [
        ['Bài 4: Động cơ và bánh xe', 2, ['Sơ đồ lắp ráp xe robot.pdf']],
        ['Bài 5: Xe robot dò line', 2],
      ]],
    ],
  },
  {
    title: 'Scratch Nhập môn (chương trình cũ)',
    slug: 'scratch-nhap-mon-cu',
    description: 'Khoá học mẫu đã lưu trữ: chương trình cũ, được thay bằng Scratch Sáng tạo.',
    subject: 'SCRATCH',
    level: 'BASIC',
    createdBy: 'ql.mai',
    archived: true,
    chapters: [['Nhập môn', [['Bài 1: Giới thiệu Scratch', 1], ['Bài 2: Vẽ hình bằng bút', 1]]]],
  },
];

/** A one-page PDF with the given lines, built by hand so the seed needs no PDF library. */
function samplePdf(lines: string[]): Buffer {
  // ponytail: Helvetica has no Vietnamese glyphs, so the text is written without diacritics; fine for sample files.
  const ascii = (text: string) =>
    text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&');
  const text = lines.map((line, i) => `BT /F1 ${i === 0 ? 18 : 12} Tf 56 ${780 - i * 28} Td (${ascii(line)}) Tj ET`).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

// Fake people only: real users are children, never put their data here.
const SEED_USERS: { username: string; fullName: string; roles: Role[] }[] = [
  { username: 'admin', fullName: 'Quản trị viên', roles: ['SUPER_ADMIN'] },
  { username: 'ql.mai', fullName: 'Đỗ Thị Mai', roles: ['CENTER_ADMIN'] },
  { username: 'nv.ha', fullName: 'Lê Thu Hà', roles: ['SALES'] },
  { username: 'gv.lan', fullName: 'Trần Thị Lan', roles: ['TEACHER'] },
  { username: 'gv.nam', fullName: 'Phạm Văn Nam', roles: ['TEACHER', 'SALES'] },
  { username: 'hs.minh', fullName: 'Nguyễn Văn Minh', roles: ['STUDENT'] },
  { username: 'hs.an', fullName: 'Lê Bảo An', roles: ['STUDENT'] },
  { username: 'ph.hung', fullName: 'Nguyễn Văn Hùng', roles: ['PARENT'] },
];

// A known password on a SUPER_ADMIN must never reach a shared database.
const databaseUrl = process.env.DATABASE_URL ?? '';
const databaseHost = URL.canParse(databaseUrl) ? new URL(databaseUrl).hostname : '';
if (!LOCAL_HOSTS.includes(databaseHost)) {
  console.error('Refusing to seed: DATABASE_URL does not point to a local database.');
  process.exit(1);
}

const prisma = new PrismaService();
try {
  // An SSH tunnel to a shared database also looks like localhost; one that already has accounts is never seeded.
  if ((await prisma.user.count()) > 0) {
    throw new Error('Refusing to seed: the database already has accounts. Reset it first.');
  }
  const ids = new Map<string, string>();
  for (const { username, fullName, roles } of SEED_USERS) {
    const { id } = await prisma.user.create({
      data: {
        username,
        fullName,
        passwordHash: await hashPassword(SEED_PASSWORD),
        mustChangePassword: false,
        roles: { create: roles.map((role) => ({ role })) },
      },
    });
    ids.set(username, id);
    console.log(`created  ${username.padEnd(10)} ${roles.join(', ')}`);
  }
  const idOf = (username: string) => ids.get(username) ?? '';

  // Codes continue from these: the API numbers new profiles after the highest existing one.
  await prisma.teacherProfile.createMany({
    data: [
      { userId: idOf('gv.lan'), teacherCode: 'GV0001', bio: 'Dạy Python và Scratch cho học sinh tiểu học.' },
      { userId: idOf('gv.nam'), teacherCode: 'GV0002', bio: null },
    ],
  });
  await prisma.studentProfile.createMany({
    data: [
      { userId: idOf('hs.minh'), studentCode: 'HS0001', dateOfBirth: new Date('2014-03-02'), schoolName: 'THCS Thử Nghiệm', notes: 'Ghi chú nội bộ mẫu.' },
      { userId: idOf('hs.an'), studentCode: 'HS0002', dateOfBirth: null, schoolName: null, notes: null },
    ],
  });
  // One guardian with a PARENT account, one contact-only guardian.
  await prisma.guardian.create({
    data: {
      fullName: 'Nguyễn Văn Hùng',
      phone: '0900 000 001',
      userId: idOf('ph.hung'),
      students: { create: { studentId: idOf('hs.minh'), relationship: 'FATHER', isPrimaryContact: true } },
    },
  });
  await prisma.guardian.create({
    data: {
      fullName: 'Lê Thị Hoa',
      email: 'hoa.le@example.com',
      students: { create: { studentId: idOf('hs.an'), relationship: 'MOTHER', isPrimaryContact: true } },
    },
  });
  console.log('created  profiles: HS0001-HS0002, GV0001-GV0002, 2 guardians');

  // Sample courses with their chapter/lesson tree, and sample PDFs written where the API reads lesson files from.
  const uploadDir = process.env.UPLOAD_DIR;
  if (uploadDir) {
    await mkdir(uploadDir, { recursive: true });
  } else {
    console.warn('skipped  lesson files: UPLOAD_DIR is not set');
  }
  const courseIds = new Map<string, string>();
  for (const seed of SEED_COURSES) {
    const course = await prisma.course.create({
      data: {
        title: seed.title,
        slug: seed.slug,
        description: seed.description,
        subject: seed.subject,
        level: seed.level,
        createdById: idOf(seed.createdBy),
        archivedAt: seed.archived ? new Date() : null,
        chapters: {
          create: seed.chapters.map(([title, lessons], position) => ({
            title,
            position,
            lessons: { create: lessons.map(([lessonTitle, partCount], lessonPosition) => ({ title: lessonTitle, partCount, position: lessonPosition })) },
          })),
        },
      },
      include: { chapters: { include: { lessons: true } } },
    });
    courseIds.set(seed.slug, course.id);

    let fileCount = 0;
    for (const [chapterIndex, [, lessons]] of seed.chapters.entries()) {
      for (const [lessonIndex, [lessonTitle, , fileNames = []]] of lessons.entries()) {
        const lesson = course.chapters.find(({ position }) => position === chapterIndex)?.lessons.find(({ position }) => position === lessonIndex);
        if (!uploadDir || !lesson) continue;
        for (const fileName of fileNames) {
          const bytes = samplePdf([seed.title, lessonTitle, fileName.replace(/\.pdf$/, ''), 'Center9Edu - tai lieu mau, chi dung de demo.']);
          const storageKey = randomUUID();
          await writeFile(join(uploadDir, storageKey), bytes);
          await prisma.lessonAttachment.create({
            data: { lessonId: lesson.id, fileName, mimeType: 'application/pdf', sizeBytes: bytes.length, storageKey, uploadedById: idOf(seed.createdBy) },
          });
          fileCount++;
        }
      }
    }
    const lessonCount = seed.chapters.reduce((sum, [, lessons]) => sum + lessons.length, 0);
    const partCount = seed.chapters.reduce((sum, [, lessons]) => sum + lessons.reduce((parts, [, count]) => parts + count, 0), 0);
    console.log(`created  course: ${seed.slug} (${seed.chapters.length} chapters, ${lessonCount} lessons, ${partCount} parts, ${fileCount} files${seed.archived ? ', archived' : ''})`);
  }

  // Monday, Wednesday and Friday evenings from the Monday of last week, so some lessons are already open to students
  // and some are still locked whenever the seed runs.
  const today = new Date(Date.now() + 7 * 3_600_000); // Vietnam is UTC+7
  const daysSinceMonday = (today.getUTCDay() + 6) % 7;
  const startDate = new Date(today.getTime() - (daysSinceMonday + 7) * 86_400_000).toISOString().slice(0, 10);
  const pattern = { weekdays: [1, 3, 5], startTime: '18:00', endTime: '19:30' };
  const sessions = weeklySessions({ startDate, ...pattern, count: 10 });
  const seededClass = await prisma.class.create({
    data: {
      code: 'LH0001',
      name: 'Python Cơ bản – Tối T2/T4/T6',
      courseId: courseIds.get('lap-trinh-python-co-ban') ?? '',
      status: 'IN_PROGRESS',
      startDate: new Date(startDate),
      endDate: sessions.at(-1)?.startsAt ?? null,
      capacity: 12,
      scheduleWeekdays: pattern.weekdays,
      scheduleStartTime: pattern.startTime,
      scheduleEndTime: pattern.endTime,
      teachers: {
        create: [
          { teacherId: idOf('gv.lan'), roleInClass: 'MAIN_TEACHER' },
          { teacherId: idOf('gv.nam'), roleInClass: 'ASSISTANT' },
        ],
      },
      enrollments: { create: [{ studentId: idOf('hs.minh') }, { studentId: idOf('hs.an') }] },
      // title is an optional label: the API works out each session's number and lesson on every read.
      sessions: { create: sessions.map((times) => ({ title: '', ...times })) },
    },
    include: { enrollments: true, sessions: { orderBy: { startsAt: 'asc' } } },
  });
  // Attendance for the sessions already over, and gv.nam teaching the second one as a substitute. The API marks
  // them taught on the first read of the schedule, the way it does for every class (it keeps the substitute).
  const now = new Date();
  const past = seededClass.sessions.filter(({ endsAt }) => endsAt <= now);
  const marks = ['PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'ABSENT', 'PRESENT', 'EXCUSED'] as const;
  const markFor = (n: number) => marks[n % marks.length] ?? 'PRESENT';
  for (const [index, session] of past.entries()) {
    const markedById = index === 1 ? idOf('gv.nam') : idOf('gv.lan');
    if (index === 1) {
      await prisma.classSession.update({ where: { id: session.id }, data: { taughtById: markedById } });
    }
    await prisma.attendance.createMany({
      data: seededClass.enrollments.map((enrollment, offset) => ({
        classId: seededClass.id,
        classSessionId: session.id,
        enrollmentId: enrollment.id,
        status: markFor(index + offset * 3),
        note: markFor(index + offset * 3) === 'ABSENT' ? 'Gia đình báo nghỉ (ghi chú mẫu)' : null,
        markedById,
      })),
    });
  }
  console.log(`created  class:  LH0001 (in progress, 10 sessions from ${startDate}, ${past.length} with attendance; hs.minh and hs.an; parent ph.hung sees it)`);
  console.log(`\nPassword for every seeded account: ${SEED_PASSWORD}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
