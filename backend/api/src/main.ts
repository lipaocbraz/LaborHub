import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const log = new Logger('bootstrap');

  app.setGlobalPrefix('api');

  // O Vite do frontend roda na 5173.
  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(',') ?? [
      'http://localhost:5173',
      'http://localhost:3000',
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,          // aplica os @Transform dos DTOs
      whitelist: true,          // descarta parametro que nao esta no DTO
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  // Documentacao interativa em /docs.
  // Serve para o frontend ver os endpoints e testar no navegador, sem
  // ninguem precisar escrever documentacao a mao.
  SwaggerModule.setup(
    'docs',
    app,
    SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('LaborHub API')
        .setDescription(
          'Dados de mercado de trabalho a partir de fontes publicas ' +
            '(Novo CAGED, RAIS, CBO e IBGE).\n\n' +
            'A API nunca fala com o governo: ela le o Postgres que a ' +
            'ingestao alimenta uma vez por mes.',
        )
        .setVersion('0.1.0')
        .build(),
    ),
  );

  const porta = Number(process.env.PORT ?? 3001);
  await app.listen(porta);
  log.log(`API em http://localhost:${porta}/api`);
  log.log(`Documentacao em http://localhost:${porta}/docs`);
}
// Sem o catch, uma falha ao subir (ex.: porta ocupada) vira promise rejeitada
// sem tratamento e o processo morre sem mensagem clara.
bootstrap().catch((e) => {
  console.error(e);
  process.exit(1);
});
