import { Injectable } from '@nestjs/common';
import type { ClassSessionStatus, ClassTeacherRole } from '@center9/database';
import type { AuthContext } from '../auth/auth.dto.js';
import { PrismaService } from '../prisma.service.js';
import { opensAt } from './attendance.service.js';
import { vietnamDay } from './schedule.js';
import { loadSessions } from './session-plan.js';

/** A session of a class the teacher teaches, for their dashboard and schedule. */
export interface TeachingSessionDto {
  id: string;
  /** Among the class's sessions that are not cancelled; null when cancelled. */
  number: number | null;
  startsAt: string;
  endsAt: string;
  /** When attendance can be marked from (see attendance.service). */
  opensAt: string;
  status: ClassSessionStatus;
  lesson: { id: string; title: string; partNumber: number; partCount: number } | null;
  class: { code: string; name: string; courseTitle: string; myRole: ClassTeacherRole };
  /** Active students now. */
  studentCount: number;
  /** Students with an attendance mark in this session. */
  markedCount: number;
}

@Injectable()
export class TeachingSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sessions whose Vietnam day falls in [from, to], cancelled ones included, of the live classes the user teaches
   * (main teacher or assistant). Only their own classes, even for a teacher who is also an admin: this is their
   * teaching schedule, not the center's.
   */
  async list(actor: AuthContext, range: { from: string; to: string }, now = new Date()): Promise<TeachingSessionDto[]> {
    const classes = await this.prisma.class.findMany({
      where: { status: { notIn: ['DRAFT', 'CANCELLED'] }, teachers: { some: { teacherId: actor.user.id } } },
      select: {
        id: true,
        code: true,
        name: true,
        courseId: true,
        course: { select: { title: true } },
        teachers: { where: { teacherId: actor.user.id }, select: { roleInClass: true } },
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
    });

    // ponytail: plans each class's sessions in turn (also settles ended ones); fine for a teacher's handful of classes.
    const sessions = [];
    for (const c of classes) {
      const { sessions: planned } = await loadSessions(this.prisma, c.id, c.courseId, now);
      for (const s of planned) {
        const day = vietnamDay(s.startsAt);
        if (day >= range.from && day <= range.to) sessions.push({ ...s, owner: c });
      }
    }
    sessions.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

    const marks = await this.prisma.attendance.groupBy({
      by: ['classSessionId'],
      where: { classSessionId: { in: sessions.map((s) => s.id) } },
      _count: { _all: true },
    });
    const marked = new Map(marks.map((m) => [m.classSessionId, m._count._all]));

    return sessions.map(({ owner, ...s }) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      opensAt: opensAt(s).toISOString(),
      status: s.status,
      number: s.number,
      lesson: s.lesson,
      class: { code: owner.code, name: owner.name, courseTitle: owner.course.title, myRole: owner.teachers[0]?.roleInClass ?? 'ASSISTANT' },
      studentCount: owner._count.enrollments,
      markedCount: marked.get(s.id) ?? 0,
    }));
  }
}
