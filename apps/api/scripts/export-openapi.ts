import { NestFactory } from '@nestjs/core';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppModule } from '../src/app/app.module';
import { buildOpenApiDocument } from '../src/main';

async function exportSpec() {
  try {
    const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
    const document = buildOpenApiDocument(app);
    const target = resolve(__dirname, '../../../libs/api-client/src/openapi.json');
    writeFileSync(target, JSON.stringify(document, null, 2));
    console.log(`OpenAPI spec written to ${target}`);
    await app.close();
  } catch (err) {
    console.error('Export failed', err);
    process.exitCode = 1;
  }
}

void exportSpec();
