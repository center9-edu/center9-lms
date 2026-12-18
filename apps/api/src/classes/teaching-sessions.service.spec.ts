import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ROLES_KEY } from '../auth/auth.decorators.js';
import type { AuthContext } from '../auth/auth.dto.js';
import type { PrismaService } from '../prisma.service.js';
import { parseTeachingRange, TeachingSessionsController } from './teaching-sessions.controller.js';
import { TeachingSessionsService } from './teaching-sessions.service.js';

vi.mock('./session-plan.js', () => ({
  loadSessions: vi.fn(async (_prisma: unknown, classId: string) => ({ sessions: SESSIONS[classId] ?? [], totalParts: 0, missingSessions: 0 })),
}));

const vn = (local: string) => new Date(`${local}+07:00`);
const session = (id: string, start: string, status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' = 'SCHEDULED') => ({
  id,
  number: status === 'CANCELLED' ? null : 1,
  startsAt: vn(start),
  endsAt: new Date(vn(start).getTime() + 90 * 60_000),
  status,
  lesson: { id: 'A', title: 'Biến', partNumber: 1, partCount: 1 },
});

const SESSIONS: Record<string, ReturnType<typeof session>[]> = {
  k1: [session('s0', '2026-12-13T18:00'), session('s1', '2026-12-14T00:30'), session('s2', '2026-12-16T18:00', 'CANCELLED'), session('s3', '2026-12-20T23:00')],
  k2: [session('s4', '2026-12-15T09:00', 'COMPLETED'), session('s5', '2026-12-21T09:00')],
};

const teacher = (id: string): AuthContext => ({ sessionId: 's', user: { id, username: id, fullName: id, roles: ['TEACHER'], mustChangePassword: false } });

function fakePrisma() {
  const findMany = vi.fn(async () => [
    { id: 'k1', code: 'LH0001', name: 'Python T2', courseId: 'c1', course: { title: 'Python' }, teachers: [{ roleInClass: 'MAIN_TEACHER' }], _count: { enrollments: 12 } },
    { id: 'k2', code: 'LH0002', name: 'Web T3', courseId: 'c2', course: { title: 'Web' }, teachers: [{ roleInClass: 'ASSISTANT' }], _count: { enrollments: 8 } },
  ]);
  const groupBy = vi.fn(async () => [{ classSessionId: 's4', _count: { _all: 8 } }]);
  return { prisma: { class: { findMany }, attendance: { groupBy } } as unknown as PrismaService, findMany, groupBy };
}

describe('TeachingSessionsService', () => {
  it('lists only the classes the user teaches, live ones only', async () => {
    const { prisma, findMany } = fakePrisma();
    await new TeachingSessionsService(prisma).list(teacher('gv-lan'), { from: '2026-12-14', to: '2026-12-20' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: { notIn: ['DRAFT', 'CANCELLED'] }, teachers: { some: { teacherId: 'gv-lan' } } } }),
    );
  });

  it('keeps sessions whose Vietnam day is in range, cancelled ones included, in time order, with attendance counts', async () => {
    const { prisma, groupBy } = fakePrisma();
    const result = await new TeachingSessionsService(prisma).list(teacher('gv-lan'), { from: '2026-12-14', to: '2026-12-20' });
    expect(result.map((s) => s.id)).toEqual(['s1', 's4', 's2', 's3']);
    expect(groupBy).toHaveBeenCalledWith({ by: ['classSessionId'], where: { classSessionId: { in: ['s1', 's4', 's2', 's3'] } }, _count: { _all: true } });
    expect(result[1]).toEqual({
      id: 's4',
      startsAt: vn('2026-12-15T09:00').toISOString(),
      endsAt: vn('2026-12-15T10:30').toISOString(),
      opensAt: vn('2026-12-15T08:45').toISOString(),
      status: 'COMPLETED',
      number: 1,
      lesson: { id: 'A', title: 'Biến', partNumber: 1, partCount: 1 },
      class: { code: 'LH0002', name: 'Web T3', courseTitle: 'Web', myRole: 'ASSISTANT' },
      studentCount: 8,
      markedCount: 8,
    });
    expect(result[0]).toMatchObject({ markedCount: 0, studentCount: 12, class: { myRole: 'MAIN_TEACHER' } });
  });
});

describe('TeachingSessionsController', () => {
  it('is for teachers only', () => {
    expect(Reflect.getMetadata(ROLES_KEY, TeachingSessionsController)).toEqual(['TEACHER']);
  });

  it('accepts a range of up to 31 days', () => {
    expect(parseTeachingRange({ from: '2026-12-14', to: '2026-12-20' })).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(parseTeachingRange({ from: '2026-12-01', to: '2026-12-31' })).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    for (const query of [{}, { from: '2026-12-14' }, { from: '14/12/2026', to: '2026-12-20' }, { from: '2026-12-20', to: '2026-12-14' }, { from: '2026-12-01', to: '2027-01-01' }]) {
      expect(() => parseTeachingRange(query)).toThrow(BadRequestException);
    }
  });
});
