import { createHash } from 'node:crypto';
import { Controller, Get } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../app.module.js';
import { PrismaService } from '../prisma.service.js';
import { Public, Roles } from './auth.decorators.js';

// Endpoints that exist only in this test, next to the real ones from AppModule.
@Controller('probe')
class ProbeController {
  @Public()
  @Get('open')
  open() {
    return { ok: true };
  }

  @Get('closed')
  closed() {
    return { ok: true };
  }

  @Roles('SUPER_ADMIN')
  @Get('admin')
  admin() {
    return { ok: true };
  }
}

const TEACHER_TOKEN = 'teacher-token';
const PENDING_TOKEN = 'pending-token';
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

function sessionFor(mustChangePassword: boolean) {
  return {
    id: `session-${mustChangePassword}`,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    revokedAt: null,
    user: {
      id: `user-${mustChangePassword}`,
      username: 'gv.lan',
      fullName: 'Lan',
      status: 'ACTIVE',
      mustChangePassword,
      roles: [{ role: 'TEACHER' }],
    },
  };
}

const sessions = new Map([
  [sha256(TEACHER_TOKEN), sessionFor(false)],
  [sha256(PENDING_TOKEN), sessionFor(true)],
]);

const prisma = {
  authSession: {
    findUnique: async ({ where }: { where: { tokenHash: string } }) => sessions.get(where.tokenHash) ?? null,
    update: async () => ({}),
  },
};

describe('AuthModule wiring (default deny)', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule], controllers: [ProbeController] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
  });

  const status = async (path: string, token?: string) =>
    (await fetch(`${baseUrl}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })).status;

  it('keeps public endpoints open without a token', async () => {
    expect(await status('/health')).toBe(200);
    expect(await status('/coding-practice/problems')).toBe(200);
    expect(await status('/probe/open')).toBe(200);
  });

  it('requires a session everywhere else', async () => {
    expect(await status('/probe/closed')).toBe(401);
    expect(await status('/auth/me')).toBe(401);
    expect(await status('/probe/closed', 'unknown-token')).toBe(401);
    expect(await status('/probe/closed', TEACHER_TOKEN)).toBe(200);
    expect(await status('/auth/me', TEACHER_TOKEN)).toBe(200);
  });

  it('enforces @Roles', async () => {
    expect(await status('/probe/admin', TEACHER_TOKEN)).toBe(403);
    expect(await status('/users')).toBe(401);
    expect(await status('/users', TEACHER_TOKEN)).toBe(403);
  });

  it('validates request bodies before reaching the service', async () => {
    const post = async (path: string, body: unknown, token?: string) =>
      (
        await fetch(`${baseUrl}${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-requested-with': 'fetch', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
          body: JSON.stringify(body),
        })
      ).status;

    expect(await post('/auth/login', {})).toBe(400);
    expect(await post('/auth/login', { username: 'gv.lan', password: '' })).toBe(400);
    expect(await post('/auth/password', { currentPassword: 'TamThoi-8x2k', newPassword: 'short' }, TEACHER_TOKEN)).toBe(400);
  });

  it('rejects writes without the CSRF header, even to public endpoints', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'gv.lan', password: 'x' }),
    });
    expect(res.status).toBe(403);
  });

  it('accepts the session from the httpOnly cookie', async () => {
    const res = await fetch(`${baseUrl}/auth/me`, { headers: { cookie: `other=1; c9_session=${TEACHER_TOKEN}` } });
    expect(res.status).toBe(200);
  });

  it('allows only password-change endpoints while a temporary password is in use', async () => {
    expect(await status('/probe/closed', PENDING_TOKEN)).toBe(403);
    expect(await status('/auth/me', PENDING_TOKEN)).toBe(200);
  });
});
