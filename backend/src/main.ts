import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Configuração de CORS - em produção, restrinja ao domínio do app
  const isProduction = process.env.NODE_ENV === 'production';
  const allowedOrigins = process.env.CORS_ORIGINS?.split(',') || [
    'http://localhost:5173', // Vite dev
    'http://192.168.1.64:3000', // Local
    'https://*.financepro.com.br', // Domínio do app
    'https://*.vercel.app', // Front na Vercel
  ];

  if (isProduction) {
    // Produção: use apenas o domínio do app
    app.enableCors({
      origin: allowedOrigins,
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
      credentials: true,
    });
    logger.log(`CORS configurado para: ${allowedOrigins.join(', ')}`);
  } else {
    // Desenvolvimento: permita todos (para testes locais)
    app.enableCors({
      origin: true,
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
      credentials: true,
    });
  }

  // Validação global de DTOs com class-validator
  // Obs.: forbidNonWhitelisted desabilitado de propósito — o app móvel
  // envia campos extras (ex.: ownerType) que os DTOs não declaram.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      // Mantido em false de propósito: campos extras vindos do app
      // (ex.: ownerType) não devem derrubar a requisição com 400.
      forbidNonWhitelisted: false,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Documentação Swagger da API (apenas em desenvolvimento)
  if (!isProduction) {
    const config = new DocumentBuilder()
      .setTitle('FinancePro API')
      .setDescription('API de Gestão Financeira Pessoal e Familiar')
      .setVersion('1.0.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Informe o Firebase ID Token',
        },
        'firebase-auth',
      )
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
    logger.log('📑 Swagger disponível em /api/docs (apenas desenvolvimento)');
  }

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`🚀 FinancePro API rodando na porta ${port}`);
}

bootstrap();
