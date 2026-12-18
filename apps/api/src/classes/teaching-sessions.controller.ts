import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentSession, Roles } from '../auth/auth.decorators.js';
import type { AuthContext } from '../auth/auth.dto.js';
import { parseBody } from '../parse-body.js';
import { TeachingSessionsService } from './teaching-sessions.service.js';
import type { TeachingSessionDto } from './teaching-sessions.service.js';

const MAX_RANGE_DAYS = 31;
const DAY_MS = 86_400_000;
const date = (field: string) => z.iso.date(`${field} must be a date in YYYY-MM-DD format`);

const rangeSchema = z
  .object({ from: date('from'), to: date('to') })
  .refine(({ from, to }) => from <= to, 'from must not be after to')
  .refine(({ from, to }) => (Date.parse(to) - Date.parse(from)) / DAY_MS < MAX_RANGE_DAYS, `the range must be at most ${MAX_RANGE_DAYS} days`);

export const parseTeachingRange = (query: unknown) => parseBody(rangeSchema, query);

/** A teacher's (main or assistant) own teaching schedule, for their dashboard (agreed 2026-12-18). */
@Roles('TEACHER')
@Controller('teaching/sessions')
export class TeachingSessionsController {
  constructor(private readonly sessions: TeachingSessionsService) {}

  /** ?from=YYYY-MM-DD&to=YYYY-MM-DD, Vietnam days, inclusive, at most 31 days. */
  @Get()
  list(@CurrentSession() session: AuthContext, @Query() query: unknown): Promise<TeachingSessionDto[]> {
    return this.sessions.list(session, parseTeachingRange(query));
  }
}

