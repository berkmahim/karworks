import 'dotenv/config'; // Must be the very first import so env vars are available before any module loads
import './instrument'; // Sentry init — must run before Nest/HTTP modules load (no-op without SENTRY_DSN)
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { RedisIoAdapter } from './common/realtime/redis-io.adapter';
import {
  findProductionEnvProblems,
  resolveCorsOrigin,
} from './common/config/production-env';

function assertProductionEnv(logger: Logger): void {
  const problems = findProductionEnvProblems();
  if (problems.length === 0) return;
  logger.error(
    `Refusing to boot in production:\n  - ${problems.join('\n  - ')}`,
  );
  throw new Error(`Production env validation failed: ${problems.join('; ')}`);
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  assertProductionEnv(logger);
  // `rawBody: true` captures the unparsed request body alongside the
  // parsed one — the Clerk webhook needs the exact signed bytes to
  // verify its signature (see ClerkWebhookController).
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const realtimeAdapter = await RedisIoAdapter.create(app);
  if (realtimeAdapter) {
    app.useWebSocketAdapter(realtimeAdapter);
  }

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

  // CORS — origin allowlist parsed from FRONTEND_URL (comma-separated for
  // multi-origin setups). Production startup guarantees this is a real
  // public origin (see assertProductionEnv).
  app.enableCors({
    origin: resolveCorsOrigin(),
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
