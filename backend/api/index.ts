import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module';
import * as expressModule from 'express';
import { Express, Request, Response } from 'express';
import { ValidationPipe } from '@nestjs/common';

// Com `import * as`, o CommonJS (`nest build`) dá o objeto do express e o
// bundle ESM da Vercel dá um namespace com `.default`. `?? expressModule`
// cobre os dois sem depender de flag de interop.
const createExpress: () => Express =
  ((expressModule as any).default ?? (expressModule as any)) as () => Express;
const server: Express = createExpress();
let isAppInitialized = false;

async function bootstrap() {
  const app = await NestFactory.create(AppModule, new ExpressAdapter(server));

  // Origens permitidas: defina CORS_ORIGINS no painel da Vercel
  // (ex.: https://financepro-six-chi.vercel.app,https://financepro.com.br).
  // Sem a variável, aceita qualquer origem — sem credentials, para não
  // quebrar a regra do browser (origin '*' + credentials é bloqueado).
  const allowedOrigins = process.env.CORS_ORIGINS?.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins?.length ? allowedOrigins : true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: !!allowedOrigins?.length,
  });

  // Mesma regra do main.ts: campos extras do app móvel não derrubam a request.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  await app.init();
  isAppInitialized = true;
}

export default async function handler(req: Request, res: Response) {
  if (!isAppInitialized) {
    await bootstrap();
  }
  server(req, res);
}
