import * as dotenv from 'dotenv';
dotenv.config();

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Import do Goodreads manda o CSV no corpo (padrão do Express é 100 KB).
  app.useBodyParser('json', { limit: process.env.JSON_BODY_LIMIT || '6mb' });
  const logger = new Logger('Bootstrap');

  // App mobile não precisa de CORS. Libere origens web só se precisar (ex.: painel admin).
  const origins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({ origin: origins.length ? origins : false });

  // Faz os decorators do class-validator nos DTOs realmente valerem.
  // Depois de testar todas as telas, troque para whitelist: true (remove campos não declarados).
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: process.env.VALIDATION_WHITELIST === 'true',
    }),
  );

  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');

  logger.log(`Servidor rodando na porta ${port} | AUTH_MODE=${process.env.AUTH_MODE || 'permissive'}`);
}
bootstrap();
