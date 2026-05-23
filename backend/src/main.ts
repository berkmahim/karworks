import 'dotenv/config'; // Must be the very first import so env vars are available before any module loads
import './instrument'; // Sentry init — must run before Nest/HTTP modules load (no-op without SENTRY_DSN)
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

/**
 * Variables the app cannot start without in production. In development we
 * still allow the dev defaults so a fresh clone keeps booting; in prod we
 * fail fast with an explicit list rather than serving traffic with broken
 * auth, a missing DB, or a wide-open CORS origin.
 */
const REQUIRED_PROD_ENV = [
  'DATABASE_URL',
  'CLERK_SECRET_KEY',
  'FRONTEND_URL',
] as const;

function assertProductionEnv(logger: Logger): void {
  if (process.env.NODE_ENV !== 'production') return;
  const missing = REQUIRED_PROD_ENV.filter((key) => !process.env[key]?.trim());
  if (missing.length === 0) return;
  logger.error(
    `Refusing to boot in production: missing required env vars: ${missing.join(', ')}`,
  );
  throw new Error(
    `Missing required production env vars: ${missing.join(', ')}`,
  );
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  assertProductionEnv(logger);
  // `rawBody: true` captures the unparsed request body alongside the
  // parsed one — the Clerk webhook needs the exact signed bytes to
  // verify its signature (see ClerkWebhookController).
  const app = await NestFactory.create(AppModule, { rawBody: true });

  // Security headers (HSTS, X-Content-Type-Options, frameguard, etc.).
  // CSP is disabled deliberately: this is a JSON API consumed cross-origin by
  // the Next frontend via fetch, so a CSP on these responses adds no real
  // protection (the meaningful CSP is the frontend's). Disabling it also keeps
  // the Swagger UI usable in non-prod. All other helmet protections stay on.
  app.use(helmet({ contentSecurityPolicy: false }));

  // Global validation pipe — enforces class-validator decorators on all DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties not in DTO
      forbidNonWhitelisted: true,
      transform: true, // auto-transform payloads to DTO class instances
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // CORS — tighten origin list per environment in production
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:3001',
    credentials: true,
  });

  // Swagger API documentation — exposes the full API surface, so it's gated:
  // off in production by default (set ENABLE_SWAGGER=true to opt back in,
  // e.g. behind an internal network or auth proxy).
  const enableSwagger =
    process.env.NODE_ENV !== 'production' ||
    process.env.ENABLE_SWAGGER === 'true';
  if (enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle('AI Interview API')
      .setDescription(
        'REST & WebSocket API for the AI-Powered Video Interview Platform. ' +
          'Supports candidate flows (B2C) and recruiter/company flows (B2B).',
      )
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'clerk-jwt',
      )
      .addTag('auth', 'Authentication & session management')
      .addTag('users', 'Candidate & company user profiles')
      .addTag('interviews', 'Interview session lifecycle')
      .addTag('jobs', 'Job postings and company prompts')
      .addTag('candidates', 'Talent pool discovery and scoring')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  logger.log(`Application running on http://localhost:${port}`);
  if (enableSwagger) {
    logger.log(`Swagger docs available at http://localhost:${port}/api/docs`);
  }
}

bootstrap().catch((err) => {
  // Surface the failure clearly and exit non-zero so process supervisors
  // (Docker, systemd, PaaS) restart or page on a real boot failure.

  console.error('[Bootstrap] fatal startup error', err);
  process.exit(1);
});
