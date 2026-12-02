import { Logger, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app/app.module';
import { env } from './config/env';

export function buildOpenApiDocument(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Finance Dashboard API')
    .setDescription('REST API финансового дашборда: счета, транзакции, аналитика, цели накоплений')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  return SwaggerModule.createDocument(app, config);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const globalPrefix = 'api';
  app.setGlobalPrefix(globalPrefix);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );
  app.enableCors({ origin: env().corsOrigins, credentials: true });
  app.enableShutdownHooks();

  SwaggerModule.setup(`${globalPrefix}/docs`, app, buildOpenApiDocument(app), {
    jsonDocumentUrl: `${globalPrefix}/docs-json`,
  });

  const { host, port } = env();
  await app.listen(port, host);
  Logger.log(`API is running on: http://${host}:${port}/${globalPrefix}/docs`, 'Bootstrap');

  if (process.env.NX_READY_SIGNAL_SOCKET) {
    try {
      const load = new Function('s', 'return import(s)') as (
        s: string,
      ) => Promise<{ emitReadySignal(server: unknown): boolean }>;
      (await load('@nx/js/ready-signal')).emitReadySignal(app.getHttpServer());
    } catch {
      // optional Nx ready signaling
    }
  }
}

if (require.main === module) {
  void bootstrap();
}
