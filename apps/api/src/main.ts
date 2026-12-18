import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.disable('x-powered-by');
// Behind a same-host reverse proxy, take the client IP (login rate limit) from X-Forwarded-For.
app.set('trust proxy', 'loopback');
app.enableShutdownHooks();
await app.listen(process.env.PORT ?? 3001);
